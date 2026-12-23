// "Khám phá theo mùa khắp Nhật Bản": topic tabs → views → only the filters a view uses → result cards.
// Sakura city list comes from the REST forecast (rendered locally); every other view calls a Japan in Seasons MCP tool
// through window.JapanSeasons (experience/mcp-client.js) and turns its markdown into cards.
(() => {
const { callTool, rest } = window.JapanSeasons;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 86400000;
const tokyoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date());
const dayNum = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY;
const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const dmw = iso => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)} (${WD[new Date(dayNum(iso) * DAY).getUTCDay()]})`;

/**
 * Topics → views. filters: which inputs the view uses; need: inputs it cannot run without.
 * args(f): exact tool arguments (the MCP client drops empty ones and anything the live schema does not declare).
 */
const TOPICS = [
    { id: 'sakura', icon: '🌸', label: 'Hoa anh đào', views: [
        { id: 'sakura-cities', label: 'Theo thành phố', filters: ['pref', 'city', 'dates'], local: true },
        { id: 'sakura_now', label: 'Tình hình hiện tại', filters: ['pref', 'city', 'dates'], args: f => ({ city: f.city || f.pref, start_date: f.start, end_date: f.end }) },
        { id: 'sakura_best_dates', label: 'Hợp ngày đi', filters: ['dates'], need: ['dates'], args: f => ({ start_date: f.start, end_date: f.end }) },
        { id: 'sakura_spots', label: 'Điểm ngắm theo tỉnh', filters: ['pref'], need: ['pref'], args: f => ({ prefecture: f.pref }) },
        { id: 'kawazu_forecast', label: 'Kawazu nở sớm', filters: [], args: () => ({ include_spots: true }) },
    ] },
    { id: 'koyo', icon: '🍁', label: 'Lá đỏ', views: [
        { id: 'koyo-cities', label: 'Theo thành phố', filters: ['pref', 'tree', 'dates'], local: true },
        { id: 'koyo_now', label: 'Đang đẹp', filters: ['pref', 'dates'], args: f => ({ region: f.pref, start_date: f.start, end_date: f.end }) },
        { id: 'koyo_best_dates', label: 'Hợp ngày đi', filters: ['dates'], need: ['dates'], args: f => ({ start_date: f.start, end_date: f.end }) },
        { id: 'koyo_spots', label: 'Điểm ngắm theo tỉnh', filters: ['pref'], args: f => ({ prefecture: f.pref }) },
    ] },
    { id: 'flowers', icon: '🌼', label: 'Hoa theo mùa', views: [
        { id: 'flowers_spots', label: 'Điểm ngắm hoa', filters: ['flower', 'pref', 'dates'], args: f => ({ type: f.flower || 'all', prefecture: f.pref, month: f.month }) },
    ] },
    { id: 'festivals', icon: '🏮', label: 'Lễ hội', views: [
        { id: 'festivals_list', label: 'Lễ hội & pháo hoa', filters: ['festType', 'pref', 'dates'], args: f => ({ type: f.festType || 'all', prefecture: f.pref, start_date: f.start, end_date: f.end }) },
    ] },
    { id: 'fruit', icon: '🍓', label: 'Hái quả', views: [
        { id: 'fruit_seasons', label: 'Quả đang mùa', filters: ['dates'], args: f => ({ month: f.month }) },
        { id: 'fruit_farms', label: 'Nông trại', filters: ['pref', 'dates'], args: f => ({ region: f.pref, start_date: f.start, end_date: f.end, limit: 40 }) },
    ] },
    { id: 'weather', icon: '⛅', label: 'Thời tiết', views: [
        { id: 'weather_forecast', label: 'Dự báo 3 ngày', filters: ['pref', 'city'], need: ['city'], args: f => ({ city: f.city }) },
    ] },
    { id: 'trip', icon: '🧳', label: 'Theo chuyến đi', views: [
        { id: 'plan_by_date', label: 'Mọi thứ trong chuyến', filters: ['dates', 'pref'], need: ['dates'], args: f => ({ start_date: f.start, end_date: f.end, region: f.pref }) },
    ] },
];
const NEED_TEXT = { dates: 'Chọn ngày đi (tối đa khoảng 2 tháng) để xem kết quả.', pref: 'Chọn một tỉnh để xem các điểm ngắm.', city: 'Chọn tỉnh hoặc thành phố để xem dự báo.' };

/** API text → current language (Vietnamese by default); see seasons-vi.js */
const T = v => window.THK_VI ? window.THK_VI.vi(v) : String(v ?? '');
const DM = v => window.THK_VI ? window.THK_VI.dm(v) : String(v ?? '');
const DEFAULT_PREF = 'Kyoto';
const ui = { topic: TOPICS[0], view: TOPICS[0].views[0], run: 0, timer: 0, sort: 'region' };
/** @type {any[]} */ let cities = [];
/** @type {any} */ let sakuraData = null;

// ─── filters ───────────────────────────────────────────────────────────────
function filters() {
    let start = $('sd-start').value, end = $('sd-end').value;
    start ||= end; end ||= start;
    const city = $('sd-city').value || (ui.view.id === 'weather_forecast' ? cities.find(c => c.prefName === $('sd-pref').value)?.cityName || '' : '');
    return { pref: $('sd-pref').value, city, start, end, month: start ? +start.slice(5, 7) : 0, tree: $('sd-tree').value, flower: $('sd-flower').value, festType: $('sd-fest').value };
}
function showFilters() {
    const used = new Set(ui.view.filters);
    document.querySelectorAll('#discover-section [data-filter]').forEach(el => { el.hidden = !used.has(el.dataset.filter); });
    $('sd-filters').hidden = !used.size;
    // views that cannot run without dates start with the coming week instead of an error
    if (ui.view.need?.includes('dates') && !$('sd-start').value) { const t = tokyoToday(); $('sd-start').value = t; $('sd-end').value = isoOf(dayNum(t) + 6); }
    window.THK?.refreshDateRange?.();
}
const option = (v, label = v) => `<option value="${esc(v)}">${esc(label)}</option>`;
const fillCities = () => { const keep = $('sd-city').value; $('sd-city').innerHTML = option('', 'Mọi thành phố') + cities.filter(c => !$('sd-pref').value || c.prefName === $('sd-pref').value).map(c => option(c.cityName)).join(''); if ([...$('sd-city').options].some(o => o.value === keep)) $('sd-city').value = keep; };

function renderTabs() {
    $('sd-topics').innerHTML = TOPICS.map(t => `<button type="button" role="tab" class="sd-topic" data-topic="${t.id}" aria-selected="${t === ui.topic}"><span aria-hidden="true">${t.icon}</span>${esc(t.label)}</button>`).join('');
    $('sd-views').innerHTML = ui.topic.views.length > 1 ? ui.topic.views.map(v => `<button type="button" class="sd-view" data-view="${v.id}" aria-pressed="${v === ui.view}">${esc(v.label)}</button>`).join('') : '';
    $('sd-views').hidden = ui.topic.views.length < 2;
}

// ─── run ───────────────────────────────────────────────────────────────────
function schedule(delay = 350) { clearTimeout(ui.timer); ui.timer = setTimeout(search, delay); }
async function search() {
    const mine = ++ui.run, out = $('sd-out'), v = ui.view, f = filters();
    if (f.start && f.end && f.start > f.end) { out.innerHTML = notice('Ngày bắt đầu phải trước ngày kết thúc.'); return; }
    const missing = (v.need || []).find(k => (k === 'dates' ? !f.start : !f[k]));
    if (missing) { out.innerHTML = notice(NEED_TEXT[missing]); return; }
    out.setAttribute('aria-busy', 'true');
    out.innerHTML = skeleton();
    try {
        await initCities().catch(e => { if (v.local) throw e; });
        const html = v.id === 'sakura-cities' ? sakuraCities(f) : v.id === 'koyo-cities' ? koyoCities(await rest('/api/koyo/forecast'), f) : mdCards(await callTool(v.id, v.args(f)) || '');
        if (mine === ui.run) out.innerHTML = html || notice('Không có dữ liệu cho lựa chọn này.');
    } catch (e) {
        if (mine === ui.run) out.innerHTML = notice('Không tải được: ' + esc(e.message), true);
    } finally { if (mine === ui.run) out.removeAttribute('aria-busy'); }
}
const notice = (text, retry = false) => `<div class="sd-notice"><p>${text}</p>${retry ? '<button type="button" class="sd-chip" data-act="retry">Thử lại</button>' : ''}</div>`;
const skeleton = () => `<div class="sd-grid" aria-label="Đang tải">${'<div class="sd-card sd-skel"><i></i><i></i><i></i></div>'.repeat(4)}</div>`;

async function initCities() {
    if (cities.length) return;
    sakuraData = await rest('/api/sakura/forecast');
    cities = sakuraData.regions.flatMap(r => r.cities.map(c => ({ ...c, regionEn: r.nameEn || r.name })));
    const keep = $('sd-pref').value;
    $('sd-pref').innerHTML = option('', 'Mọi tỉnh') + [...new Set(cities.map(c => c.prefName))].sort().map(p => option(p)).join('');
    $('sd-pref').value = keep || DEFAULT_PREF; fillCities();
}

// ─── sakura city list (REST) ───────────────────────────────────────────────
const isoDay = v => v ? String(v).slice(0, 10) : null;
const dmShort = iso => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`;
/** A date label on a timeline track; anchored so it never spills past either end of the track. */
const tick = (p, text, cls, align = 'center') => {
    const a = p > 82 ? 'end' : p < 18 && align === 'center' ? 'start' : align;
    return `<span class="sd-tick ${cls} is-${a}" style="left:${p.toFixed(2)}%">${esc(text)}</span>`;
};
function sakuraCities(f) {
    const today = tokyoToday(), t = dayNum(today);
    const rows = cities.map(c => {
        const bloom = isoDay(c.bloom?.observation || c.bloom?.forecast), full = isoDay(c.fullBloom?.observation || c.fullBloom?.forecast) || bloom;
        return { c, bloom, full, end: full ? isoOf(dayNum(full) + 7) : null, observed: !!c.bloom?.observation };
    }).filter(r => r.bloom && (!f.pref || r.c.prefName === f.pref) && (!f.city || r.c.cityName === f.city) && (!f.start || (r.bloom <= f.end && r.end >= f.start)));
    if (!rows.length) return `<div class="sd-notice"><p>Không có thành phố nào nở hoa trong khoảng ngày / nơi đã chọn. Mùa anh đào ở Nhật thường từ cuối tháng 3 đến đầu tháng 5.</p><button type="button" class="sd-chip" data-act="clear">Xóa bộ lọc</button></div>`;

    const status = r => {
        const b = dayNum(r.bloom), fb = dayNum(r.full);
        if (t > fb + 7) return ['past', 'Đã qua'];
        if (t >= fb) return ['full', 'Nở rộ'];
        if (t >= b) return ['open', 'Đang nở'];
        if (t >= b - 14) return ['soon', 'Sắp nở'];
        return ['wait', 'Chưa nở'];
    };
    const vsNormal = r => {
        const n = r.c.bloom?.normal?.match(/^(\d+)\/(\d+)$/); if (!n) return '';
        const d = dayNum(r.bloom) - dayNum(`${r.bloom.slice(0, 4)}-${n[1].padStart(2, '0')}-${n[2].padStart(2, '0')}`);
        return d === 0 ? 'đúng như mọi năm' : d < 0 ? `sớm ${-d} ngày so với TB` : `muộn ${d} ngày so với TB`;
    };
    // shared time axis for the bars
    const lo = Math.min(...rows.map(r => dayNum(r.bloom))) - 3, hi = Math.max(...rows.map(r => dayNum(r.end))) + 3, span = hi - lo;
    const pctN = n => (n - lo) / span * 100, pct = n => pctN(n).toFixed(2) + '%';
    const months = []; for (let n = lo; n <= hi; n++) { const iso = isoOf(n); if (iso.endsWith('-01')) months.push(`<span style="left:${pct(n)}">Th${+iso.slice(5, 7)}</span>`); }
    const todayMark = t >= lo && t <= hi ? `<b class="sd-today" style="left:${pct(t)}" title="Hôm nay"></b>` : '';

    const row = r => {
        const [cls, label] = status(r), until = dayNum(r.bloom) - t, isKyoto = r.c.cityName === 'Kyoto';
        return `<li class="sd-row${isKyoto ? ' is-home' : ''}" data-text="${esc((r.c.cityName + ' ' + r.c.prefName).toLowerCase())}">
            <div class="sd-row-name"><b>${esc(r.c.cityName)}</b><span>${esc(r.c.prefName)}${isKyoto ? ' · trang này' : ''}</span></div>
            <span class="sd-badge s-${cls}">${label}</span>
            <div class="sd-row-dates"><span><small>Bắt đầu nở</small>${dmw(r.bloom)}</span><span><small>Nở rộ</small>${dmw(r.full)}</span></div>
            <div class="sd-trackwrap">
                ${tick(pctN(dayNum(r.full) + 3.5), `🌸 Nở rộ ${dmShort(r.full)}–${dmShort(r.end)}`, 'is-top is-full')}
                <div class="sd-track"><i class="sd-seg-open" title="Bắt đầu nở ${dmShort(r.bloom)} → nở rộ ${dmShort(r.full)}" style="left:${pct(dayNum(r.bloom))};width:calc(${pct(dayNum(r.full))} - ${pct(dayNum(r.bloom))})"></i><i class="sd-seg-full" title="Nở rộ, đẹp nhất: ${dmShort(r.full)} – ${dmShort(r.end)}" style="left:${pct(dayNum(r.full))};width:calc(${pct(dayNum(r.end))} - ${pct(dayNum(r.full))})"></i>${todayMark}</div>
                ${tick(pctN(dayNum(r.bloom)), `Bắt đầu nở ${dmShort(r.bloom)}`, 'is-bottom', 'start')}
            </div>
            <div class="sd-row-meta">${until > 0 ? `còn ${until} ngày` : cls === 'past' ? 'đã kết thúc' : 'đang diễn ra'}<small>${r.observed ? 'đã quan sát' : 'dự báo'}</small>${vsNormal(r) ? `<small>${vsNormal(r)}</small>` : ''}</div>
        </li>`;
    };
    const kyoto = rows.find(r => r.c.cityName === 'Kyoto');
    let body;
    if (ui.sort === 'date') body = `<ul class="sd-rows">${[...rows].sort((a, b) => a.bloom.localeCompare(b.bloom)).map(row).join('')}</ul>`;
    else {
        const groups = new Map(); for (const r of rows) { if (!groups.has(r.c.regionEn)) groups.set(r.c.regionEn, []); groups.get(r.c.regionEn).push(r); }
        body = [...groups].map(([g, list]) => `<p class="sd-group">${esc(g)} <span>${list.length}</span></p><ul class="sd-rows">${list.sort((a, b) => a.bloom.localeCompare(b.bloom)).map(row).join('')}</ul>`).join('');
    }
    return `
        <div class="sd-results-head">
            <p><b>${rows.length}</b> thành phố quan trắc · dự báo của Japan Meteorological Corporation</p>
            <div class="sd-seg" role="group" aria-label="Sắp xếp">
                <button type="button" data-sort="region" aria-pressed="${ui.sort === 'region'}">Theo vùng</button>
                <button type="button" data-sort="date" aria-pressed="${ui.sort === 'date'}">Theo ngày nở</button>
            </div>
        </div>
        ${kyoto ? `<p class="sd-highlight">🌸 <b>Kyoto</b>: bắt đầu nở ${dmw(kyoto.bloom)}, nở rộ ${dmw(kyoto.full)}${dayNum(kyoto.bloom) > t ? ` · còn ${dayNum(kyoto.bloom) - t} ngày` : ''}</p>` : ''}
        <div class="sd-row sd-axis-row" aria-hidden="true"><span></span><span></span><span></span><div class="sd-axis">${months.join('')}</div><span></span></div>
        ${body}
        <p class="sd-legend"><i class="sd-seg-open"></i> bắt đầu nở → nở rộ <i class="sd-seg-full"></i> nở rộ (đẹp nhất ~1 tuần) <b class="sd-today"></b> hôm nay</p>`;
}

