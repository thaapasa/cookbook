import { randomBytes } from 'node:crypto';

import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';

import type { Recipe } from '../../shared/recipe.ts';
import { app } from '../app.ts';
import { login, origin, request } from '../test/api.ts';
import { createUser, resetDatabase } from '../test/db.ts';

const missingId = '00000000-0000-7000-8000-000000000000';

let cookie: string;

beforeEach(async () => {
  await resetDatabase();
  await createUser('cook', 'secret');
  cookie = await login('cook', 'secret');
});

async function createRecipe(recipe: unknown, revisionNote?: string): Promise<string> {
  const res = await request('/api/app/recipes', {
    method: 'POST',
    cookie,
    json: { recipe, revisionNote },
  });
  expect(res.status).toBe(201);
  const { id } = (await res.json()) as { id: string };
  return id;
}

async function getJson(path: string, opts = { cookie }): Promise<unknown> {
  const res = await request(path, opts);
  expect(res.status).toBe(200);
  return res.json();
}

function jpeg(): Promise<Buffer> {
  return sharp({ create: { width: 40, height: 30, channels: 3, background: '#c84' } })
    .jpeg()
    .toBuffer();
}

/** The URLs of the full photo and its smaller sizes in a recipe response. */
function photoUrlsOf(recipe: unknown): string[] {
  const { photo } = recipe as Recipe;
  return photo ? [photo.url, ...photo.sizes.map((s) => s.url)] : [];
}

function uploadPhoto(id: string, data: Blob, from = origin, illustration?: string) {
  const body = new FormData();
  body.set('photo', data, 'photo.jpg');
  if (illustration !== undefined) body.set('illustration', illustration);
  return app.request(`/api/app/recipes/${id}/photo`, {
    method: 'PUT',
    headers: { cookie, origin: from },
    body,
  });
}

describe('authorization', () => {
  it('requires a session for every request', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const recipe = { recipe: { title: 'X' } };
    const note = { text: 'X' };
    const requests = [
      request('/api/app/recipes'),
      request(`/api/app/recipes/${id}`),
      request('/api/app/tags'),
      request('/api/app/recipes', { method: 'POST', json: recipe }),
      request(`/api/app/recipes/${id}`, { method: 'PUT', json: recipe }),
      request(`/api/app/recipes/${id}`, { method: 'DELETE' }),
      request(`/api/app/recipes/${id}/photo`, { method: 'PATCH', json: { illustration: true } }),
      request(`/api/app/recipes/${id}/photo`, { method: 'DELETE' }),
      request(`/api/app/recipes/${id}/notes`, { method: 'POST', json: note }),
      request(`/api/app/recipes/${id}/notes/${missingId}`, { method: 'PUT', json: note }),
      request(`/api/app/recipes/${id}/notes/${missingId}`, { method: 'DELETE' }),
      request(`/api/app/recipes/${id}/share`),
      request(`/api/app/recipes/${id}/share`, { method: 'POST' }),
      request(`/api/app/recipes/${id}/share`, { method: 'DELETE' }),
    ];
    for (const res of await Promise.all(requests)) {
      expect(res.status).toBe(401);
    }
  });

  it('rejects a request with an unknown session', async () => {
    expect((await request('/api/app/recipes', { cookie: 'session=forged' })).status).toBe(401);
    const res = await request('/api/app/recipes', {
      method: 'POST',
      cookie: 'session=forged',
      json: { recipe: { title: 'X' } },
    });
    expect(res.status).toBe(401);
  });

  it('rejects a form post from another site', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const res = await uploadPhoto(id, new Blob(['x']), 'https://evil.example');
    expect(res.status).toBe(403);
  });
});

