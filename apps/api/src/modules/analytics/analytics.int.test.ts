import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { countQueries, setup, teardown, TAG, type Session } from '../../test/helpers';
import { Enquiry, type EnquiryDoc } from '../enquiry/enquiry.model';
import { Product } from '../product/product.model';
import { TrackingEvent } from '../tracking/event.model';
import type { ProductStatsRow } from './productStats.service';

let admin: Session;
let app: Awaited<ReturnType<typeof setup>>['app'];

const DAY = 86_400_000;
const ids = { a: new mongoose.Types.ObjectId(), b: new mongoose.Types.ObjectId(), c: new mongoose.Types.ObjectId() };
const visitor = (n: number) => `${TAG}-visitor-${n}-aaaaaaaa`;
let counter = 0;
const eventId = () => `${TAG}-evt-${++counter}-${Math.random().toString(36).slice(2, 8)}`;

/** Sends events through the public collector, exactly as the website does. */
async function send(visitorN: number, events: Array<{ type: string; productId: ObjectIdLike }>) {
  const res = await request(app)
    .post('/api/v1/tracking/events')
    .send({
      consent: true,
      visitorId: visitor(visitorN),
      sessionId: `${TAG}-session-${visitorN}-aaaaaa`,
      events: events.map((e) => ({
        eventId: eventId(),
        type: e.type,
        path: '/products/test',
        productId: String(e.productId),
        at: Date.now(),
      })),
    });
  expect(res.status, JSON.stringify(res.body)).toBe(202);
}
type ObjectIdLike = mongoose.Types.ObjectId;

async function makeProduct(id: mongoose.Types.ObjectId, name: string) {
  await Product.create({
    _id: id,
    name: `${TAG} ${name}`,
    slug: `${TAG.toLowerCase()}-${name.toLowerCase()}`,
    code: `${TAG}-${name}`.toUpperCase(),
    categoryId: new mongoose.Types.ObjectId(),
    collectionId: new mongoose.Types.ObjectId(),
  });
}

/** A minimal stored enquiry; only the fields the statistics read are meaningful. */
async function makeEnquiry(n: number, products: ObjectIdLike[], opts: { status?: EnquiryDoc['status']; daysAgo?: number } = {}) {
  const [e] = await Enquiry.create([
    {
      ref: `${TAG}-ENQ-${n}`,
      submissionKey: `${TAG}-submission-${n}`,
      payloadHash: 'test',
      kind: 'product',
      contact: { name: 'Stats Tester', email: 'stats@example.com' },
      items: products.map((productId) => ({ productId, name: 'x', code: 'x', slug: 'x', qty: 12, sizes: [] })),
      status: opts.status ?? 'new',
    },
  ]);
  if (opts.daysAgo) {
    await Enquiry.collection.updateOne({ _id: e!._id }, { $set: { createdAt: new Date(Date.now() - opts.daysAgo * DAY) } });
  }
}

