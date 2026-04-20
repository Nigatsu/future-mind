import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { Server } from 'node:http';
import { bootstrapE2E, teardownE2E, E2EContext } from './setup';

async function makePng(w = 400, h = 300): Promise<Buffer> {
  return sharp({
    create: { width: w, height: h, channels: 3, background: { r: 50, g: 100, b: 150 } },
  })
    .png()
    .toBuffer();
}

describe('Images E2E', () => {
  let ctx: E2EContext;
  let server: Server;
  let auth: string;

  beforeAll(async () => {
    ctx = await bootstrapE2E();
    server = ctx.app.getHttpServer() as Server;
    auth = `Bearer ${ctx.token}`;
  });

  afterAll(async () => {
    await teardownE2E(ctx);
  });

  it('rejects unauthenticated POST', async () => {
    const res = await request(server).post('/images').field('title', 'x');
    expect(res.status).toBe(401);
  });

  it('rejects bad token', async () => {
    const res = await request(server)
      .post('/images')
      .set('Authorization', 'Bearer nope')
      .field('title', 'x');
    expect(res.status).toBe(401);
  });

  it('uploads an image with resize', async () => {
    const png = await makePng(400, 300);
    const res = await request(server)
      .post('/images')
      .set('Authorization', auth)
      .field('title', 'sunset')
      .field('width', '200')
      .field('height', '200')
      .attach('file', png, 'sunset.png');
    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.url).toMatch(/\/static\/images\/.+\.png$/);
    expect(res.body.title).toBe('sunset');
    expect(Math.max(res.body.width, res.body.height)).toBeLessThanOrEqual(200);

    const filename = path.basename(res.body.url);
    const onDisk = path.join(ctx.storageDir, filename);
    await expect(fs.access(onDisk)).resolves.toBeUndefined();
  });

  it('uploads without dims (keeps original)', async () => {
    const png = await makePng(150, 150);
    const res = await request(server)
      .post('/images')
      .set('Authorization', auth)
      .field('title', 'plain')
      .attach('file', png, 'plain.png');
    expect(res.status).toBe(201);
    expect(res.body.width).toBe(150);
    expect(res.body.height).toBe(150);
  });

  it('rejects missing title', async () => {
    const png = await makePng();
    const res = await request(server)
      .post('/images')
      .set('Authorization', auth)
      .attach('file', png, 'x.png');
    expect(res.status).toBe(400);
  });

  it('rejects non-image file', async () => {
    const res = await request(server)
      .post('/images')
      .set('Authorization', auth)
      .field('title', 'bad')
      .attach('file', Buffer.from('not-an-image'), 'bad.txt');
    expect(res.status).toBe(400);
  });

  it('rejects file over size limit (413)', async () => {
    // MAX_UPLOAD_MB=5, make 6MB buffer
    const big = Buffer.alloc(6 * 1024 * 1024, 0);
    const res = await request(server)
      .post('/images')
      .set('Authorization', auth)
      .field('title', 'big')
      .attach('file', big, 'big.png');
    expect(res.status).toBe(413);
  });

  it('lists with pagination + title filter (case-insensitive)', async () => {
    const png = await makePng(10, 10);
    await request(server)
      .post('/images')
      .set('Authorization', auth)
      .field('title', 'Mountain Vista')
      .attach('file', png, 'm.png');

    const list = await request(server)
      .get('/images')
      .query({ title: 'mountain', page: 1, limit: 10 })
      .set('Authorization', auth);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);
    expect(list.body.page).toBe(1);
    expect(list.body.limit).toBe(10);
    expect(list.body.total).toBeGreaterThanOrEqual(1);
    expect(list.body.data[0].title.toLowerCase()).toContain('mountain');
  });

  it('GET /images/:id returns 404 for unknown id', async () => {
    const res = await request(server)
      .get('/images/00000000-0000-0000-0000-000000000099')
      .set('Authorization', auth);
    expect(res.status).toBe(404);
  });

  it('GET /images/:id returns image when exists', async () => {
    const png = await makePng(20, 20);
    const up = await request(server)
      .post('/images')
      .set('Authorization', auth)
      .field('title', 'solo')
      .attach('file', png, 's.png');
    const id = up.body.id;
    const res = await request(server).get(`/images/${id}`).set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(id);
  });

  it('GET /images/:id rejects non-uuid', async () => {
    const res = await request(server).get('/images/not-a-uuid').set('Authorization', auth);
    expect(res.status).toBe(400);
  });

  it('static images are publicly reachable', async () => {
    const png = await makePng(30, 30);
    const up = await request(server)
      .post('/images')
      .set('Authorization', auth)
      .field('title', 'pub')
      .attach('file', png, 'p.png');
    expect(up.status).toBe(201);
    const url = new URL(up.body.url);
    const res = await request(server).get(url.pathname);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/');
  });
});