// ─── koyo city list (REST) ─────────────────────────────────────────────────
/** JMC gives the date best colour begins; it usually lasts about 10 days. */
const KOYO_SPAN = 10;
function koyoCities(data, f) {
    const today = tokyoToday(), t = dayNum(today);
    const trees = f.tree ? [f.tree] : ['maple', 'ginkgo'];
    const rows = (data?.regions || []).flatMap(r => (r.cities || []).map(c => ({ c, region: r.name })))
        .map(({ c, region }) => {
            const w = Object.fromEntries(trees.filter(k => c[k]?.forecast).map(k => { const a = isoDay(c[k].forecast); return [k, { start: a, end: isoOf(dayNum(a) + KOYO_SPAN), diff: c[k].normalDiffDays, species: c[k].species }]; }));
            return { c, region, w };
        })
        .filter(r => Object.keys(r.w).length && (!f.pref || r.c.prefNameEn === f.pref) && (!f.start || Object.values(r.w).some(w => w.start <= f.end && w.end >= f.start)));
    if (!rows.length) return `<div class="sd-notice"><p>Không có thành phố nào có lá đẹp trong khoảng ngày / nơi đã chọn. Mùa lá đỏ ở Nhật thường từ tháng 10 đến giữa tháng 12.</p><button type="button" class="sd-chip" data-act="clear">Xóa bộ lọc</button></div>`;

    const status = w => { const a = dayNum(w.start), b = dayNum(w.end); return t > b ? ['past', 'Đã qua'] : t >= a ? ['full', 'Đang đẹp nhất'] : t >= a - 10 ? ['soon', 'Đang chuyển màu'] : ['wait', 'Chưa tới mùa']; };
    const main = r => r.w.maple || r.w.ginkgo;
    const diffText = d => d == null ? '' : d === 0 ? 'đúng như mọi năm' : d > 0 ? `muộn ${d} ngày so với TB` : `sớm ${-d} ngày so với TB`;
    const all = rows.flatMap(r => Object.values(r.w));
    const lo = Math.min(...all.map(w => dayNum(w.start))) - 3, hi = Math.max(...all.map(w => dayNum(w.end))) + 3, span = hi - lo;
    const pctN = n => (n - lo) / span * 100, pct = n => pctN(n).toFixed(2) + '%';
    const months = []; for (let n = lo; n <= hi; n++) { const iso = isoOf(n); if (iso.endsWith('-01')) months.push(`<span style="left:${pct(n)}">Th${+iso.slice(5, 7)}</span>`); }
    const todayMark = t >= lo && t <= hi ? `<b class="sd-today" style="left:${pct(t)}" title="Hôm nay"></b>` : '';
    const NAME = { maple: '🍁 Lá phong', ginkgo: '💛 Ngân hạnh' };

    const row = r => {
        const m = main(r), [cls, label] = status(m), isKyoto = r.c.nameEn === 'Kyoto', until = dayNum(m.start) - t;
        return `<li class="sd-row${isKyoto ? ' is-home' : ''}" data-text="${esc((r.c.nameEn + ' ' + r.c.prefNameEn + ' ' + r.c.name).toLowerCase())}">
            <div class="sd-row-name"><b>${esc(r.c.nameEn)}</b><span>${esc(r.c.prefNameEn)} · ${esc(r.c.name)}</span></div>
            <span class="sd-badge s-${cls}">${label}</span>
            <div class="sd-row-dates">${Object.entries(r.w).map(([k, w]) => `<span><small>${NAME[k]}${w.species ? ` <span lang="ja">${esc(w.species)}</span>` : ''}</small>${dmw(w.start)}</span>`).join('')}</div>
            <div class="sd-trackwrap">
                ${Object.entries(r.w).map(([k, w], i) => tick(pctN(dayNum(w.start) + KOYO_SPAN / 2), `${k === 'maple' ? '🍁' : '💛'} ${dmShort(w.start)}–${dmShort(w.end)}`, `${i ? 'is-bottom' : 'is-top'} is-${k}`)).join('')}
                <div class="sd-track is-koyo">${Object.entries(r.w).map(([k, w]) => `<i class="sd-seg-${k}" title="${k === 'maple' ? 'Lá phong đẹp nhất' : 'Ngân hạnh vàng đẹp nhất'}: ${dmShort(w.start)} – ${dmShort(w.end)}" style="left:${pct(dayNum(w.start))};width:calc(${pct(dayNum(w.end))} - ${pct(dayNum(w.start))})"></i>`).join('')}${todayMark}</div>
            </div>
            <div class="sd-row-meta">${until > 0 ? `còn ${until} ngày` : cls === 'past' ? 'đã kết thúc' : 'đang diễn ra'}<small>dự báo</small>${diffText(m.diff) ? `<small>${diffText(m.diff)}</small>` : ''}</div>
        </li>`;
    };
    const kyoto = rows.find(r => r.c.nameEn === 'Kyoto');
    const sorted = list => list.sort((a, b) => main(a).start.localeCompare(main(b).start));
    let body;
    if (ui.sort === 'date') body = `<ul class="sd-rows">${sorted([...rows]).map(row).join('')}</ul>`;
    else {
        const groups = new Map(); for (const r of rows) { if (!groups.has(r.region)) groups.set(r.region, []); groups.get(r.region).push(r); }
        body = [...groups].map(([g, list]) => `<p class="sd-group">${esc(g)} <span>${list.length}</span></p><ul class="sd-rows">${sorted(list).map(row).join('')}</ul>`).join('');
    }
    const maps = [['🍁 Bản đồ dự báo lá phong', data.mapleForecastMapUrl], ['💛 Bản đồ dự báo ngân hạnh', data.ginkgoForecastMapUrl]].filter(([, u]) => u);
    return `
        <div class="sd-results-head">
            <p><b>${rows.length}</b> thành phố · dự báo JMC phát hành ${esc(DM(String(data.freshness?.issued || '').slice(0, 10)))}</p>
            <div class="sd-seg" role="group" aria-label="Sắp xếp">
                <button type="button" data-sort="region" aria-pressed="${ui.sort === 'region'}">Theo vùng</button>
                <button type="button" data-sort="date" aria-pressed="${ui.sort === 'date'}">Theo ngày đẹp</button>
            </div>
        </div>
        ${kyoto ? `<p class="sd-highlight">🍁 <b>Kyoto</b>: ${Object.entries(kyoto.w).map(([k, w]) => `${NAME[k].slice(3).toLowerCase()} đẹp từ ${dmw(w.start)}`).join(', ')} · ${status(main(kyoto))[1].toLowerCase()}</p>` : ''}
        <div class="sd-row sd-axis-row" aria-hidden="true"><span></span><span></span><span></span><div class="sd-axis">${months.join('')}</div><span></span></div>
        ${body}
        <p class="sd-legend"><i class="sd-seg-maple"></i> lá phong đẹp (~${KOYO_SPAN} ngày) <i class="sd-seg-ginkgo"></i> ngân hạnh vàng <b class="sd-today"></b> hôm nay</p>
        ${maps.length ? `<div class="sd-gallery">${maps.map(([l, u]) => figure(l, u)).join('')}</div>` : ''}`;
}
const figure = (label, u) => `<figure class="sd-figure"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><img src="${esc(u)}" alt="${esc(label)}" loading="lazy" decoding="async"></a><figcaption>${esc(label)}</figcaption></figure>`;

