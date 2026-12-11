// Worker "laudos-avaria" (Cloudflare) — fonte de verdade. Faz duas coisas:
//  1) espelho do app Laudo de Avaria (arquivos de docs/laudo, fixados em REF);
//  2) ponte segura para o GitHub: os frotas mandam laudos com a SENHA do app e o Worker grava no repositório
//     privado com o token guardado como segredo (GH_TOKEN). O token nunca vai para a página nem para o celular.
// Segredos (Cloudflare › Worker › Settings › Variables and Secrets): GH_TOKEN, SENHA_APP.
const REPO = "aleff02/laudos-avaria";
const REF = "REF_DO_APP";
const BASE = "https://raw.githubusercontent.com/aleff02/claudinho/" + REF + "/docs/laudo/";
const ORIGENS = new Set(["https://aleff02.github.io", "https://laudos-avaria.rota-inspecao-a82c6b.workers.dev"]);
const TIPOS = { "sw.js": "text/javascript; charset=utf-8", "index.html": "text/html; charset=utf-8", "manifest.json": "application/manifest+json; charset=utf-8" };
const MAX_CORPO = 6_000_000;

const cors = req => {
  const o = req.headers.get("Origin"), h = { Vary: "Origin" };
  if (o && ORIGENS.has(o)) Object.assign(h, { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Headers": "Content-Type, X-Senha", "Access-Control-Allow-Methods": "GET, PUT, OPTIONS", "Access-Control-Max-Age": "86400" });
  return h;
};
const json = (obj, status, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
async function digest(s) { return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s)))); }
async function senhaOk(recebida, esperada) { // compara os hashes em tempo constante
  if (!esperada || !recebida) return false;
  const a = await digest(recebida), b = await digest(esperada); let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
const seguro = p => !p.includes("..") && !p.includes("//");
const OK_GET = /^contents\/indice(\/[A-Za-z0-9_.-]+)*$/;
const OK_PUT = /^contents\/(laudos|fotos|indice)(\/[A-Za-z0-9_.-]+)+$/;

async function ponte(req, env, url) {
  const c = cors(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: c });
  if (!env.GH_TOKEN || !env.SENHA_APP) return json({ message: "Ponte não configurada" }, 500, c);
  if (!(await senhaOk(req.headers.get("X-Senha"), env.SENHA_APP))) return json({ message: "Senha incorreta" }, 401, c);
  const caminho = url.pathname.slice(4); // depois de "/gh/"
  if (!seguro(caminho)) return json({ message: "Caminho inválido" }, 400, c);
  let init;
  if (req.method === "GET") {
    if (!OK_GET.test(caminho) || !/^(\?ref=[A-Za-z0-9_.\/-]+)?$/.test(url.search)) return json({ message: "Operação não permitida" }, 403, c);
    init = { method: "GET" };
  } else if (req.method === "PUT") {
    if (!OK_PUT.test(caminho) || url.search) return json({ message: "Operação não permitida" }, 403, c);
    const txt = await req.text();
    if (txt.length > MAX_CORPO) return json({ message: "Arquivo grande demais" }, 413, c);
    let b; try { b = JSON.parse(txt); } catch { return json({ message: "Corpo inválido" }, 400, c); }
    if (!b || typeof b.content !== "string" || !/^[A-Za-z0-9+/=\s]+$/.test(b.content)) return json({ message: "Conteúdo inválido" }, 400, c);
    // Só cria arquivo novo: sem "sha" não dá para sobrescrever um laudo que já existe (o GitHub responde 422).
    init = { method: "PUT", body: JSON.stringify({ message: String(b.message || "laudo").slice(0, 200), content: b.content, branch: "main" }) };
  } else return json({ message: "Método não permitido" }, 405, c);
  const accept = req.headers.get("Accept") === "application/vnd.github.raw+json" ? "application/vnd.github.raw+json" : "application/vnd.github+json";
  const up = await fetch("https://api.github.com/repos/" + REPO + "/" + caminho + url.search, { ...init, headers: { Authorization: "Bearer " + env.GH_TOKEN, Accept: accept, "User-Agent": "laudos-avaria-worker", "X-GitHub-Api-Version": "2022-11-28", ...(init.body ? { "Content-Type": "application/json" } : {}) } });
  return new Response(up.body, { status: up.status, headers: { "content-type": up.headers.get("content-type") || "application/json", "cache-control": "no-store", ...c } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/gh/")) return ponte(req, env, url);
    if (url.pathname === "/saude") { // sem senha: só diz se a ponte está de pé
      let gh = "sem token";
      if (env.GH_TOKEN) { try { gh = (await fetch("https://api.github.com/repos/" + REPO, { headers: { Authorization: "Bearer " + env.GH_TOKEN, "User-Agent": "laudos-avaria-worker" } })).status; } catch { gh = "erro"; } }
      return json({ worker: "ok", senha: !!env.SENHA_APP, token: !!env.GH_TOKEN, github: gh }, 200);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Método não permitido", { status: 405 });
    const arq = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (!TIPOS[arq]) return new Response("Não encontrado", { status: 404 });
    const r = await fetch(BASE + arq, { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!r.ok) return new Response("Indisponível no momento", { status: 502 });
    return new Response(r.body, { headers: { "content-type": TIPOS[arq], "cache-control": "public, max-age=300", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" } });
  },
};
