import mongoose from 'mongoose';
import request from 'supertest';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { env } from '../../config/env';
import { countQueries, sampleJpeg, setup, teardown, TAG, uploadImage, waitForMedia, type Session } from '../../test/helpers';
import { Product } from '../product/product.model';
import { Category, Collection } from '../taxonomy/taxonomy.model';
import { Media } from './media.model';
import { deleteMedia } from './media.service';

let admin: Session;
let app: Awaited<ReturnType<typeof setup>>['app'];
let categoryId = '';
let collectionId = '';
const mediaIds: string[] = [];
const productIds: string[] = [];

/** Two products: A is published (and must stay publishable), B is a draft with two colours. */
let A = { id: '', colour: '' };
let B = { id: '', blue: '', red: '' };
/** Photos: onA is A's cover, swatch is only a colour swatch, free1..free4 are not used anywhere. */
let onA = '';
let swatch = '';
let free: string[] = [];

const api = (p: string) => `/api/v1/admin/media${p}`;

async function newImage(colour: string, width = 1100, height = 1400) {
  const res = await admin.post(api('')).attach('file', await sampleJpeg(width, height, colour), 'lib.jpg');
  expect(res.status, JSON.stringify(res.body)).toBe(202);
  mediaIds.push(res.body.data.id);
  const done = await waitForMedia(admin, res.body.data.id);
  expect(done.status, done.error).toBe('ready');
  return done as { id: string; url: string; variants: Array<{ url: string }> };
}

const productMedia = async (id: string) =>
  ((await admin.get(`/api/v1/admin/products/${id}`)).body.data.media as Array<{ mediaId: string; colourId: string | null; alt: string }>).map(
    ({ mediaId, colourId, alt }) => ({ mediaId, colourId, alt }),
  );

const publicFile = (url: string) => fetch(`${env.S3_ENDPOINT}/${env.S3_BUCKET_PUBLIC}/${url.replace(/^\/media\//, '')}`);

beforeAll(async () => {
  ({ app, admin } = await setup());
  categoryId = (await admin.post('/api/v1/admin/categories').send({ name: `${TAG} Library Cat` })).body.data.id;
  collectionId = (await admin.post('/api/v1/admin/collections').send({ name: `${TAG} Library Col` })).body.data.id;

  onA = (await uploadImage(admin, '#1f4a36')).id;
  swatch = (await uploadImage(admin, '#1f3a8a')).id;
  mediaIds.push(onA, swatch);
  for (const colour of ['#b9603f', '#6b2d5c', '#3c7a89', '#7a7a2a']) {
    const m = await uploadImage(admin, colour);
    free.push(m.id);
    mediaIds.push(m.id);
  }

  A = { id: '', colour: new mongoose.Types.ObjectId().toString() };
  const a = await admin.post('/api/v1/admin/products').send({
    name: `${TAG} Library A`, code: `${TAG}-LA`.toUpperCase(), categoryId, collectionId,
    wholesale: { moq: 12, packText: 'Pack of 6', packSize: 6 },
    colours: [{ _id: A.colour, name: 'Emerald', hex: '#0f4a36', family: 'Green', swatchMediaId: onA }],
    sizes: [{ label: 'M', available: true }],
    media: [{ mediaId: onA, colourId: null, alt: 'Front of A' }],
  });
  expect(a.status, JSON.stringify(a.body)).toBe(201);
  A.id = a.body.data.id;
  productIds.push(A.id);
  expect((await admin.post(`/api/v1/admin/products/${A.id}/publish`)).status).toBe(200);

  B = { id: '', blue: new mongoose.Types.ObjectId().toString(), red: new mongoose.Types.ObjectId().toString() };
  const b = await admin.post('/api/v1/admin/products').send({
    name: `${TAG} Library B`, code: `${TAG}-LB`.toUpperCase(), categoryId, collectionId,
    wholesale: { moq: 12, packText: 'Pack of 6', packSize: 6 },
    colours: [
      { _id: B.blue, name: 'Blue', hex: '#1f3a8a', family: 'Blue', swatchMediaId: swatch },
      { _id: B.red, name: 'Red', hex: '#a3321f', family: 'Red', swatchMediaId: swatch },
    ],
    sizes: [{ label: 'M', available: true }],
  });
  expect(b.status, JSON.stringify(b.body)).toBe(201);
  B.id = b.body.data.id;
  productIds.push(B.id);
});