// ─── MCP markdown → cards ──────────────────────────────────────────────────
// Lines written for AI assistants ("Use koyo_spots for…") are not for visitors.
const TOOL_REF = /\b(?:sakura|koyo|kawazu|flowers|festivals|fruit|weather|plan|japan)_[a-z_]+\b/;
const KEY_VI = { 'When': 'Thời gian', 'Location': 'Địa điểm', 'Attendance': 'Lượng khách', 'Note': 'Ghi chú', 'Address': 'Địa chỉ', 'Season': 'Mùa', 'Peak months': 'Đẹp nhất', 'Best regions': 'Vùng nổi bật', 'Prefecture': 'Tỉnh', 'Peak': 'Cao điểm', 'Forecast': 'Dự báo', 'Best': 'Thời điểm đẹp', 'Official site': 'Trang chính thức', 'Link': 'Liên kết', 'Fruits': 'Loại quả', 'Booking': 'Đặt chỗ', 'Access': 'Đường đi', 'Hours': 'Giờ mở cửa', 'Price': 'Giá', 'Status': 'Trạng thái', 'Bloom': 'Bắt đầu nở', 'Full bloom': 'Nở rộ', 'GPS': 'Tọa độ' };
const URL_RE = /https?:\/\/[^\s<)|]+/g;
const IMG_RE = /\.(png|jpe?g|webp|gif)(\?|$)/i;
const CJK = /[\u3040-\u30ff\u4e00-\u9fff]/g;
const isMostlyJa = txt => (txt.match(CJK) || []).length > txt.replace(/\s/g, '').length * 0.4;
const HEADING_VI = [[/^typical timing/i, 'Thời điểm thường thấy'], [/^best colou?r now/i, 'Đang đẹp hoặc sắp đẹp'], [/^still ahead/i, 'Sắp tới'], [/^already (past|over)|^finished/i, 'Đã qua'], [/^in season/i, 'Đang vào mùa'], [/^coming next|^starting next/i, 'Sắp vào mùa'], [/^tips/i, 'Mẹo'], [/^season overview/i, 'Tổng quan theo mùa'], [/^viewing spots/i, 'Điểm ngắm'], [/^maps?$/i, 'Bản đồ dự báo'], [/commentary/i, 'Nhận định gốc của JMC']];
const headingVi = h => HEADING_VI.find(([re]) => re.test(h))?.[1] || h;

