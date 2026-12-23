// Seasonal discovery: sakura forecast via REST, everything else via MCP (Streamable HTTP, JSON-RPC)
(() => {
const BASE = 'https://seasons.kooexperience.com';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let sid = null, seq = 0, ready = null, tools = null, cities = [], waitUntil = 0, run = 0;
const cache = new Map();

async function http(url, opts = {}) {
    if (Date.now() < waitUntil) throw new Error('Đang bị giới hạn lượt gọi, thử lại sau 1 phút.');
    const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
    if (res.status === 429) { waitUntil = Date.now() + 60000; throw new Error('Quá 60 lượt/phút, thử lại sau 1 phút.'); }
    return res;
}
// Do not send mcp-protocol-version: the server's CORS allow-list does not include it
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
        await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'thahikyo', version: '1.0' } });
        await rpc('notifications/initialized', {}, true);
        tools = new Map((await rpc('tools/list', {})).tools.map(t => [t.name, t.inputSchema]));
    })().catch(e => { ready = null; sid = null; throw e; });
}
async function callTool(name, wanted, retried) {
    try {
        await connect();
        const schema = tools.get(name);
        if (!schema) throw new Error('Server không còn công cụ ' + name);
        // Send only arguments the live schema declares; check required ones
        const args = Object.fromEntries(Object.entries(wanted).filter(([k, v]) => v && schema.properties?.[k]));
        const missing = (schema.required || []).filter(k => !(k in args));
        if (missing.length) throw new Error('Cần chọn thêm: ' + missing.join(', '));
        const key = name + JSON.stringify(args), hit = cache.get(key);
        if (hit && Date.now() - hit.at < 600000) return hit.text;
        const r = await rpc('tools/call', { name, arguments: args });
        const text = (r.content || []).map(c => c.text || '').join('\n');
        if (r.isError) throw new Error(text || 'Công cụ báo lỗi');
        cache.set(key, { at: Date.now(), text });
        return text;
    } catch (e) {
        if (e.expired && !retried) { sid = null; ready = null; return callTool(name, wanted, true); }
        throw e;
    }
}
let forecast = null;
async function loadForecast() {
    if (forecast) return forecast;
    const res = await http(BASE + '/api/sakura/forecast');
    if (!res.ok) throw new Error('API HTTP ' + res.status);
    return forecast = await res.json();
}
function md(t) {
    return esc(t).split('\n').map(l => {
        l = l.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/https?:\/\/[^\s<)]+/g, u => `<a class="underline break-all" href="${u}" target="_blank" rel="noopener noreferrer">${u.includes('google.com/maps') ? 'Bản đồ' : u}</a>`);
        const h = l.match(/^#+\s+(.*)/);
        return h ? `<p class="font-bold pt-2">${h[1]}</p>` : l ? `<p>${l}</p>` : '';
    }).join('');
}
function sakuraList(f) {
    const d = v => v ? v.slice(0, 10) : null;
    const rows = cities.filter(c => {
        if (f.prefecture && c.prefName !== f.prefecture) return false;
        if (f.city && c.cityName !== f.city) return false;
        const a = d(c.bloom?.forecast), b = d(c.fullBloom?.forecast) || a;
        return !f.start_date || (a && a <= f.end_date && b >= f.start_date);
    });
    return rows.length ? rows.map(c => `<p><b>${esc(c.cityName)}</b> (${esc(c.prefName)}): nở ${esc(d(c.bloom?.forecast) || 'chưa có')}, nở rộ ${esc(d(c.fullBloom?.forecast) || 'chưa có')}</p>`).join('')
        : '<p>Không có thành phố nào khớp bộ lọc.</p>';
}
// view value = MCP tool name ("rest" = direct REST API)
const VIEWS = {
    'Hoa anh đào': { rest: 'Dự báo theo thành phố', sakura_spots: 'Địa điểm (chọn tỉnh)', sakura_best_dates: 'Theo ngày đi', sakura_now: 'Hiện tại', kawazu_forecast: 'Kawazu nở sớm' },
    'Lá đỏ': { koyo_spots: 'Địa điểm', koyo_forecast: 'Dự báo', koyo_best_dates: 'Theo ngày đi', koyo_now: 'Hiện tại' },
    'Hoa khác': { flowers_spots: 'Địa điểm' },
    'Lễ hội': { festivals_list: 'Danh sách' },
    'Hái quả': { fruit_farms: 'Nông trại', fruit_seasons: 'Mùa quả' },
    'Thời tiết': { weather_forecast: 'Dự báo (chọn thành phố)' },
    'Hỏi chung': { japan_seasonal_answer: 'Tổng hợp' }
};
const option = (v, label = v) => `<option value="${esc(v)}">${esc(label)}</option>`;
const fillViews = () => $('sd-view').innerHTML = Object.entries(VIEWS[$('sd-cat').value]).map(([v, l]) => option(v, l)).join('');
const fillCities = () => $('sd-city').innerHTML = option('', 'Mọi thành phố') + cities.filter(c => !$('sd-pref').value || c.prefName === $('sd-pref').value).map(c => option(c.cityName)).join('');

async function search() {
    const mine = ++run, out = $('sd-out'), view = $('sd-view').value;
    const f = { prefecture: $('sd-pref').value, city: $('sd-city').value, start_date: $('sd-start').value, end_date: $('sd-end').value };
    f.start_date ||= f.end_date; f.end_date ||= f.start_date;
    if (f.start_date > f.end_date) { out.textContent = 'Ngày bắt đầu phải trước ngày kết thúc.'; return; }
    out.textContent = 'Đang tải...'; $('sd-go').disabled = true;
    try {
        let html;
        await initCities().catch(e => { if (view === 'rest') throw e; });
        if (view === 'rest') { html = sakuraList(f); }
        else {
            const city = f.city || (view === 'weather_forecast' ? cities.find(c => c.prefName === f.prefecture)?.cityName : '');
            const month = f.start_date ? Number(f.start_date.slice(5, 7)) : 0;
            // "region" means prefecture for fruit_farms, but a wider area for the koyo tools
            html = md(await callTool(view, { ...f, city, month, location: city || f.prefecture,
                region: view === 'fruit_farms' ? f.prefecture : '' }) || 'Không có dữ liệu.');
        }
        if (mine === run) out.innerHTML = html;
    } catch (e) {
        if (mine === run) out.textContent = 'Không tải được: ' + e.message;
    } finally { $('sd-go').disabled = false; }
}
async function initCities() {
    if (cities.length) return;
    cities = (await loadForecast()).regions.flatMap(r => r.cities);
    $('sd-pref').innerHTML = option('', 'Mọi tỉnh') + [...new Set(cities.map(c => c.prefName))].sort().map(p => option(p)).join('');
    fillCities();
}
$('sd-cat').innerHTML = Object.keys(VIEWS).map(k => option(k)).join('');
fillViews(); fillCities();
$('sd-cat').onchange = fillViews;
$('sd-pref').onchange = fillCities;
$('sd-go').onclick = search;
initCities().catch(e => $('sd-out').textContent ||= 'Chưa tải được danh sách tỉnh: ' + e.message);
})();