describe('input validation', () => {
  async function postStatus(recipe: unknown) {
    const res = await request('/api/app/recipes', { method: 'POST', cookie, json: { recipe } });
    return res.status;
  }

  it('requires a title', async () => {
    expect(await postStatus({})).toBe(400);
    expect(await postStatus({ title: '   ' })).toBe(400);
  });

  it('rejects invalid times', async () => {
    expect(await postStatus({ title: 'X', activeMinutes: -1 })).toBe(400);
    expect(await postStatus({ title: 'X', totalMinutes: 1.5 })).toBe(400);
    expect(await postStatus({ title: 'X', totalMinutes: '30' })).toBe(400);
  });

  it('requires ingredient names and step text', async () => {
    const ingredientGroups = [{ name: null, ingredients: [{ amount: '1 dl', name: '' }] }];
    expect(await postStatus({ title: 'X', ingredientGroups })).toBe(400);
    expect(await postStatus({ title: 'X', stepGroups: [{ name: null, steps: [' '] }] })).toBe(400);
  });

  it('rejects a body that is not JSON', async () => {
    const res = await app.request('/api/app/recipes', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: '{',
    });
    expect(res.status).toBe(400);
  });

  it('requires the version in an update', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const res = await request(`/api/app/recipes/${id}`, {
      method: 'PUT',
      cookie,
      json: { recipe: { title: 'X' } },
    });
    expect(res.status).toBe(400);
  });

  it('rejects an invalid id', async () => {
    expect((await request('/api/app/recipes/123', { cookie })).status).toBe(400);
  });

  it('rejects an invalid page', async () => {
    expect((await request('/api/app/recipes?page=0', { cookie })).status).toBe(400);
    expect((await request('/api/app/recipes?page=x', { cookie })).status).toBe(400);
  });

  it('requires note text', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const res = await request(`/api/app/recipes/${id}/notes`, {
      method: 'POST',
      cookie,
      json: { text: ' ' },
    });
    expect(res.status).toBe(400);
  });

  it('rejects an invalid share token', async () => {
    expect((await request('/api/app/shared/short')).status).toBe(400);
  });

  it('rejects a photo that is not an image', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    expect((await uploadPhoto(id, new Blob(['not an image']))).status).toBe(400);
  });

  it('rejects an invalid illustration flag', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const photo = new Blob([new Uint8Array(await jpeg())]);
    expect((await uploadPhoto(id, photo, origin, 'yes')).status).toBe(400);
    const patch = (json: unknown) =>
      request(`/api/app/recipes/${id}/photo`, { method: 'PATCH', cookie, json });
    expect((await patch({})).status).toBe(400);
    expect((await patch({ illustration: 'true' })).status).toBe(400);
  });
});