afterAll(async () => {
  await Product.deleteMany({ _id: { $in: productIds } });
  await Category.deleteMany({ name: new RegExp(`^${TAG}`) });
  await Collection.deleteMany({ name: new RegExp(`^${TAG}`) });
  for (const id of mediaIds) await deleteMedia(id).catch(() => undefined);
  await Media.deleteMany({ _id: { $in: mediaIds } });
  await teardown();
});

describe('photos of any size', () => {
  it('accepts small and very large photos and tags the small one as low resolution', async () => {
    const small = await newImage('#ffffff', 400, 400);
    const big = await newImage('#222222', 4200, 3000);

    const low = await admin.get(api('?lowRes=true&limit=100'));
    const ids = (low.body.data as Array<{ id: string }>).map((m) => m.id);
    expect(ids).toContain(small.id);
    expect(ids).not.toContain(big.id);
    expect(ids).not.toContain(onA);
  });

  it('still refuses files that are not real images', async () => {
    const res = await admin.post(api('')).attach('file', Buffer.from('not an image'), 'evil.jpg');
    expect(res.status).toBe(422);
  });
});

describe('the library list', () => {
  it('separates photos that are used from photos waiting to be placed, with counters', async () => {
    const unused = await admin.get(api('?use=unused&type=image&limit=100'));
    const unusedIds = (unused.body.data as Array<{ id: string }>).map((m) => m.id);
    for (const id of free) expect(unusedIds).toContain(id);
    expect(unusedIds).not.toContain(onA);
    expect(unusedIds).not.toContain(swatch); // a swatch counts as used

    const used = await admin.get(api('?use=used&type=image&limit=100'));
    const usedIds = (used.body.data as Array<{ id: string }>).map((m) => m.id);
    expect(usedIds).toEqual(expect.arrayContaining([onA, swatch]));

    const { all, unused: u, used: us, lowRes } = unused.body.meta.counts;
    expect(u + us).toBe(all);
    expect(lowRes).toBeGreaterThan(0);
  });

  it('shows where each photo is used and filters by product and category', async () => {
    const res = await admin.get(api(`?productId=${A.id}`));
    const row = (res.body.data as Array<{ id: string; usage: { products: Array<{ productName: string; categoryName: string; colourId: string | null; alt: string }>; otherCount: number } }>).find((m) => m.id === onA)!;
    expect(row.usage.products).toHaveLength(1);
    expect(row.usage.products[0]).toMatchObject({ productName: `${TAG} Library A`, categoryName: `${TAG} Library Cat`, colourId: null, alt: 'Front of A' });
    expect(row.usage.otherCount).toBe(1); // A's colour uses it as a swatch too

    const byCategory = await admin.get(api(`?categoryId=${categoryId}&limit=100`));
    expect((byCategory.body.data as Array<{ id: string }>).map((m) => m.id)).toContain(onA);
    const none = await admin.get(api(`?productId=${B.id}`));
    expect(none.body.data).toHaveLength(0);
  });

  it('runs the same number of queries for one row and for many', async () => {
    const one = await countQueries(() => admin.get(api('?limit=1')));
    const many = await countQueries(() => admin.get(api('?limit=60')));
    expect(many.result.body.data.length).toBeGreaterThan(1);
    expect(many.queries).toBe(one.queries);
    expect(many.queries).toBeLessThanOrEqual(20);
  });

  it('lists every use of one file in the detail view', async () => {
    const detail = await admin.get(api(`/${swatch}/usage`));
    expect(detail.status).toBe(200);
    expect(detail.body.data.products).toEqual([]);
    expect(detail.body.data.swatches.map((s: { colourName: string }) => s.colourName).sort()).toEqual(['Blue', 'Red']);

    const cover = await admin.get(api(`/${onA}/usage`));
    expect(cover.body.data.products[0].productName).toBe(`${TAG} Library A`);
    expect(cover.body.data.categories).toEqual([]);
    expect(cover.body.data.settings).toBe(false);
  });

  it('keeps the library private', async () => {
    expect((await request(app).get(api(''))).status).toBe(401);
    expect((await request(app).get(api(`/${onA}/usage`))).status).toBe(401);
    expect((await admin.agent.post(api('/assign')).send({})).status).toBe(403);
  });
});

