// Japan in Seasons client (MCP over Streamable HTTP + the sibling REST API).
// One shared session for the discovery panel and the dynamic experience engine.
// Exposed as window.JapanSeasons. Classic script: load it before seasons.js and the experience modules.
(() => {
const BASE = 'https://seasons.kooexperience.com';
let sid = null, seq = 0, ready = null, tools = null, waitUntil = 0;
const cache = new Map();
const TTL = 10 * 60 * 1000;

/** @param {string} url @param {RequestInit} [opts] */
async function http(url, opts = {}) {
    if (Date.now() < waitUntil) throw new Error('Đang bị giới hạn lượt gọi, thử lại sau 1 phút.');
    const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
    if (res.status === 429) { waitUntil = Date.now() + 60000; throw new Error('Quá 60 lượt/phút, thử lại sau 1 phút.'); }
    return res;
}

// Do not send mcp-protocol-version: the server's CORS allow-list does not include it
/** @param {string} method @param {object} params @param {boolean} [notify] */
async function rpc(method, params, notify) {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
    if (sid) headers['mcp-session-id'] = sid;
    const id = notify ? undefined : ++seq;
    const res = await http(BASE + '/mcp', { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
    if (res.status === 404 && sid) throw Object.assign(new Error('Phiên hết hạn'), { expired: true });
    if (!res.ok) throw new Error('MCP HTTP ' + res.status);
    sid = res.headers.get('mcp-session-id') || sid;
    if (notify) return;
    const text = await res.text();
    const msgs = (res.headers.get('content-type') || '').includes('event-stream')
        ? text.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => JSON.parse(l.slice(5)))
        : [JSON.parse(text)];
    const msg = msgs.find(m => m.id === id);
    if (!msg || msg.error) throw new Error(msg?.error?.message || 'MCP không trả kết quả');
    return msg.result;
}

function connect() {
    return ready ||= (async () => {
        await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'thahikyo', version: '1.1' } });
        await rpc('notifications/initialized', {}, true);
        tools = new Map((await rpc('tools/list', {})).tools.map(t => [t.name, t.inputSchema]));
    })().catch(e => { ready = null; sid = null; throw e; });
}

/** Retry once with a fresh session when the server forgot ours. @template T @param {() => Promise<T>} fn @returns {Promise<T>} */
async function withSession(fn, retried = false) {
    try { await connect(); return await fn(); }
    catch (e) {
        if (e.expired && !retried) { sid = null; ready = null; return withSession(fn, true); }
        throw e;
    }
}

/** @param {string} key @param {() => Promise<any>} load */
async function cached(key, load) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.value;
    const value = await load();
    cache.set(key, { at: Date.now(), value });
    return value;
}

/** Call a tool, sending only arguments its live schema declares. @param {string} name @param {Record<string, unknown>} wanted @returns {Promise<string>} */
function callTool(name, wanted) {
    return withSession(async () => {
        const schema = tools.get(name);
        if (!schema) throw new Error('Server không còn công cụ ' + name);
        const args = Object.fromEntries(Object.entries(wanted).filter(([k, v]) => v && schema.properties?.[k]));
        const missing = (schema.required || []).filter(k => !(k in args));
        if (missing.length) throw new Error('Cần chọn thêm: ' + missing.join(', '));
        return cached(name + JSON.stringify(args), async () => {
            const r = await rpc('tools/call', { name, arguments: args });
            const text = (r.content || []).map(c => c.text || '').join('\n');
            if (r.isError) throw new Error(text || 'Công cụ báo lỗi');
            return text;
        });
    });
}

/** @param {string} uri @returns {Promise<any>} parsed JSON when the resource is JSON, else text */
function readResource(uri) {
    return withSession(() => cached('res:' + uri, async () => {
        const c = (await rpc('resources/read', { uri })).contents?.[0];
        if (!c) throw new Error('Không có dữ liệu cho ' + uri);
        return (c.mimeType || '').includes('json') ? JSON.parse(c.text) : c.text;
    }));
}

/** @param {string} path e.g. /api/sakura/forecast */
function rest(path) {
    return cached('rest:' + path, async () => {
        const res = await http(BASE + path);
        if (!res.ok) throw new Error('API HTTP ' + res.status);
        return res.json();
    });
}

const JapanSeasons = { BASE, callTool, readResource, rest };
window.JapanSeasons = JapanSeasons;
})();