const stats = async (query = 'days=30&limit=100') => {
  const res = await admin.get(`/api/v1/admin/analytics/products?${query}`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  const rows = res.body.data.items as ProductStatsRow[];
  const mine = (id: ObjectIdLike) => rows.find((r) => r.id === String(id));
  return { body: res.body.data, rows, mine };
};

beforeAll(async () => {
  ({ app, admin } = await setup());
  await makeProduct(ids.a, 'Alpha');
  await makeProduct(ids.b, 'Bravo');
  await makeProduct(ids.c, 'Charlie');

  // Visitor 1 looks at Alpha twice, clicks its card, adds it and taps WhatsApp.
  await send(1, [
    { type: 'product_view', productId: ids.a },
    { type: 'product_view', productId: ids.a },
    { type: 'card_click', productId: ids.a },
    { type: 'list_add', productId: ids.a },
    { type: 'whatsapp_click', productId: ids.a },
  ]);
  // Visitor 2 looks at Alpha once and at Bravo once.
  await send(2, [
    { type: 'product_view', productId: ids.a },
    { type: 'product_view', productId: ids.b },
  ]);
  // Charlie was viewed ten days ago, which the default 30 days includes and 7 days does not.
  await TrackingEvent.create({
    eventId: eventId(),
    type: 'product_view',
    visitorId: visitor(1),
    sessionId: `${TAG}-session-1-aaaaaa`,
    path: '/products/test',
    productId: ids.c,
    at: new Date(Date.now() - 10 * DAY),
    expiresAt: new Date(Date.now() + 80 * DAY),
  });

  // Alpha is in two enquiries (one with two colour lines), a spam one and one from 40 days ago.
  await makeEnquiry(1, [ids.a, ids.a]);
  await makeEnquiry(2, [ids.a, ids.b]);
  await makeEnquiry(3, [ids.a], { status: 'spam' });
  await makeEnquiry(4, [ids.a], { daysAgo: 40 });
});

afterAll(async () => {
  await TrackingEvent.deleteMany({ visitorId: new RegExp(`^${TAG}`) });
  await Enquiry.deleteMany({ submissionKey: new RegExp(`^${TAG}-submission`) });
  await Product.deleteMany({ _id: { $in: Object.values(ids) } });
  await teardown();
});

describe('product statistics', () => {
  it('counts views, distinct visitors, clicks, adds, WhatsApp taps and enquiries per product', async () => {
    const { mine } = await stats();
    const a = mine(ids.a)!;
    expect(a).toMatchObject({ name: `${TAG} Alpha`, views: 3, uniqueVisitors: 2, cardClicks: 1, listAdds: 1, whatsappClicks: 1 });
    // Two lines of one enquiry count once; the spam enquiry and the one from 40 days ago do not count.
    expect(a.enquiries).toBe(2);
    expect(a.conversion).toBe(1);

    const b = mine(ids.b)!;
    expect(b).toMatchObject({ views: 1, uniqueVisitors: 1, cardClicks: 0, enquiries: 1, conversion: 1 });
  });

  it('counts the same visitor once however many times they look', async () => {
    const { mine } = await stats();
    // Visitor 1 sent two views of Alpha, but is one visitor.
    expect(mine(ids.a)!.views).toBeGreaterThan(mine(ids.a)!.uniqueVisitors);
  });

  it('never counts a visitor who declined, because they cannot send events', async () => {
    const declined = visitor(9);
    const res = await request(app)
      .post('/api/v1/tracking/events')
      .send({
        consent: false,
        visitorId: declined,
        sessionId: `${TAG}-session-9-aaaaaa`,
        events: [{ eventId: eventId(), type: 'product_view', path: '/', productId: String(ids.a), at: Date.now() }],
      });
    expect(res.status).toBe(400);
    expect(await TrackingEvent.countDocuments({ visitorId: declined })).toBe(0);
    expect((await stats()).mine(ids.a)!.uniqueVisitors).toBe(2);
  });

  it('only looks at the requested period', async () => {
    const thirty = await stats('days=30&limit=100');
    expect(thirty.mine(ids.c)!.views).toBe(1);

    const week = await stats('days=7&limit=100');
    // Nothing of Charlie's falls inside the last seven days, so it is not listed at all.
    expect(week.mine(ids.c)).toBeUndefined();
    expect(week.body.period.days).toBe(7);

    // The enquiry from 40 days ago joins in once the period is long enough.
    expect((await stats('days=60&limit=100')).mine(ids.a)!.enquiries).toBe(3);
  });

  it('ranks by the requested figure and honours the limit', async () => {
    const byEnquiries = await stats('days=30&limit=100&sort=enquiries');
    const mineOnly = byEnquiries.rows.filter((r) => [ids.a, ids.b, ids.c].some((id) => String(id) === r.id));
    expect(mineOnly[0]!.id).toBe(String(ids.a));

    const one = await stats('days=30&limit=1');
    expect(one.rows).toHaveLength(1);
  });

  it('reports totals that count each visitor once across products', async () => {
    const { body } = await stats();
    // Other test or real data may be present, so only compare with what this test is known to add.
    expect(body.totals.uniqueVisitors).toBeGreaterThanOrEqual(2);
    expect(body.totals.views).toBeGreaterThanOrEqual(5);
  });

  it('is private and validates its query', async () => {
    expect((await request(app).get('/api/v1/admin/analytics/products')).status).toBe(401);
    expect((await admin.get('/api/v1/admin/analytics/products?days=0')).status).toBe(400);
    expect((await admin.get('/api/v1/admin/analytics/products?limit=500')).status).toBe(400);
    expect((await admin.get('/api/v1/admin/analytics/products?sort=nonsense')).status).toBe(400);
  });

  it('uses the same number of queries for one product and for many', async () => {
    const small = await countQueries(() => admin.get('/api/v1/admin/analytics/products?days=30&limit=1'));
    const large = await countQueries(() => admin.get('/api/v1/admin/analytics/products?days=30&limit=100'));
    expect(small.result.status).toBe(200);
    expect(large.result.body.data.items.length).toBeGreaterThan(small.result.body.data.items.length);
    // The media lookup is skipped when no returned product has a cover, so allow a difference of one;
    // what must never happen is growth with the number of products.
    expect(large.queries).toBeLessThanOrEqual(4);
    expect(large.queries - small.queries).toBeLessThanOrEqual(1);
  });
});
