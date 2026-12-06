import { describe, expect, it } from 'vitest';

import { app, publicAppApi } from './app.ts';
import { request } from './test/api.ts';

const dummyId = '00000000-0000-7000-8000-000000000000';

/** The routes of the app's API that need a login, with the path parameters filled in. */
function privateRoutes() {
  const publicPrefixes = publicAppApi.map((path) => path.replace(/\*$/, ''));
  return app.routes
    .filter((r) => r.method !== 'ALL' && r.path.startsWith('/api/app/'))
    .filter((r) => !publicPrefixes.some((prefix) => r.path.startsWith(prefix)))
    .map((r) => ({ method: r.method, path: r.path.replace(/:\w+/g, dummyId) }));
}

describe('login check', () => {
  it('covers the private routes', () => {
    const paths = privateRoutes().map((r) => r.path);
    expect(paths).toContain('/api/app/recipes');
    expect(paths).toContain('/api/app/week-plan');
    expect(paths).toContain('/api/app/profile');
  });

  it('rejects every private route of the app API without a session', async () => {
    for (const { method, path } of privateRoutes()) {
      const res = await request(path, { method });
      expect({ method, path, status: res.status }).toEqual({ method, path, status: 401 });
    }
  });
});