describe('placing photos on products', () => {
  it('places several photos at once with generated alt text and never duplicates one', async () => {
    const before = (await admin.get(api('?limit=1'))).body.meta.counts.unused as number;
    const res = await admin.post(api('/assign')).send({ mediaIds: [free[0], free[1]], productId: B.id, colourId: B.blue });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toMatchObject({ assigned: 2, updated: 0, product: { id: B.id, name: `${TAG} Library B` } });

    expect(await productMedia(B.id)).toEqual([
      { mediaId: free[0], colourId: B.blue, alt: `${TAG} Library B in Blue` },
      { mediaId: free[1], colourId: B.blue, alt: `${TAG} Library B in Blue` },
    ]);
    expect((await admin.get(api('?limit=1'))).body.meta.counts.unused).toBe(before - 2);

    // The same photo again with another colour changes its colour, it does not appear twice.
    const again = await admin.post(api('/assign')).send({ mediaIds: [free[0]], productId: B.id, colourId: B.red });
    expect(again.body.data).toMatchObject({ assigned: 0, updated: 1 });
    const list = await productMedia(B.id);
    expect(list).toHaveLength(2);
    expect(list[0]).toEqual({ mediaId: free[0], colourId: B.red, alt: `${TAG} Library B in Red` });
  });

  it('can make the first chosen photo the cover, and tag a photo with no colour', async () => {
    const res = await admin.post(api('/assign')).send({ mediaIds: [free[2]], productId: B.id, colourId: null, cover: true });
    expect(res.status).toBe(200);
    const list = await productMedia(B.id);
    expect(list[0]).toEqual({ mediaId: free[2], colourId: null, alt: `${TAG} Library B` });
    expect(list).toHaveLength(3);
  });

  it('refuses unknown colours, unknown files and documents', async () => {
    const wrongColour = await admin.post(api('/assign')).send({ mediaIds: [free[3]], productId: B.id, colourId: A.colour });
    expect(wrongColour.status).toBe(400);

    const ghost = await admin.post(api('/assign')).send({ mediaIds: [new mongoose.Types.ObjectId().toString()], productId: B.id, colourId: null });
    expect(ghost.status).toBe(400);

    const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(2048, 1), Buffer.from('\n%%EOF\n')]);
    const doc = await admin.post(api('')).attach('file', pdf, 'sheet.pdf');
    mediaIds.push(doc.body.data.id);
    const asDoc = await admin.post(api('/assign')).send({ mediaIds: [doc.body.data.id], productId: B.id, colourId: null });
    expect(asDoc.status).toBe(422);
    expect(await productMedia(B.id)).toHaveLength(3); // nothing changed
  });

  it('edits a photo on a product in place: colour and alt text, without removing it', async () => {
    const colour = await admin.patch(api(`/${free[1]}/products/${B.id}`)).send({ colourId: B.red });
    expect(colour.status, JSON.stringify(colour.body)).toBe(200);
    expect(colour.body.data).toMatchObject({ productId: B.id, colourId: B.red, colourName: 'Red', alt: `${TAG} Library B in Red` });

    const alt = await admin.patch(api(`/${free[1]}/products/${B.id}`)).send({ alt: 'Hand-written alt text' });
    expect(alt.body.data.alt).toBe('Hand-written alt text');

    // Text the owner wrote survives a later colour change.
    const back = await admin.patch(api(`/${free[1]}/products/${B.id}`)).send({ colourId: B.blue });
    expect(back.body.data).toMatchObject({ colourId: B.blue, alt: 'Hand-written alt text' });

    const missing = await admin.patch(api(`/${free[3]}/products/${B.id}`)).send({ colourId: B.blue });
    expect(missing.status).toBe(404);
    const bad = await admin.patch(api(`/${free[1]}/products/${B.id}`)).send({ colourId: A.colour });
    expect(bad.status).toBe(400);
  });

  it('takes a photo off a product and puts it back in the unused list', async () => {
    const res = await admin.del(api(`/${free[2]}/products/${B.id}`));
    expect(res.status).toBe(200);
    expect((await productMedia(B.id)).map((m) => m.mediaId)).not.toContain(free[2]);
    const unused = await admin.get(api('?use=unused&type=image&limit=100'));
    expect((unused.body.data as Array<{ id: string }>).map((m) => m.id)).toContain(free[2]);
    expect((await admin.del(api(`/${free[2]}/products/${B.id}`))).status).toBe(404);
  });
});

