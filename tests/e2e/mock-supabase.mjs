// QA-only mock of the Supabase REST surface used by Workmint's PUBLIC pages.
// Reads go through real Postgres as the `anon` role (so RLS applies); RPCs are
// executed for real.  Not a general PostgREST implementation.
import http from "node:http";
import pg from "pg";

const pool = new pg.Pool({ database: process.env.DB ?? "wmtest", user: process.env.PGUSER ?? "postgres", host: "/var/run/postgresql" });

async function asAnon(sql, params = [], sub = null) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query(sub ? "set local role authenticated" : "set local role anon");
    await c.query("select set_config('request.jwt.claim.sub',$1,true)", [sub ?? ""]);
    const r = await c.query(sql, params);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

const FIXTURES = {
  articles: `select a.*,
    (select row_to_json(c) from (select id,name,slug,accent_color from categories where id=a.category_id) c) as category,
    (select row_to_json(x) from (select id,name,slug,avatar_url,designation,bio,social_links from authors where id=a.author_id) x) as author,
    (select row_to_json(s) from (select sponsor_name,sponsor_type,sponsor_url,sponsor_logo_url,disclosure_text,disclosure_position,link_rel,start_at,end_at from sponsored_content where article_id=a.id) s) as sponsored,
    (select row_to_json(s) from (select sponsor_name,sponsor_type,sponsor_url,sponsor_logo_url,disclosure_text,disclosure_position,link_rel,start_at,end_at from sponsored_content where article_id=a.id) s) as sponsorship,
    coalesce((select json_agg(json_build_object('tag', json_build_object('id',t.id,'name',t.name,'slug',t.slug), 'tag_id', t.id)) from article_tags at join tags t on t.id=at.tag_id where at.article_id=a.id),'[]') as tags,
    coalesce((select json_agg(json_build_object('tag_id', at.tag_id)) from article_tags at where at.article_id=a.id),'[]') as article_tags
    from articles a`,
  categories: `select c.*, json_build_array(json_build_object('count',(select count(*) from articles x where x.category_id=c.id))) as articles from categories c`,
  authors: `select * from authors`,
  tags: `select t.*, json_build_array(json_build_object('count',(select count(*) from article_tags x where x.tag_id=t.id and exists(select 1 from articles a where a.id=x.article_id)))) as article_tags from tags t`,
  pages: `select * from pages`,
  navigation_items: `select * from navigation_items`,
  site_settings: `select * from site_settings`,
  seo_settings: `select * from seo_settings`,
  public_comments: `select * from public_comments`,
  ad_placements: `select * from ad_placements`,
};

function parseVal(v) {
  if (v === "null") return null;
  if (v === "true") return true;
  if (v === "false") return false;
  return v;
}
const cmp = (a, b) => (a == null ? -1 : b == null ? 1 : a < b ? -1 : a > b ? 1 : 0);
const norm = (v) => (v instanceof Date ? v.toISOString() : v);

function applyFilter(rows, key, raw) {
  const m = raw.match(/^(not\.)?(eq|neq|in|gte|lte|gt|lt|is|ilike|like)\.(.*)$/s);
  if (!m) return rows;
  const [, not, op, valRaw] = m;
  const get = (r) => {
    if (key.includes(".")) {
      const [rel, col] = key.split(".");
      const arr = r[rel];
      return Array.isArray(arr) ? arr.map((x) => x[col]) : arr?.[col];
    }
    return norm(r[key]);
  };
  const test = (r) => {
    const v = get(r);
    const list = valRaw.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, ""));
    let ok;
    switch (op) {
      case "eq": ok = Array.isArray(v) ? v.includes(valRaw) : String(v) === String(parseVal(valRaw)); break;
      case "neq": ok = String(v) !== valRaw; break;
      case "in": ok = list.includes(String(v)); break;
      case "is": ok = parseVal(valRaw) === null ? v == null : v === parseVal(valRaw); break;
      case "gte": ok = cmp(String(norm(v)), valRaw) >= 0; break;
      case "lte": ok = cmp(String(norm(v)), valRaw) <= 0; break;
      case "gt": ok = cmp(String(norm(v)), valRaw) > 0; break;
      case "lt": ok = cmp(String(norm(v)), valRaw) < 0; break;
      case "ilike": case "like": ok = new RegExp("^" + valRaw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i").test(String(v ?? "")); break;
    }
    return not ? !ok : ok;
  };
  return rows.filter(test);
}