describe('recipes', () => {
  it('returns a created recipe', async () => {
    const id = await createRecipe({
      title: '  Pulla ',
      servings: '',
      totalMinutes: 90,
      tags: ['leivonnainen'],
      ingredientGroups: [{ name: null, ingredients: [{ amount: '5 dl', name: 'maito' }] }],
      stepGroups: [{ name: null, steps: ['Leivo.'] }],
    });

    expect(await getJson(`/api/app/recipes/${id}`)).toEqual({
      id,
      title: 'Pulla',
      description: null,
      servings: null,
      activeMinutes: null,
      totalMinutes: 90,
      source: null,
      photo: null,
      tags: ['leivonnainen'],
      ingredientGroups: [
        { name: null, ingredients: [{ amount: '5 dl', name: 'maito', note: null }] },
      ],
      stepGroups: [{ name: null, steps: ['Leivo.'] }],
      notes: [],
      version: 1,
      untested: false,
    });
  });

  it('updates a recipe', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const res = await request(`/api/app/recipes/${id}`, {
      method: 'PUT',
      cookie,
      json: { recipe: { title: 'Korvapuusti' }, revisionNote: 'Uusi nimi', version: 1 },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ version: 2 });
    expect(await getJson(`/api/app/recipes/${id}`)).toMatchObject({ title: 'Korvapuusti' });
  });

  it('refuses an update to a recipe that has changed since the given version', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const note = await request(`/api/app/recipes/${id}/notes`, {
      method: 'POST',
      cookie,
      json: { text: 'Hyvää!' },
    });
    expect(await note.json()).toMatchObject({ version: 2 });

    const res = await request(`/api/app/recipes/${id}`, {
      method: 'PUT',
      cookie,
      json: { recipe: { title: 'Korvapuusti' }, version: 1 },
    });
    expect(res.status).toBe(409);
    expect(await getJson(`/api/app/recipes/${id}`)).toMatchObject({ title: 'Pulla', version: 2 });
  });

  it('lists and searches recipes and tags', async () => {
    await createRecipe({ title: 'Pulla', tags: ['leivonnainen'] });
    await createRecipe({ title: 'Lohikeitto', tags: ['keitto'] });

    expect(await getJson('/api/app/recipes?q=lohi')).toMatchObject({
      recipes: [{ title: 'Lohikeitto', tags: ['keitto'] }],
      total: 1,
    });
    expect(await getJson('/api/app/recipes?q=lohi&page=1')).toMatchObject({ page: 1 });
    expect(await getJson('/api/app/recipes?tag=leivonnainen')).toMatchObject({
      recipes: [{ title: 'Pulla' }],
    });
    expect(await getJson('/api/app/tags')).toEqual([
      { name: 'keitto', count: 1 },
      { name: 'leivonnainen', count: 1 },
    ]);
  });

  it('returns 404 for a missing recipe', async () => {
    expect((await request(`/api/app/recipes/${missingId}`, { cookie })).status).toBe(404);
    const res = await request(`/api/app/recipes/${missingId}`, {
      method: 'PUT',
      cookie,
      json: { recipe: { title: 'X' }, version: 1 },
    });
    expect(res.status).toBe(404);
  });

  it('deletes a recipe and its photo', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    expect((await uploadPhoto(id, new Blob([new Uint8Array(await jpeg())]))).status).toBe(200);
    const urls = photoUrlsOf(await getJson(`/api/app/recipes/${id}`));

    expect((await request(`/api/app/recipes/${id}`, { method: 'DELETE', cookie })).status).toBe(
      204,
    );
    expect((await request(`/api/app/recipes/${id}`, { cookie })).status).toBe(404);
    for (const url of urls) expect((await app.request(url)).status).toBe(404);
    expect((await request(`/api/app/recipes/${id}`, { method: 'DELETE', cookie })).status).toBe(
      404,
    );
  });

  it('stores and changes the illustration flag of a photo', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const photo = new Blob([new Uint8Array(await jpeg())]);
    const illustration = async () =>
      ((await getJson(`/api/app/recipes/${id}`)) as Recipe).photo?.illustration;
    const patch = (value: boolean) =>
      request(`/api/app/recipes/${id}/photo`, {
        method: 'PATCH',
        cookie,
        json: { illustration: value },
      });

    expect((await patch(true)).status).toBe(404);
    expect((await uploadPhoto(id, photo, origin, 'true')).status).toBe(200);
    expect(await illustration()).toBe(true);
    expect((await patch(false)).status).toBe(200);
    expect(await illustration()).toBe(false);
    expect((await patch(true)).status).toBe(200);

    // A new photo without the flag is a photo of the recipe.
    expect((await uploadPhoto(id, photo)).status).toBe(200);
    expect(await illustration()).toBe(false);
    expect(
      (
        await request(`/api/app/recipes/${missingId}/photo`, {
          method: 'PATCH',
          cookie,
          json: { illustration: true },
        })
      ).status,
    ).toBe(404);
  });

  it('adds, edits and deletes notes', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const added = await request(`/api/app/recipes/${id}/notes`, {
      method: 'POST',
      cookie,
      json: { text: 'Hyvää!' },
    });
    expect(added.status).toBe(201);
    const { note } = (await added.json()) as { note: { id: string; authorName: string } };
    expect(note.authorName).toBe('cook display');

    const notePath = `/api/app/recipes/${id}/notes/${note.id}`;
    const edited = await request(notePath, {
      method: 'PUT',
      cookie,
      json: { text: 'Tosi hyvää!' },
    });
    expect(edited.status).toBe(200);
    expect(await getJson(`/api/app/recipes/${id}`)).toMatchObject({
      notes: [{ text: 'Tosi hyvää!' }],
    });

    expect((await request(notePath, { method: 'DELETE', cookie })).status).toBe(200);
    expect((await request(notePath, { method: 'DELETE', cookie })).status).toBe(404);
  });

  it('stores an uploaded photo and serves it', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    expect((await uploadPhoto(id, new Blob([new Uint8Array(await jpeg())]))).status).toBe(200);
    const urls = photoUrlsOf(await getJson(`/api/app/recipes/${id}`));
    expect(urls).toEqual([
      expect.stringMatching(/^\/images\/[\w-]+\.webp$/),
      expect.stringMatching(/^\/images\/[\w-]+\.s256\.webp$/),
      expect.stringMatching(/^\/images\/[\w-]+\.s768\.webp$/),
    ]);

    for (const url of urls) {
      const image = await app.request(url);
      expect(image.status).toBe(200);
      expect(image.headers.get('content-type')).toBe('image/webp');
    }

    const removed = await request(`/api/app/recipes/${id}/photo`, { method: 'DELETE', cookie });
    expect(removed.status).toBe(200);
    for (const url of urls) expect((await app.request(url)).status).toBe(404);
  });

  it('accepts a photo larger than the 1 MB limit of other requests', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    // Random pixels do not compress, so the PNG is about 2 MB.
    const size = 800;
    const pixels = randomBytes(size * size * 3);
    const png = await sharp(pixels, { raw: { width: size, height: size, channels: 3 } })
      .png()
      .toBuffer();
    expect(png.length).toBeGreaterThan(1024 * 1024);
    expect((await uploadPhoto(id, new Blob([new Uint8Array(png)]))).status).toBe(200);
  });
});