describe('published products stay publishable', () => {
  it('refuses to remove the only cover photo of a live product, and changes nothing', async () => {
    const res = await admin.del(api(`/${onA}/products/${A.id}`));
    expect(res.status).toBe(422);
    expect(res.body.errorSources.length).toBeGreaterThan(0);
    expect((await productMedia(A.id)).map((m) => m.mediaId)).toEqual([onA]);

    const blankAlt = await admin.patch(api(`/${onA}/products/${A.id}`)).send({ alt: '' });
    expect(blankAlt.status).toBe(422);
    expect((await productMedia(A.id))[0]!.alt).toBe('Front of A');
  });

  it('still lets photos be added to a live product', async () => {
    const res = await admin.post(api('/assign')).send({ mediaIds: [free[3]], productId: A.id, colourId: A.colour });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect((await productMedia(A.id)).map((m) => m.mediaId)).toEqual([onA, free[3]]);
  });

  it('moves a photo between products, and undoes the move when the old product refuses to let go', async () => {
    // Draft B -> live A works.
    const moved = await admin.post(api(`/${free[0]}/move`)).send({ fromProductId: B.id, toProductId: A.id, colourId: A.colour });
    expect(moved.status, JSON.stringify(moved.body)).toBe(200);
    expect(moved.body.data).toMatchObject({ productId: A.id, colourName: 'Emerald' });
    expect((await productMedia(B.id)).map((m) => m.mediaId)).not.toContain(free[0]);
    expect((await productMedia(A.id)).map((m) => m.mediaId)).toContain(free[0]);

    // Take A back to a single photo, so its cover is the only thing keeping it publishable.
    expect((await admin.del(api(`/${free[0]}/products/${A.id}`))).status).toBe(200);
    expect((await admin.del(api(`/${free[3]}/products/${A.id}`))).status).toBe(200);

    // Live A -> draft B: A's cover cannot leave, so B must not keep it.
    const refused = await admin.post(api(`/${onA}/move`)).send({ fromProductId: A.id, toProductId: B.id, colourId: B.blue });
    expect(refused.status).toBe(422);
    expect((await productMedia(B.id)).map((m) => m.mediaId)).not.toContain(onA);
    expect((await productMedia(A.id)).map((m) => m.mediaId)).toContain(onA);
  });
});