// ---------- generic (authenticated) select with embeds --------------------
let FK = null;
async function fks() {
  if (FK) return FK;
  const r = await pool.query(`select tc.table_name t, kcu.column_name c, ccu.table_name rt, ccu.column_name rc
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu on kcu.constraint_name=tc.constraint_name and kcu.table_schema=tc.table_schema
    join information_schema.constraint_column_usage ccu on ccu.constraint_name=tc.constraint_name
    where tc.constraint_type='FOREIGN KEY' and tc.table_schema='public'`);
  FK = r.rows;
  return FK;
}
function splitTop(str) {
  const out = []; let depth = 0, cur = "";
  for (const ch of str) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
function parseSelect(sel) {
  return splitTop(sel || "*").map((f) => {
    const m = f.match(/^(?:([\w]+):)?([\w]+)(?:!(\w+))?\((.*)\)$/s);
    if (m) return { embed: true, alias: m[1] || m[2], table: m[2], inner: m[3] === "inner", sel: m[4] };
    return { embed: false, col: f.includes(":") ? f.split(":")[1] : f, alias: f.includes(":") ? f.split(":")[0] : f };
  });
}
async function resolve(parentTable, rows, fields, sub) {
  const keys = await fks();
  for (const f of fields.filter((x) => x.embed)) {
    const m2o = keys.find((k) => k.t === parentTable && k.rt === f.table);
    const o2m = keys.find((k) => k.t === f.table && k.rt === parentTable);
    for (const r of rows) {
      if (m2o && !(f.sel.trim() === "count")) {
        const v = r[m2o.c];
        const got = v == null ? [] : (await asAnon(`select * from public.${f.table} where ${m2o.rc} = $1`, [v], sub)).rows;
        await resolve(f.table, got, parseSelect(f.sel), sub);
        r[f.alias] = got[0] ? pick(got[0], parseSelect(f.sel)) : null;
      } else if (o2m) {
        const got = (await asAnon(`select * from public.${f.table} where ${o2m.c} = $1`, [r[o2m.rc]], sub)).rows;
        if (f.sel.trim() === "count") r[f.alias] = [{ count: got.length }];
        else { await resolve(f.table, got, parseSelect(f.sel), sub); r[f.alias] = got.map((g) => pick(g, parseSelect(f.sel))); }
      } else r[f.alias] = null;
    }
  }
}
function pick(row, fields) {
  if (fields.some((f) => !f.embed && f.col === "*")) return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, norm(v)]));
  const o = {};
  for (const f of fields) o[f.alias] = f.embed ? row[f.alias] : norm(row[f.col]);
  return o;
}
function subOf(req) {
  const h = req.headers.authorization || "";
  const tok = h.replace(/^Bearer /, "");
  try {
    const p = JSON.parse(Buffer.from(tok.split(".")[1], "base64url").toString());
    return p.role === "authenticated" ? p.sub : null;
  } catch { return null; }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(body === undefined ? "" : JSON.stringify(body));
  };
  try {
    const sub = subOf(req);
    if (url.pathname === "/auth/v1/user") {
      if (!sub) return send(401, { message: "no session (mock)" });
      const u = (await pool.query("select id, email from auth.users where id=$1", [sub])).rows[0];
      return send(200, { id: u.id, email: u.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });
    }
    if (url.pathname.startsWith("/auth/v1")) return send(401, { message: "no session (mock)" });
    if (url.pathname.startsWith("/storage/v1")) return send(200, []);
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const fn = url.pathname.split("/").pop();
      let body = "";
      for await (const chunk of req) body += chunk;
      const args = body ? JSON.parse(body) : {};
      const keys = Object.keys(args);
      const sql = `select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
      const vals = keys.map((k) => (Array.isArray(args[k]) ? args[k] : args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
      const r = await asAnon(sql, vals, sub);
      const scalar = r.fields.length === 1 && r.fields[0].name === fn;
      const isSet = (await pool.query("select proretset from pg_proc where proname=$1 limit 1", [fn])).rows[0]?.proretset;
      if (scalar && isSet) return send(200, r.rows.map((x) => x[fn]));
      return send(200, scalar ? r.rows[0]?.[fn] ?? null : r.rows.map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, norm(v)]))));
    }
    const table = url.pathname.replace("/rest/v1/", "");
    let rows;
    if (sub || !FIXTURES[table]) {
      if (req.method !== "GET" && req.method !== "HEAD") return send(200, []);
      const base = (await asAnon(`select * from public.${table}`, [], sub)).rows;
      const fields = parseSelect(url.searchParams.get("select"));
      await resolve(table, base, fields, sub);
      rows = base.map((r) => ({ ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, norm(v)])) }));
      rows.forEach((r, i) => fields.filter((f) => f.embed).forEach((f) => (r[f.alias] = base[i][f.alias])));
    } else {
      rows = (await asAnon(FIXTURES[table])).rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, norm(v)])));
    }
    for (const [k, v] of url.searchParams) {
      if (["select", "order", "limit", "offset"].includes(k)) continue;
      if (k === "or") continue;
      rows = applyFilter(rows, k, v);
    }
    const order = url.searchParams.get("order");
    if (order) {
      const parts = order.split(",").map((p) => p.split("."));
      rows.sort((a, b) => {
        for (const [col, dir] of parts) {
          const c = cmp(a[col], b[col]);
          if (c) return dir === "desc" ? -c : c;
        }
        return 0;
      });
    }
    const total = rows.length;
    let offset = Number(url.searchParams.get("offset") ?? 0);
    let limit = url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : undefined;
    const range = req.headers["range"];
    if (range) {
      const [a, b] = range.split("-").map(Number);
      offset = a;
      limit = b - a + 1;
    }
    rows = rows.slice(offset, limit !== undefined ? offset + limit : undefined);
    const headers = { "content-range": `${offset}-${offset + rows.length - 1}/${total}` };
    if (req.method === "HEAD") return send(200, undefined, headers);
    if ((req.headers.accept ?? "").includes("vnd.pgrst.object")) {
      if (rows.length !== 1) return send(406, { code: "PGRST116", message: "not one row", details: "", hint: "" });
      return send(200, rows[0], headers);
    }
    return send(200, rows, headers);
  } catch (e) {
    console.error(req.url, e.message);
    send(400, { message: e.message, code: e.code ?? "XX000", details: "", hint: "" });
  }
});
const PORT = Number(process.env.MOCK_PORT ?? 54321);
server.listen(PORT, () => console.log(`mock supabase on :${PORT}`));