/** **bold**, _italic_ on already-escaped text */
const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1<em>$2</em>');

function parseMd(text) {
    const doc = { title: '', meta: [], images: /** @type {Array<[string, string]>} */ ([]), groups: [{ heading: '', intro: [], bullets: [], cards: [] }] };
    let g = doc.groups[0], card = null, skip = false;
    for (const raw of text.split('\n')) {
        let t = raw.trim(); if (!t) continue;
        // forecast map images ("Maps: maple <png> | ginkgo <png>", "- Maple: <png>") become a picture gallery
        t = t.replace(URL_RE, u => { if (!IMG_RE.test(u)) return u; doc.images.push([/ichou|ginkgo/i.test(u) ? '💛 Bản đồ ngân hạnh' : /kaede|maple/i.test(u) ? '🍁 Bản đồ lá phong' : 'Bản đồ', u]); return ''; })
            .replace(/^(-\s*)?(Maps?|Maple|Ginkgo):\s*(maple|ginkgo)?\s*\|?\s*(ginkgo)?\s*$/i, '').trim();
        if (!t || t === '-') continue;
        if (/^# /.test(t)) { doc.title = t.slice(2); continue; }
        if (/^## /.test(t)) { card = null; skip = /how to use/i.test(t); g = { heading: t.slice(3), intro: [], bullets: [], cards: [] }; doc.groups.push(g); continue; }
        if (skip || TOOL_REF.test(t) || t.startsWith('|')) continue;   // markdown tables repeat the cards that follow
        if (/^### /.test(t)) { card = { title: t.slice(4), rows: [] }; g.cards.push(card); continue; }
        const item = /^[-*] /.test(t) ? t.slice(2) : null;
        if (card) card.rows.push(item ?? t);
        else if (item) g.bullets.push(item);
        else if (doc.groups.length === 1 && !g.bullets.length) doc.meta.push(t.replace(/^_|_$/g, ''));
        else g.intro.push(t.replace(/^_|_$/g, ''));
    }
    doc.groups = doc.groups.filter(x => x.intro.length || x.bullets.length || x.cards.length);
    return doc;
}

/** One card row → {badge?, key?, html, links[]} with URLs pulled out as buttons and raw GPS numbers dropped. */
function cardRow(raw) {
    const links = [];
    let s = raw.replace(URL_RE, u => { links.push(u); return ''; });
    s = s.replace(/📍?\s*-?\d{1,3}\.\d+,\s*-?\d{1,3}\.\d+/g, '').replace(/\s*·\s*$/, '').replace(/^\s*·\s*/, '').trim();
    const kv = s.match(/^\*\*(.+?):\*\*\s*(.*)$/);
    if (kv) {
        const key = kv[1];
        return { key: KEY_VI[key] || T(key), html: inline(esc(T(kv[2].replace(/\s*·\s*$/, '')))), links, linkKind: key };
    }
    if (/^\*\*[^*]+\*\*(\s+_.*_)?$/.test(s)) return { badge: s.replace(/\*\*/g, '').replace(/_/g, '').trim(), links };
    const fc = s.match(/^Forecast:\s*(.+)$/);   // koyo: "Forecast: Ended — leaves have fallen"
    if (fc) return { badge: fc[1], links };
    // koyo: "Best: 10/4 → peak 10/9 → end 10/18" → three-step timeline
    const best = s.match(/^Best:\s*([\d/-]+)\s*→\s*peak\s*([\d/-]+)\s*→\s*end\s*([\d/-]+)/i);
    if (best) return { block: steps([['Bắt đầu đẹp', best[1]], ['Đẹp nhất', best[2], true], ['Kết thúc', best[3]]]), links };
    // sakura spots: "Forecast dates: bloom 3/24 → full bloom 3/30"
    const fd = s.match(/bloom\s*([\d/-]+)\s*→\s*full bloom\s*([\d/-]+)/i);
    if (fd) return { block: steps([['Bắt đầu nở', fd[1]], ['Nở rộ', fd[2], true]]), links };
    const jma = s.match(/^(Bloom|Full bloom):\s*([\d/]+)\s*\(avg\s*([\d/]+)\)/i);
    if (jma) return { key: jma[1].toLowerCase() === 'bloom' ? 'Bắt đầu nở' : 'Nở rộ', html: `${esc(DM(jma[2]))} <span class="text-inkMuted">(trung bình ${esc(DM(jma[3]))})</span>`, links };
    // "Bloom rate: **40%** | Full-bloom rate: **0%**" → two meters
    const rate = s.match(/Bloom(?: rate)?:\s*\*\*(\d+)%\*\*\s*\|\s*Full(?:-bloom rate)?:\s*\*\*(\d+)%\*\*/i);
    if (rate) return { block: `<div class="sd-meters">${meter('Nụ → nở', +rate[1])}${meter('Độ nở rộ', +rate[2])}</div>`, links };
    // JMA weather: "Rain: --% | 10% | 0% | 80%" → four 6-hour slots as a small bar chart
    const rain = s.match(/^Rain:\s*(.+)$/i);
    if (rain) {
        const v = rain[1].split('|').map(x => x.trim().match(/^(\d+)%$/)?.[1]);
        if (v.length === 4) return { block: `<div class="sd-rain" role="img" aria-label="Khả năng mưa theo khung giờ: ${v.map((x, i) => `${i * 6}–${i * 6 + 6}h ${x == null ? '–' : x + '%'}`).join(', ')}"><p>☔ Khả năng mưa</p><ol>${v.map((x, i) => `<li class="${x == null ? 'is-na' : +x >= 50 ? 'is-high' : +x >= 20 ? 'is-mid' : ''}"><b>${x == null ? '–' : x + '%'}</b><i><i style="height:${x == null ? 0 : Math.max(4, +x)}%"></i></i><small>${i * 6}–${i * 6 + 6}h</small></li>`).join('')}</ol></div>`, links };
    }
    const temp = s.match(/^Temp:\s*(-?\d+)°C\s*\/\s*(-?\d+)°C$/i);
    if (temp) return { block: `<p class="sd-temp">🌡️ <span class="is-lo">${esc(temp[1])}°</span> / <span class="is-hi">${esc(temp[2])}°C</span></p>`, links };
    // koyo: "Maple (momiji) | ★★★" → tag + stars
    const tag = s.match(/^([^|★]+?)\s*\|\s*(★+)\s*$/);
    if (tag) return { block: `<p class="sd-tags"><span class="sd-tag">${esc(LEAF_VI[tag[1].trim()] || tag[1].trim())}</span><span class="sd-stars" title="Độ nổi tiếng ${tag[2].length}/3" aria-label="Độ nổi tiếng ${tag[2].length} trên 3">${'★'.repeat(tag[2].length)}<span>${'★'.repeat(Math.max(0, 3 - tag[2].length))}</span></span></p>`, links };
    return { html: inline(esc(T(s))), links };
}
const LEAF_VI = { 'Maple (momiji)': '🍁 Lá phong (momiji)', 'Ginkgo': '💛 Ngân hạnh (ichō)', 'Ginkgo (icho)': '💛 Ngân hạnh (ichō)', 'Mixed': '🍂 Hỗn hợp' };
/** @param {Array<[string, string, boolean?]>} list */
const steps = list => `<ol class="sd-steps">${list.map(([label, d, hi]) => `<li${hi ? ' class="is-peak"' : ''}><small>${esc(label)}</small><b>${esc(DM(d))}</b></li>`).join('')}</ol>`;
const meter = (label, v) => `<div class="sd-meter"><span>${esc(label)}<b>${v}%</b></span><i><i style="width:${Math.min(100, v)}%"></i></i></div>`;
/** Short Vietnamese status for the common English ones; anything else stays as written. */
const BADGE_VI = t => {
    const vi = [[/ended|leaves have fallen/i, 'Đã hết mùa'], [/starting to fall|falling|scatter/i, 'Đang rụng'], [/^peak|at peak|best now|best colou?r/i, 'Đang đẹp nhất'], [/bud stage/i, 'Còn nụ'], [/not yet/i, 'Chưa tới mùa'], [/full bloom|mankai/i, 'Nở rộ'], [/starting|beginning|turning/i, 'Bắt đầu đổi màu'], [/blooming|opening/i, 'Đang nở']].find(([re]) => re.test(t))?.[1];
    return vi ? vi + (/estimated/i.test(t) ? ' (ước tính)' : '') : T(t);
};
const badgeClass = t => /ended|fallen|past|over|finished/i.test(t) ? 's-past' : /peak|full|mankai|best|now/i.test(t) ? 's-full' : /bud|not yet|before/i.test(t) ? 's-wait' : /start|begin|turning|colou?ring|open/i.test(t) ? 's-open' : 's-soon';
const linkChip = (u, kind) => /google\.com\/maps/.test(u)
    ? `<a class="sd-chip" href="${esc(u)}" target="_blank" rel="noopener noreferrer">📍 Bản đồ</a>`
    : `<a class="sd-chip" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${kind === 'Official site' ? 'Trang chính thức' : esc(new URL(u).hostname.replace(/^www\./, ''))} ↗</a>`;

function mdCards(text) {
    const doc = parseMd(text);
    const total = doc.groups.reduce((n, g) => n + g.cards.length, 0);
    const card = c => {
        const rows = c.rows.map(cardRow), badges = rows.filter(r => r.badge), chips = rows.flatMap(r => r.links.map(u => linkChip(u, r.linkKind)));
        const dl = rows.filter(r => !r.badge && !r.block && r.html), blocks = rows.filter(r => r.block).map(r => r.block).join('');
        const tm = c.title.match(/^(.*?)\s*[（(]([^()（）]+)[)）]\s*$/);   // "嵐山 (あらしやま)" → name + reading
        return `<article class="sd-card" data-text="${esc((c.title + ' ' + c.rows.join(' ')).toLowerCase())}">
            <div class="sd-card-head"><h4>${inline(esc(T(tm ? tm[1] : c.title)))}</h4>${badges.map(b => `<span class="sd-badge ${badgeClass(b.badge)}">${esc(BADGE_VI(b.badge))}</span>`).join('')}</div>
            ${tm ? `<p class="sd-sub">${esc(T(tm[2]))}</p>` : ''}
            ${blocks}
            ${dl.length ? `<dl>${dl.map(r => r.key ? `<div><dt>${esc(r.key)}</dt><dd>${r.html}</dd></div>` : `<div class="sd-plain"><dd>${r.html}</dd></div>`).join('')}</dl>` : ''}
            ${chips.length ? `<p class="sd-links">${[...new Set(chips)].join('')}</p>` : ''}
        </article>`;
    };
    const PAGE = 12;
    const metaAll = doc.meta.map(m => m.replace(URL_RE, '').replace(/^Map view:\s*$/, '').trim()).filter(Boolean);
    const jaMeta = metaAll.filter(isMostlyJa), meta = metaAll.filter(m => !isMostlyJa(m));
    const bullet = b => {
        const rich = b.match(/^\*\*(.+?)\*\*\s*[—–-]\s*(.+)$/);   // "**Kyoto (Kyoto)** — maple 12/14 (10 days ago)…"
        if (rich) { const r = cardRow(rich[2]); return `<li class="sd-li"><b>${inline(esc(T(rich[1])))}</b><span>${r.html || ''}</span>${r.links.map(u => linkChip(u, r.linkKind)).join('')}</li>`; }
        const r = cardRow(b);
        return `<li class="sd-li">${r.badge ? `<b>${esc(T(r.badge))}</b>` : r.key ? `<b>${esc(r.key)}</b><span>${r.html || ''}</span>` : `<span>${r.html || ''}</span>`}${r.links.map(u => linkChip(u, r.linkKind)).join('')}</li>`;
    };
    const groups = doc.groups.map((g, gi) => {
        const ja = g.intro.length && isMostlyJa(g.intro.join(''));
        const intro = g.intro.map(p => `<p class="sd-intro"${ja ? ' lang="ja"' : ''}>${inline(esc(ja ? p.replace(URL_RE, '') : T(p.replace(URL_RE, ''))))}</p>`).join('');
        if (ja && !g.cards.length && !g.bullets.length)   // long Japanese source commentary: available, but folded away
            return `<details class="sd-details"><summary>${esc(T(g.heading) || 'Nhận định gốc')} <span>(tiếng Nhật)</span></summary>${intro}</details>`;
        return `
        <section class="sd-groupwrap">
            ${g.heading ? `<p class="sd-group">${inline(esc(T(g.heading)))}${g.cards.length ? ` <span>${g.cards.length}</span>` : ''}</p>` : ''}
            ${intro}
            ${g.bullets.length ? `<ul class="sd-lis">${g.bullets.map(bullet).join('')}</ul>` : ''}
            ${g.cards.length ? `<div class="sd-grid" data-group="${gi}">${g.cards.map((c, i) => card(c).replace('<article class="sd-card"', `<article class="sd-card"${i >= PAGE ? ' hidden data-more' : ''}`)).join('')}</div>
                ${g.cards.length > PAGE ? `<button type="button" class="sd-chip sd-more" data-act="more" data-group="${gi}">Xem thêm ${g.cards.length - PAGE}</button>` : ''}` : ''}
        </section>`; }).join('');
    return `
        <div class="sd-results-head">
            <div><p class="font-bold text-inkMain">${inline(esc(T(doc.title)))}</p>${meta.length ? `<p class="text-xs text-inkMuted">${meta.map(m => inline(esc(T(m)))).join(' · ')}</p>` : ''}</div>
            ${total > 6 ? `<label class="sd-find"><span class="sr-only">Lọc kết quả</span><input type="search" data-act="find" placeholder="Lọc trong ${total} kết quả…"></label>` : ''}
        </div>
        ${jaMeta.length ? `<details class="sd-details"><summary>Nhận định của cơ quan khí tượng <span>(tiếng Nhật)</span></summary>${jaMeta.map(p => `<p class="sd-intro" lang="ja">${esc(p)}</p>`).join('')}</details>` : ''}
        ${groups}
        ${doc.images.length ? `<div class="sd-gallery">${[...new Map(doc.images.map(([l, u]) => [u, l]))].map(([u, l]) => figure(l, u)).join('')}</div>` : ''}`;
}

// ─── events ────────────────────────────────────────────────────────────────
const section = $('discover-section');
section.addEventListener('click', e => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button'); if (!b) return;
    if (b.dataset.topic) { ui.topic = TOPICS.find(t => t.id === b.dataset.topic) || TOPICS[0]; ui.view = ui.topic.views[0]; renderTabs(); showFilters(); schedule(0); }
    else if (b.dataset.view) { ui.view = ui.topic.views.find(v => v.id === b.dataset.view) || ui.view; renderTabs(); showFilters(); schedule(0); }
    else if (b.dataset.sort) { ui.sort = b.dataset.sort === 'date' ? 'date' : 'region'; schedule(0); }
    else if (b.dataset.act === 'more') { section.querySelectorAll(`.sd-grid[data-group="${b.dataset.group}"] [data-more]`).forEach(el => { el.hidden = false; el.removeAttribute('data-more'); }); b.remove(); }
    else if (b.dataset.act === 'retry') schedule(0);
    else if (b.id === 'sd-clear' || b.dataset.act === 'clear') { ['sd-city', 'sd-tree', 'sd-flower', 'sd-fest'].forEach(id => { $(id).value = ''; }); $('sd-pref').value = DEFAULT_PREF; $('sd-start').value = $('sd-end').value = ''; fillCities(); showFilters(); schedule(0); }
});
section.addEventListener('input', e => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    if (el.dataset.act === 'find') {   // filter result cards / rows in place, no new request
        const q = el.value.trim().toLowerCase();
        section.querySelectorAll('#sd-out [data-text]').forEach(c => { c.classList.toggle('sd-filtered', !!q && !c.dataset.text.includes(q)); });
        if (q) section.querySelectorAll('#sd-out [data-more]').forEach(c => { c.hidden = false; });
    }
});
section.addEventListener('change', e => {
    const id = /** @type {HTMLElement} */ (e.target).id;
    if (id === 'sd-pref') fillCities();
    if (['sd-pref', 'sd-city', 'sd-start', 'sd-end', 'sd-tree', 'sd-fest', 'sd-flower'].includes(id)) schedule();
});

window.addEventListener('thk-lang', () => schedule(0));   // re-render API text in the new language (responses are cached)

renderTabs(); showFilters();
initCities().catch(() => {}).finally(() => schedule(0));
})();