describe('sharing', () => {
  const share = (id: string, method = 'GET') =>
    request(`/api/app/recipes/${id}/share`, { method, cookie });

  async function shareToken(id: string): Promise<string> {
    const res = await share(id, 'POST');
    expect(res.status).toBe(200);
    return ((await res.json()) as { token: string }).token;
  }

  it('shows a shared recipe without a login', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    expect(await (await share(id)).json()).toEqual({ token: null });

    const token = await shareToken(id);
    expect(await (await share(id)).json()).toEqual({ token });
    expect(await getJson(`/api/app/shared/${token}`, { cookie: '' })).toMatchObject({
      id,
      title: 'Pulla',
    });
  });

  it('keeps the same link when the recipe is shared again', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const token = await shareToken(id);
    expect(await shareToken(id)).toBe(token);
  });

  it('hides the untested mark of a shared recipe', async () => {
    const id = await createRecipe({ title: 'Pulla', untested: true });
    const token = await shareToken(id);
    expect(await getJson(`/api/app/recipes/${id}`)).toMatchObject({ untested: true });
    expect(await getJson(`/api/app/shared/${token}`, { cookie: '' })).toMatchObject({
      untested: false,
    });
  });

  it('ends the link when the sharing stops', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const token = await shareToken(id);
    expect((await share(id, 'DELETE')).status).toBe(204);
    expect((await request(`/api/app/shared/${token}`)).status).toBe(404);
    expect(await (await share(id)).json()).toEqual({ token: null });

    const newToken = await shareToken(id);
    expect(newToken).not.toBe(token);
    expect((await request(`/api/app/shared/${newToken}`)).status).toBe(200);
  });

  it('tells search engines not to index the shared recipe', async () => {
    const id = await createRecipe({ title: 'Pulla' });
    const res = await request(`/api/app/shared/${await shareToken(id)}`);
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect((await request('/')).headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });

  it('returns 404 for a missing recipe or an unknown link', async () => {
    expect((await share(missingId)).status).toBe(404);
    expect((await share(missingId, 'POST')).status).toBe(404);
    expect((await share(missingId, 'DELETE')).status).toBe(404);
    expect((await request(`/api/app/shared/${'x'.repeat(43)}`)).status).toBe(404);
  });
});