describe('replacing a photo', () => {
  it('swaps the file under the same id, keeps products pointing at it and removes the old files', async () => {
    const target = free[1]; // placed on draft B
    const before = (await admin.get(api(`/${target}`))).body.data as { url: string; variants: Array<{ url: string }>; width: number };
    expect((await publicFile(before.url)).status).toBe(200);

    const res = await admin.post(api(`/${target}/replace`)).attach('file', await sampleJpeg(2000, 2600, '#aa3322'), 'bigger.jpg');
    expect(res.status, JSON.stringify(res.body)).toBe(202);
    expect(res.body.data.replacing).toBe(true);
    // The live image does not change until the new one is ready.
    expect(res.body.data.url).toBe(before.url);

    let after = res.body.data as { url: string; replacing: boolean; variants: Array<{ url: string }>; width: number; error: string | null };
    for (let i = 0; i < 60 && after.replacing; i++) {
      await new Promise((r) => setTimeout(r, 500));
      after = (await admin.get(api(`/${target}`))).body.data;
    }
    expect(after.replacing).toBe(false);
    expect(after.error).toBeNull();
    expect(after.width).toBe(2000);
    expect(after.url).not.toBe(before.url);
    expect(after.url).toMatch(/\/v1\//);

    expect((await publicFile(after.url)).status).toBe(200);
    expect((await publicFile(before.url)).status).toBe(404);
    expect((await productMedia(B.id)).map((m) => m.mediaId)).toContain(target);
  });

  it('refuses a file that is not an image, and keeps the current photo', async () => {
    const target = free[1];
    const before = (await admin.get(api(`/${target}`))).body.data.url as string;
    const res = await admin.post(api(`/${target}/replace`)).attach('file', Buffer.from('definitely not an image'), 'x.jpg');
    expect(res.status).toBe(422);
    const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(2048, 1), Buffer.from('\n%%EOF\n')]);
    expect((await admin.post(api(`/${target}/replace`)).attach('file', pdf, 'x.pdf')).status).toBe(422);
    const current = (await admin.get(api(`/${target}`))).body.data;
    expect(current.url).toBe(before);
    expect(current.replacing).toBe(false);
    expect((await publicFile(before)).status).toBe(200);
  });

  it('does not touch the stored image when it cannot be processed', async () => {
    // A file that passes the type check but whose pixels cannot be decoded fails inside the worker.
    const target = free[1];
    const before = (await admin.get(api(`/${target}`))).body.data.url as string;
    const valid = await sharp({ create: { width: 1200, height: 1200, channels: 3, background: '#445566' } }).png().toBuffer();
    const broken = Buffer.concat([valid.subarray(0, valid.length - 40), Buffer.alloc(40, 0)]);
    const res = await admin.post(api(`/${target}/replace`)).attach('file', broken, 'broken.png');
    // Either the upload check or the worker refuses it; in both cases the photo stays as it was.
    if (res.status === 202) {
      let state = res.body.data as { replacing: boolean };
      for (let i = 0; i < 60 && state.replacing; i++) {
        await new Promise((r) => setTimeout(r, 500));
        state = (await admin.get(api(`/${target}`))).body.data;
      }
    } else {
      expect(res.status).toBe(422);
    }
    const current = (await admin.get(api(`/${target}`))).body.data;
    expect(current.status).toBe('ready');
    expect(current.url).toBe(before);
    expect((await publicFile(before)).status).toBe(200);
  });
});

describe('enhanced images', () => {
  const upload = async (name: string) => {
    const res = await admin.post(api('')).attach('file', await sampleJpeg(900, 1600, '#456789'), name);
    expect(res.status, JSON.stringify(res.body)).toBe(202);
    mediaIds.push(res.body.data.id);
    const done = await waitForMedia(admin, res.body.data.id);
    return done as { id: string; isEnhanced: boolean };
  };

  it('marks files by name, orders the real photo last on a product and lets the owner change the mark', async () => {
    const real = await upload(`${TAG}-x.jpg`);
    const courtyard = await upload(`${TAG}-x__ai-courtyard.jpg`);
    const studio = await upload(`${TAG}-x__ai-studio.jpg`);
    expect([real.isEnhanced, courtyard.isEnhanced, studio.isEnhanced]).toEqual([false, true, true]);

    const draft = await admin.post('/api/v1/admin/products').send({ name: `${TAG} Library C`, code: `${TAG}-LC`.toUpperCase(), categoryId, collectionId });
    expect(draft.status, JSON.stringify(draft.body)).toBe(201);
    productIds.push(draft.body.data.id);
    const placed = await admin.post(api('/assign')).send({ mediaIds: [real.id, courtyard.id, studio.id], productId: draft.body.data.id, colourId: null });
    expect(placed.status, JSON.stringify(placed.body)).toBe(200);
    expect((await productMedia(draft.body.data.id)).map((m) => m.mediaId)).toEqual([studio.id, courtyard.id, real.id]);

    const changed = await admin.patch(api(`/${real.id}`)).send({ isEnhanced: true });
    expect(changed.status, JSON.stringify(changed.body)).toBe(200);
    expect(changed.body.data.isEnhanced).toBe(true);
  });
});
