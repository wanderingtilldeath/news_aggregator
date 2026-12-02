import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.js';

const ctxOf = () => ({ waitUntil() {} });
const when = new Date(Date.now() - 3600_000).toISOString();
const item = (id, why, extra = {}) => ({ id, title: `Title ${id}`, source: 'a.test', category: 'world', time: when, summary: [`gist ${id}`], why, ...extra });
const snapshot = (items) => ({ generated_at: new Date().toISOString(), days: 7, items });

// Assets are served by path; a missing path is a 404, like the real binding.
function env(files, calls = []) {
  return {
    ORIGIN: 'https://origin.test',
    ASSETS: {
      fetch: async (req) => {
        const path = new URL(req.url).pathname;
        calls.push(path);
        return path in files ? new Response(JSON.stringify(files[path]), { status: 200 }) : new Response('missing', { status: 404 });
      },
    },
  };
}

async function noOrigin(t) {
  const real = globalThis.fetch;
  const origin = [];
  globalThis.fetch = async (req) => {
    origin.push(String(req.url ?? req));
    return new Response(JSON.stringify({ from: 'origin' }), { status: 200 });
  };
  t.after(() => {
    globalThis.fetch = real;
  });
  return origin;
}

const files = {
  '/snapshot.json': snapshot([item('a', 'English why a'), item('b', 'English why b', { category: 'india' })]),
  '/snapshot.hi.json': snapshot([item('a', 'हिंदी क्यों a', { summary: ['हिंदी a'] }), item('b', 'English why b', { category: 'india' })]),
};

test('/digest?lang=hi reads the Hindi snapshot with the same filters', async (t) => {
  const origin = await noOrigin(t);
  const res = await worker.fetch(new Request('https://edge.test/digest?days=7&lang=hi&category=world'), env(files), ctxOf());
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.items.map((i) => [i.id, i.why, i.summary[0]]), [['a', 'हिंदी क्यों a', 'हिंदी a']]);
  assert.equal(body.total, 1);
  assert.equal(res.headers.get('cache-control'), 'public, max-age=300');
  assert.equal(origin.length, 0);

  // The English request is untouched.
  const en = await (await worker.fetch(new Request('https://edge.test/digest?days=7&category=world'), env(files), ctxOf())).json();
  assert.equal(en.items[0].why, 'English why a');
});

test('/digest with an invalid lang, or en, is the English snapshot; a language with no snapshot goes to the origin', async (t) => {
  const origin = await noOrigin(t);
  for (const q of ['lang=en', 'lang=hindi', 'lang=HI', 'lang=h1']) {
    const body = await (await worker.fetch(new Request(`https://edge.test/digest?days=7&${q}`), env(files), ctxOf())).json();
    assert.equal(body.items[0].why, 'English why a', q);
  }
  assert.equal(origin.length, 0);

  const only = env({ '/snapshot.json': files['/snapshot.json'] });
  await worker.fetch(new Request('https://edge.test/digest?days=7&lang=ta'), only, ctxOf());
  assert.equal(origin.length, 1, 'no snapshot for the language (the Worker keeps parsed snapshots per isolate): the origin answers (its database has the translations)');
  assert.ok(origin[0].startsWith('https://origin.test/digest?') && origin[0].includes('lang=ta'));
});

test('/digest/sources counts from the English snapshot whatever the lang', async (t) => {
  await noOrigin(t);
  const calls = [];
  const res = await worker.fetch(new Request('https://edge.test/digest/sources?days=7&lang=hi'), env({ '/snapshot.json': files['/snapshot.json'] }, calls), ctxOf());
  assert.equal(res.status, 200);
  assert.equal((await res.json()).sources.length, 2);
  assert.ok(!calls.includes('/snapshot.hi.json'));
});

test('/story/{id}?lang=hi serves the Hindi file, else the English file, else the origin', async (t) => {
  const origin = await noOrigin(t);
  const stories = {
    '/stories/a.json': { id: 'a', why: 'English why a' },
    '/stories/a.hi.json': { id: 'a', why: 'हिंदी क्यों a' },
    '/stories/b.json': { id: 'b', why: 'English why b' },
  };
  const get = async (path) => (await worker.fetch(new Request(`https://edge.test${path}`), env(stories), ctxOf())).json();

  assert.equal((await get('/story/a?lang=hi')).why, 'हिंदी क्यों a');
  assert.equal((await get('/story/a')).why, 'English why a');
  assert.equal((await get('/story/b?lang=hi')).why, 'English why b');
  assert.equal(origin.length, 0);

  assert.deepEqual(await get('/story/zzz?lang=hi'), { from: 'origin' });
  assert.ok(origin[0].includes('/story/zzz?lang=hi'));
});
