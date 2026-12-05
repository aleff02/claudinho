// Testa a ponte do Worker sem rede: node cloudflare/worker.test.mjs   (segredos fictícios)
import assert from 'node:assert';
const W = (await import('./worker.js')).default;
const env = { GH_TOKEN: 'github_pat_FICTICIO', SENHA_APP: 'movida' };
const chamadas = []; globalThis.fetch = async (u, i) => { chamadas.push({ u, i }); return new Response(JSON.stringify({ ok: true }), { status: 201, headers: { 'content-type': 'application/json' } }); };
const req = (m, p, { senha = 'movida', body, origem = 'https://aleff02.github.io', accept } = {}) => new Request('https://w.example' + p, { method: m, headers: { ...(senha ? { 'X-Senha': senha } : {}), ...(origem ? { Origin: origem } : {}), ...(accept ? { Accept: accept } : {}) }, body });
let ok = 0; const t = async (n, f) => { chamadas.length = 0; await f(); ok++; console.log('  ✓', n); };
console.log('Ponte do Worker');
await t('sem senha ou senha errada → 401 e nada vai ao GitHub', async () => { for (const s of [null, 'errada', 'MOVIDA ']) { const r = await W.fetch(req('PUT', '/gh/contents/laudos/2026-12/A.json', { senha: s, body: '{"content":"QQ=="}' }), env); assert.strictEqual(r.status, 401); } assert.strictEqual(chamadas.length, 0); });
await t('PUT de laudo/foto/índice passa; token só vai no cabeçalho do GitHub; sha e branch do cliente são ignorados', async () => {
  for (const p of ['laudos/2026-12/LA-1.json', 'fotos/2026-12/ABC1D23_LA-1_1-1.webp', 'indice/ABC1D23/1796263299351_LA-1.json']) {
    const r = await W.fetch(req('PUT', '/gh/contents/' + p, { body: JSON.stringify({ message: 'x', content: 'QUJD', branch: 'outra', sha: 'abc' }) }), env); assert.strictEqual(r.status, 201); }
  const c = chamadas[0]; assert.ok(c.u.startsWith('https://api.github.com/repos/aleff02/laudos-avaria/contents/laudos/')); assert.strictEqual(c.i.headers.Authorization, 'Bearer github_pat_FICTICIO');
  const b = JSON.parse(c.i.body); assert.deepStrictEqual(Object.keys(b).sort(), ['branch', 'content', 'message']); assert.strictEqual(b.branch, 'main');
});
await t('GET só do índice (aviso de 24h); ler laudos, fotos ou a árvore é proibido', async () => {
  assert.strictEqual((await W.fetch(req('GET', '/gh/contents/indice/ABC1D23?ref=main'), env)).status, 201);
  for (const p of ['/gh/contents/laudos/2026-12/A.json', '/gh/contents/fotos/2026-12/a.webp', '/gh/git/trees/main?recursive=1', '/gh/contents/indice?ref=main;x', '/gh/']) assert.strictEqual((await W.fetch(req('GET', p), env)).status, 403, p);
});
await t('caminhos perigosos e outros métodos são barrados', async () => {
  assert.strictEqual((await W.fetch(req('PUT', '/gh/contents/laudos/../../x', { body: '{"content":"QQ=="}' }), env)).status, 403); // o navegador/URL já resolve o ".."
  assert.strictEqual((await W.fetch(req('PUT', '/gh/contents/laudos//a.json', { body: '{"content":"QQ=="}' }), env)).status, 400);
  assert.strictEqual((await W.fetch(req('PUT', '/gh/contents/config/x.json', { body: '{"content":"QQ=="}' }), env)).status, 403);
  assert.strictEqual((await W.fetch(req('PUT', '/gh/contents/laudos/a.json?x=1', { body: '{"content":"QQ=="}' }), env)).status, 403);
  assert.strictEqual((await W.fetch(req('DELETE', '/gh/contents/laudos/a.json'), env)).status, 405);
  assert.strictEqual(chamadas.length, 0);
});
await t('corpo inválido, conteúdo que não é base64 e arquivo enorme', async () => {
  assert.strictEqual((await W.fetch(req('PUT', '/gh/contents/laudos/a.json', { body: 'nao-json' }), env)).status, 400);
  assert.strictEqual((await W.fetch(req('PUT', '/gh/contents/laudos/a.json', { body: '{"content":"<script>"}' }), env)).status, 400);
  assert.strictEqual((await W.fetch(req('PUT', '/gh/contents/fotos/a.webp', { body: JSON.stringify({ content: 'A'.repeat(6_100_000) }) }), env)).status, 413);
});
await t('CORS: só o site dos frotas e o próprio Worker; pré-voo responde 204', async () => {
  const ok1 = await W.fetch(req('OPTIONS', '/gh/contents/laudos/a.json', { senha: null }), env); assert.strictEqual(ok1.status, 204); assert.strictEqual(ok1.headers.get('Access-Control-Allow-Origin'), 'https://aleff02.github.io');
  const ruim = await W.fetch(req('PUT', '/gh/contents/laudos/a.json', { origem: 'https://site-malvado.com', body: '{"content":"QQ=="}' }), env); assert.strictEqual(ruim.headers.get('Access-Control-Allow-Origin'), null);
});
await t('sem segredos configurados a ponte não funciona (500) e /saude não vaza nada', async () => {
  assert.strictEqual((await W.fetch(req('PUT', '/gh/contents/laudos/a.json', { body: '{"content":"QQ=="}' }), {})).status, 500);
  const s = await (await W.fetch(req('GET', '/saude'), env)).json(); assert.deepStrictEqual(Object.keys(s).sort(), ['github', 'senha', 'token', 'worker']); assert.ok(!JSON.stringify(s).includes('FICTICIO'));
});
console.log(`${ok} testes ok`);
