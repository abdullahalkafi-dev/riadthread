// Runs once, the first time a MongoDB container starts with an empty data volume.
// Creates the application's own user: it can read and write its one database and nothing else.
const dbName = process.env.APP_DB;
db.getSiblingDB(dbName).createUser({
  user: process.env.APP_USER,
  pwd: process.env.APP_PASSWORD,
  roles: [{ role: 'readWrite', db: dbName }],
});
