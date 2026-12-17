#!/usr/bin/env bash
# Deploys Riad Threads on the VPS. Run it from the clone: /srv/apps/riadthreads/repo/deploy/deploy.sh
#
#   deploy.sh init <env>                  first time only: create secrets, keyfile and storage config
#   deploy.sh up <env> [git-ref]          build and start (optionally at a branch, tag or commit)
#   deploy.sh tools <env> <command...>    run a one-off job in the tools container
#   deploy.sh seed-admin <env>            create the dashboard administrator from the env file
#   deploy.sh backup <env>                database dump into /srv/backups (keeps 14 days)
#   deploy.sh backup-photos <env>         photo storage into /srv/backups (keeps 28 days)
#   deploy.sh flush-cache <env>           empty the cache (do this after importing data)
#   deploy.sh reset-data <env> <env>     WIPE database and photos, then recreate the admin (type the env twice)
#   deploy.sh ps|logs|down <env> [...]    plain docker compose helpers
#
# <env> is "staging" or "production". Each is its own compose project with its own containers,
# network and volumes, so nothing done to one can touch the other.
set -euo pipefail

ROOT=/srv/apps/riadthreads
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cmd="${1:-}"; envname="${2:-}"
case "$envname" in
  staging) STACK=riad-staging ;;
  production) STACK=riad-prod ;;
  *) echo "Usage: deploy.sh <init|up|tools|seed-admin|backup|backup-photos|flush-cache|reset-data|ps|logs|down> <staging|production> [...]"; exit 1 ;;
esac
ENV_FILE="$ROOT/env/$envname.env"
STATE_DIR="$ROOT/state/$envname"

# With only one of the two keys every enquiry is refused, or the spam box checks nothing.
check_turnstile() {
  local site secret
  site=$(sed -n 's/^TURNSTILE_SITE_KEY=//p' "$ENV_FILE")
  secret=$(sed -n 's/^TURNSTILE_SECRET=//p' "$ENV_FILE")
  if { [ -n "$site" ] && [ -z "$secret" ]; } || { [ -z "$site" ] && [ -n "$secret" ]; }; then
    echo "Set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET in $ENV_FILE, or neither."; exit 1
  fi
}

compose() {
  STACK="$STACK" STATE_DIR="$STATE_DIR" TAG="$(git -C "$REPO" rev-parse --short HEAD)" \
    docker compose --env-file "$ENV_FILE" -p "$STACK" -f "$REPO/deploy/compose.yml" "$@"
}

rand() { openssl rand -hex "$(( $1 / 2 ))"; }

render_s3_config() {
  set -a; . "$ENV_FILE"; set +a
  sed -e "s|\${S3_ACCESS_KEY}|$S3_ACCESS_KEY|" -e "s|\${S3_SECRET_KEY}|$S3_SECRET_KEY|" \
    "$REPO/docker/seaweedfs/s3.template.json" > "$STATE_DIR/s3.json"
  chmod 600 "$STATE_DIR/s3.json"
}

case "$cmd" in
  init)
    [ -f "$ENV_FILE" ] && { echo "$ENV_FILE already exists. Not overwriting."; exit 1; }
    mkdir -p "$ROOT/env" "$STATE_DIR/import"
    umask 077
    cp "$REPO/deploy/env.$envname.example" "$ENV_FILE"
    for n in 64 48 32 24; do
      while grep -q "__RANDOM_${n}__" "$ENV_FILE"; do
        sed -i "0,/__RANDOM_${n}__/s//$(rand "$n")/" "$ENV_FILE"
      done
    done
    chmod 600 "$ENV_FILE"
    # MongoDB needs a shared key file for its replica set; the mongo user (uid 999) must own it.
    openssl rand -base64 756 | sudo tee "$STATE_DIR/mongo-keyfile" >/dev/null
    sudo chown 999:999 "$STATE_DIR/mongo-keyfile"; sudo chmod 400 "$STATE_DIR/mongo-keyfile"
    render_s3_config
    echo "Created $ENV_FILE and $STATE_DIR. Fill in ADMIN_EMAIL, ADMIN_PASSWORD and the email settings, then run: deploy.sh up $envname"
    ;;
  up)
    ref="${3:-}"
    [ -n "$ref" ] && git -C "$REPO" checkout --quiet "$ref"
    check_turnstile
    render_s3_config
    compose up -d --build --remove-orphans
    compose ps
    ;;
  tools)
    shift 2
    compose run --rm riad-tools "$@"
    ;;
  seed-admin)
    compose run --rm riad-tools pnpm exec tsx src/scripts/seed-admin.ts
    ;;
  backup)
    mkdir -p /srv/backups
    out="/srv/backups/$envname-$(date -u +%Y%m%d-%H%M%S).archive.gz"
    set -a; . "$ENV_FILE"; set +a
    docker exec "$STACK-riad-mongo-1" mongodump --quiet -u root -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin \
      --db "$MONGO_DB" --archive --gzip > "$out"
    chmod 600 "$out"
    find /srv/backups -name "$envname-*.archive.gz" -mtime +14 -delete
    echo "Backup written: $out ($(du -h "$out" | cut -f1))"
    ;;
  backup-photos)
    mkdir -p /srv/backups
    out="$envname-photos-$(date -u +%Y%m%d).tar.gz"
    docker run --rm -v "${STACK}_seaweed-data:/data:ro" -v /srv/backups:/out alpine tar czf "/out/$out" -C /data .
    # The container wrote it as root; hand it to the deploy user (this script is also run by cron as deploy).
    sudo -n chown "$(id -u):$(id -g)" "/srv/backups/$out"
    chmod 600 "/srv/backups/$out"
    find /srv/backups -name "$envname-photos-*.tar.gz" -mtime +28 -delete
    echo "Photo backup written: /srv/backups/$out ($(du -h "/srv/backups/$out" | cut -f1))"
    ;;
  flush-cache)
    docker exec "$STACK-riad-redis-cache-1" redis-cli flushall
    docker restart "$STACK-web" >/dev/null
    ;;
  reset-data)
    [ "${3:-}" = "$envname" ] || { echo "This DELETES all products, photos and enquiries in $envname. Repeat the name to confirm: deploy.sh reset-data $envname $envname"; exit 1; }
    "$0" backup "$envname" || true
    set -a; . "$ENV_FILE"; set +a
    docker exec "$STACK-riad-mongo-1" mongosh --quiet -u root -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin \
      --eval "db.getSiblingDB('$MONGO_DB').dropDatabase()"
    compose stop riad-web riad-api riad-worker
    compose rm -f -s -v riad-seaweed
    docker volume rm "${STACK}_seaweed-data"
    compose up -d
    sleep 15
    "$0" flush-cache "$envname"
    "$0" seed-admin "$envname"
    echo "Reset done for $envname: empty catalogue, admin recreated."
    ;;
  ps|logs|down)
    shift 2
    compose "$cmd" "$@"
    ;;
  *) echo "Unknown command: $cmd"; exit 1 ;;
esac
