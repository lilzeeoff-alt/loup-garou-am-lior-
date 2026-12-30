import { getStore } from '@netlify/blobs';

export default async (req) => {
  const store = getStore({ name: 'dhib', consistency: 'strong' });
  const key = new URL(req.url).pathname.replace(/^\/db\/?/, '');
  const code = process.env.ADMIN_CODE;
  const isAdmin = !!code && req.headers.get('x-admin') === encodeURIComponent(code);
  if (key === 'admin') return new Response('', { status: isAdmin ? 200 : 403 });
  if (req.method === 'GET' && !key) {
    const { blobs } = await store.list();
    const all = {};
    await Promise.all(blobs.map(async (b) => {
      const v = await store.get(b.key, { type: 'json' });
      if (v !== null) all[b.key] = v;
    }));
    return Response.json(all, { headers: { 'Cache-Control': 'no-store' } });
  }
  if (req.method === 'POST' && /^(game|players|actions)\/[\w-]+$/.test(key)) {
    // الأدمين برك يبدا اللعبة ويحذف اللاعبين
    const body = await req.text();
    if (!isAdmin && (key.startsWith('game/') || (key.startsWith('players/') && body === 'null')))
      return new Response('admin only', { status: 403 });
    if (body.length > 20000) return new Response('too big', { status: 413 });
    let v;
    try { v = JSON.parse(body); } catch { return new Response('bad', { status: 400 }); }
    if (v === null) await store.delete(key);
    else await store.setJSON(key, v);
    return new Response('ok');
  }
  return new Response('not found', { status: 404 });
};

export const config = { path: ['/db', '/db/*'] };
