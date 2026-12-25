// "Toàn cảnh" map view for the Bản đồ tab: every Kyoto item from Japan in Seasons that has coordinates
// (festivals, sakura spots, koyo spots, seasonal flowers, fruit farms) as markers, with the date of each one.
// The full view is the default; Leaflet and the data load only when the Bản đồ tab is first shown.
// Classic script; needs window.JapanSeasons (mcp-client.js). Optional: window.THK_VI for Vietnamese text.
(() => {
'use strict';
const root = document.getElementById('map-full');
const zones = document.getElementById('map-zones');
const switcher = document.getElementById('map-views');
if (!root || !zones || !switcher) return;

const PREF = 'Kyoto';
const DAY = 86400000;
const T = v => (window.THK_VI ? window.THK_VI.vi(v) : String(v ?? ''));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date());
const dayNum = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY;
const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const dmy = s => `${+s.slice(8, 10)}/${+s.slice(5, 7)}`;
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };

// ─── place names: Japanese → readable Vietnamese / English ─────────────────
const lang = () => (window.THK_I18N?.lang === 'en' ? 'en' : 'vi');
const FRUIT_NAME = { Strawberries: ['dâu tây', 'Strawberry'], Persimmons: ['hồng', 'Persimmon'], Mikan: ['quýt', 'Mikan'], Grapes: ['nho', 'Grape'], 'Japanese pears': ['lê Nhật', 'Japanese pear'], Peaches: ['đào', 'Peach'], Melons: ['dưa lưới', 'Melon'], Blueberries: ['việt quất', 'Blueberry'], Cherries: ['anh đào', 'Cherry'], Apples: ['táo', 'Apple'], Chestnuts: ['hạt dẻ', 'Chestnut'] };
const HAS_CJK = /[\u3040-\u30ff\u4e00-\u9fff]/;
/** { title, orig } for list and popup: a readable name in the page language, the Japanese original kept beside it. */
function placeName(it) {
    const L = lang();
    if (it.kind === 'fruit') {
        if (!HAS_CJK.test(it.name)) return { title: it.name, orig: '' };
        const fruits = [...new Set((it.ranges || []).map(r => r.label))];
        const f = fruits.length === 1 ? FRUIT_NAME[fruits[0]] : null;
        return { title: L === 'en' ? (f ? `${f[1]} picking farm` : 'Fruit picking farm') : (f ? `Vườn hái ${f[0]}` : 'Vườn hái quả'), orig: it.name };
    }
    const p = window.THK_VI?.place(it.name, it.sub);   // sakura / koyo spots: "清水寺 (きよみずでら)"
    if (p) return p;
    return { title: T(it.name), orig: it.sub || '' };
}

/** UI text in the page language (this view renders its own text, the page translator skips it). */
const tr = (vi, en) => (lang() === 'en' ? en : vi);
const KINDS = {
    festival: { vi: 'Lễ hội', en: 'Festivals', icon: '🏮', color: '#C2410C' },
    sakura: { vi: 'Hoa anh đào', en: 'Cherry blossoms', icon: '🌸', color: '#C2185B' },
    koyo: { vi: 'Lá đỏ', en: 'Autumn leaves', icon: '🍁', color: '#B45309' },
    flower: { vi: 'Hoa theo mùa', en: 'Seasonal flowers', icon: '🌼', color: '#7C3AED' },
    fruit: { vi: 'Hái quả', en: 'Fruit picking', icon: '🧺', color: '#15803D' },
};
// ---- Icons only: reads existing fields, never changes them ----
// Small drawings for types that have no suitable emoji
const svg = body => `<svg viewBox="0 0 24 24" width="1.25em" height="1.25em" aria-hidden="true" style="vertical-align:-.25em">${body}</svg>`;
const petals = (n, c, r) => Array.from({ length: n }, (_, i) => `<ellipse cx="12" cy="6.5" rx="${r}" ry="5" fill="${c}" transform="rotate(${i * 360 / n} 12 12)"/>`).join('');
const dots = (pts, c, r) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const PERSIMMON = svg('<ellipse cx="12" cy="14" rx="10" ry="8.5" fill="#F97316"/><path d="M12 8 6 5.5 10 9 8 11.5 12 10 16 11.5 14 9 18 5.5Z" fill="#3F7D20"/><rect x="11" y="3" width="2" height="5" fill="#6B4423"/>');
const FRUIT_ICON = { Strawberries: '🍓', Persimmons: PERSIMMON, Mikan: '🍊', Grapes: '🍇', 'Japanese pears': '🍐', Peaches: '🍑', Melons: '🍈', Blueberries: '🫐', Cherries: '🍒', Apples: '🍎', Chestnuts: '🌰' };
// Accept singular/plural and small wording differences; null = not recognised (never guess)
const FRUIT_ALIAS = { strawberry: 'Strawberries', persimmon: 'Persimmons', mikan: 'Mikan', mandarin: 'Mikan', grape: 'Grapes', 'japanese pear': 'Japanese pears', 'nashi pear': 'Japanese pears', nashi: 'Japanese pears', peach: 'Peaches', melon: 'Melons', blueberry: 'Blueberries', cherry: 'Cherries', apple: 'Apples', chestnut: 'Chestnuts' };
const fruitKey = label => { const s = String(label).trim().toLowerCase(); return FRUIT_ALIAS[s] || FRUIT_ALIAS[s.replace(/ies$/, 'y')] || FRUIT_ALIAS[s.replace(/es$/, '')] || FRUIT_ALIAS[s.replace(/s$/, '')] || null; };
const GINKGO = svg('<path d="M12 15C5 14 1 10 3 6c3-3 6-2 9 1 3-3 6-4 9-1 2 4-2 8-9 9Z" fill="#EAB308"/><path d="M12 7v4M12 14v8" stroke="#854D0E" stroke-width="1.6" fill="none"/>');
const kindLabel = k => tr(KINDS[k].vi, KINDS[k].en);
/** Seasonal flowers: one icon and colour per flower (the API's type names), so plum, wisteria, iris… differ on the map. */
const FLOWER_LOOK = {
    Plum: [svg(petals(5, '#DB2777', 4.6) + dots([[12, 12]], '#FDE047', 2.5)), '#DB2777'], Nanohana: ['🌼', '#CA8A04'], Wisteria: [svg(dots([[7, 5], [12, 4], [17, 5], [9, 9.5], [15, 9.5], [12, 13], [10, 16.5], [13.5, 17], [12, 21]], '#7C3AED', 2.6)), '#7C3AED'], Iris: ['⚜️', '#4F46E5'], Hydrangea: [svg(dots([[12, 6], [6.5, 10], [17.5, 10], [12, 12], [8, 16.5], [16, 16.5], [12, 18.5]], '#2563EB', 3.6) + dots([[12, 6], [6.5, 10], [17.5, 10], [12, 12], [8, 16.5], [16, 16.5], [12, 18.5]], '#DBEAFE', 1)), '#2563EB'],
    Lavender: ['🪻', '#9333EA'], Sunflower: ['🌻', '#D97706'], Cosmos: ['🌸', '#E11D74'], Shibazakura: ['🌸', '#EC4899'], Tulip: ['🌷', '#E11D48'],
    Nemophila: ['🔹', '#0284C7'], Lotus: ['🪷', '#DB2777'], 'Spider lily': ['🥀', '#DC2626'],
};
/** { icon, color } for an item: its kind's, or its own flower's. */
const look = it => {
    if (it.kind === 'fruit') {
        const f = [...new Set((it.ranges || []).map(r => fruitKey(r.label) || r.label))];
        const one = f.length === 1 ? f[0] : null;   // several or unknown fruit: neutral basket
        return { icon: FRUIT_ICON[one] || '🧺', color: one === 'Persimmons' ? '#EA580C' : KINDS.fruit.color };
    }
    if (it.kind === 'koyo' && it.leaf === 'ginkgo') return { icon: GINKGO, color: '#CA8A04' };
    if (it.kind === 'koyo' && it.leaf === 'mixed') return { icon: '🍂', color: KINDS.koyo.color };
    const f = it.kind === 'flower' && FLOWER_LOOK[Object.keys(FLOWER_LOOK).find(n => new RegExp(`\\b${n}\\b`, 'i').test(it.type || '')) || ''];
    return f ? { icon: f[0], color: f[1] } : { icon: KINDS[it.kind].icon, color: KINDS[it.kind].color };
};
const MON_EN = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ─── dates ─────────────────────────────────────────────────────────────────
/** Forecast dates (M/D, no year): the season they belong to is the one closest to today. */
function forecastYear(m, d) {
    const t = today(), y = +t.slice(0, 4), n = dayNum(t), cand = dayNum(iso(y, m, d));
    return cand < n - 120 ? y + 1 : cand > n + 245 ? y - 1 : y;
}
/** Yearly things (festivals, flowers, farm seasons): the next time they happen, or the current one. */
function nextOccurrence(sm, sd, em, ed) {
    const t = today();
    let y = +t.slice(0, 4);
    const make = yy => { const ey = em < sm || (em === sm && ed < sd) ? yy + 1 : yy; return [iso(yy, sm, Math.min(sd, lastDay(yy, sm))), iso(ey, em, Math.min(ed, lastDay(ey, em)))]; };
    let r = make(y);
    if (r[1] < t) r = make(y + 1);
    // a season that started last year and is still running (e.g. farms October → February)
    const prev = make(y - 1); if (prev[0] <= t && prev[1] >= t) r = prev;
    return r;
}
function status(start, end) {
    const t = today();
    if (t >= start && t <= end) return { cls: 'now', text: tr('Đang diễn ra', 'Ongoing') };
    if (start > t) { const n = dayNum(start) - dayNum(t); return { cls: n <= 30 ? 'soon' : 'later', text: n === 1 ? tr('Ngày mai', 'Tomorrow') : tr(`Còn ${n} ngày`, `In ${n} days`) }; }
    return { cls: 'past', text: tr('Đã qua', 'Over') };
}

// ─── parse tool output (markdown cards with GPS) ──────────────────────────
function cards(text) {
    const out = []; let heading = '';
    for (const part of text.split(/\n(?=#{2,3} )/)) {
        const first = part.split('\n')[0];
        if (/^## /.test(first)) { heading = first.slice(3).trim(); continue; }
        if (!/^### /.test(first)) continue;
        const body = part.slice(first.length);
        const gps = body.match(/query=(-?\d+\.\d+),(-?\d+\.\d+)/) || body.match(/📍\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
        if (!gps) continue;
        const title = first.slice(4).trim(), tm = title.match(/^(.*?)\s*[（(]([^()（）]+)[)）]\s*$/);
        const official = (body.match(/\*\*(?:Official site|Link):\*\*\s*(https?:\/\/\S+)/) || [])[1];
        const note = (body.match(/\*\*Note:\*\*\s*(.+)/) || [])[1];
        out.push({ name: tm ? tm[1] : title, sub: tm ? tm[2] : '', lat: +gps[1], lng: +gps[2], body, heading, url: official, note });
    }
    return out;
}
const PARSE = {
    festival: c => {
        const w = c.body.match(/\b\d{4}: (\w+) (\d+)(?:\s*(?:to|–)\s*(?:(\w+) )?(\d+))?, \d{4}/);
        if (!w || !MONTHS[w[1].toLowerCase()]) return null;
        const sm = MONTHS[w[1].toLowerCase()], em = w[3] ? MONTHS[w[3].toLowerCase()] || sm : sm;
        const [start, end] = nextOccurrence(sm, +w[2], em, +(w[4] || w[2]));
        return { start, end, place: (c.body.match(/\*\*Location:\*\*\s*(.+)/) || [])[1] };
    },
    sakura: c => {
        const m = c.body.match(/bloom\s*(\d+)\/(\d+)\s*→\s*full bloom\s*(\d+)\/(\d+)/i); if (!m) return null;
        const y = forecastYear(+m[1], +m[2]), start = iso(y, +m[1], +m[2]), full = iso(forecastYear(+m[3], +m[4]), +m[3], +m[4]);
        return withEstimate({ start, end: isoOf(dayNum(full) + 7), peak: full, stage: (c.body.match(/\*\*([^*]+)\*\*/) || [])[1] });
    },
    koyo: c => {
        const m = c.body.match(/Best:\s*(\d+)\/(\d+)\s*→\s*peak\s*(\d+)\/(\d+)\s*→\s*end\s*(\d+)\/(\d+)/i); if (!m) return null;
        const at = (a, b) => iso(forecastYear(+a, +b), +a, +b);
        return withEstimate({ start: at(m[1], m[2]), peak: at(m[3], m[4]), end: at(m[5], m[6]), leaf: (c.body.match(/^- (Maple|Ginkgo|Mixed)\b/m) || [])[1]?.toLowerCase(), stage: (c.body.match(/Forecast:\s*(.+)/) || [])[1] });
    },
    flower: c => {
        const m = c.body.match(/\*\*Peak:\*\*\s*(\d{2})-(\d{2})\s*→\s*(\d{2})-(\d{2})/); if (!m) return null;
        const [start, end] = nextOccurrence(+m[1], +m[2], +m[3], +m[4]);
        return { start, end, type: c.heading.replace(/\s*—.*$/, '').replace(/^[^\p{L}]+/u, '') };   // "🌸 Plum — January–March" → "Plum"
    },
    fruit: c => {
        const seasons = [...c.body.matchAll(/\*\*([A-Za-z ]+):\*\*\s*(\w+) to (\w+)/g)].filter(m => MONTHS[m[2].toLowerCase()] && MONTHS[m[3].toLowerCase()]);
        if (!seasons.length) return null;
        const ranges = seasons.map(m => { const a = MONTHS[m[2].toLowerCase()], b = MONTHS[m[3].toLowerCase()]; const [start, end] = nextOccurrence(a, 1, b, 31); return { label: m[1], start, end }; });
        const cur = ranges.find(r => status(r.start, r.end).cls === 'now') || [...ranges].sort((x, y) => x.start.localeCompare(y.start))[0];
        return { start: cur.start, end: cur.end, ranges, address: (c.body.match(/\*\*Address:\*\*\s*(.+?)\s*\(/) || [])[1] };
    },
};
const SOURCES = [
    ['festival', 'festivals_list', { type: 'all', prefecture: PREF }],
    ['sakura', 'sakura_spots', { prefecture: PREF }],
    ['koyo', 'koyo_spots', { prefecture: PREF }],
    ['flower', 'flowers_spots', { type: 'all', prefecture: PREF }],
    ['fruit', 'fruit_farms', { region: PREF, limit: 60 }],
];

// ─── state & UI ────────────────────────────────────────────────────────────
const st = { items: /** @type {any[]} */ ([]), on: new Set(Object.keys(KINDS)), when: 'all', map: /** @type {any} */ (null), markers: new Map(), loaded: false, failed: /** @type {string[]} */ ([]), credit: '' };

/** The next 12 months, starting with the current one: [{ key: 'm:2027-01', y, m }] */
function nextMonths() {
    const t = today(); let y = +t.slice(0, 4), m = +t.slice(5, 7); const out = [];
    for (let i = 0; i < 12; i++) { out.push({ key: `m:${y}-${String(m).padStart(2, '0')}`, y, m }); if (++m > 12) { m = 1; y++; } }
    return out;
}
function windowOf(when) {
    const t = today();
    if (when === 'now') return [t, t];
    if (when === 'next30') return [t, isoOf(dayNum(t) + 30)];
    if (when.startsWith('m:')) { const [y, m] = when.slice(2).split('-').map(Number); return [iso(y, m, 1), iso(y, m, lastDay(y, m))]; }
    return null;
}
const hits = (r, w) => r.start <= w[1] && r.end >= w[0];
const inWindow = (it, w) => !w || (it.ranges || [it, ...(it.alt ? [it.alt] : [])]).some(r => hits(r, w));
/** A forecast that already ended also carries next year's estimate (same dates, +1 year).
 *  Show that estimate when the chosen time only matches next year; otherwise the real (past) dates. */
function view(it) {
    const w = windowOf(st.when);
    return it.alt && w && !hits(it, w) && hits(it.alt, w) ? { ...it, ...it.alt, est: true } : it;
}
const plusYear = d => `${+d.slice(0, 4) + 1}${d.slice(4)}`;
function withEstimate(d) {
    return d.end < today() ? { ...d, alt: { start: plusYear(d.start), end: plusYear(d.end), peak: d.peak && plusYear(d.peak) } } : d;
}
const visible = () => { const w = windowOf(st.when); return st.items.filter(it => st.on.has(it.kind) && inWindow(it, w)); };

function shell() {
    root.setAttribute('data-i18n-skip', '');
    root.innerHTML = `
        <div class="mf-bar"></div>
        <div class="mf-grid">
            <div class="mf-mapwrap"><div id="mf-map" class="mf-map" role="region"></div><p class="mf-status" aria-live="polite"></p></div>
            <div class="mf-side"><p class="mf-count" aria-live="polite"></p><ol class="mf-list"></ol></div>
        </div>
        <p class="mf-legend"></p>`;
    renderBar();
}
/** Category chips, the time picker and the legend: rebuilt when the language changes. */
function renderBar() {
    const months = nextMonths();
    const chip = (key, label) => `<button type="button" class="mf-q" data-when="${key}" aria-pressed="${st.when === key}">${label}<b data-wcount="${key}"></b></button>`;
    root.querySelector('.mf-bar').innerHTML = `
        <div class="mf-kinds" role="group" aria-label="${tr('Loại địa điểm', 'Place type')}">${Object.entries(KINDS).map(([k, v]) => `<button type="button" class="mf-kind" data-kind="${k}" aria-pressed="${st.on.has(k)}" style="--c:${v.color}"><span aria-hidden="true">${v.icon}</span>${kindLabel(k)}<b data-count="${k}">0</b></button>`).join('')}</div>
        <div class="mf-when" role="group" aria-label="${tr('Thời gian', 'When')}">
            <p class="mf-when-h">🗓️ ${tr('Thời gian', 'When')}</p>
            <div class="mf-quick">${chip('all', tr('Mọi lúc', 'Any time'))}${chip('now', tr('Đang diễn ra', 'Ongoing'))}${chip('next30', tr('30 ngày tới', 'Next 30 days'))}</div>
            <div class="mf-months" role="group" aria-label="${tr('Chọn tháng', 'Pick a month')}">${months.map((x, i) => `<button type="button" class="mf-m" data-when="${x.key}" aria-pressed="${st.when === x.key}" aria-label="${tr(`Tháng ${x.m}/${x.y}`, `${MON_EN[x.m]} ${x.y}`)}"><small>${i === 0 || x.m === 1 ? x.y : '&nbsp;'}</small><span>${tr(`T${x.m}`, MON_EN[x.m])}</span><b data-wcount="${x.key}"></b></button>`).join('')}</div>
        </div>`;
    root.querySelector('.mf-legend').innerHTML = `<span class="mf-dot is-now"></span><span>${tr('đang diễn ra', 'ongoing')}</span> <span class="mf-dot is-soon"></span><span>${tr('trong 30 ngày tới', 'within 30 days')}</span> <span class="mf-dot is-later"></span><span>${tr('sau đó', 'later')}</span> <span class="mf-dot is-past"></span><span>${tr('đã qua', 'over')}</span> <span>· ${tr('Ngày hoa, lá là dự báo; ngày lễ hội và mùa hái quả lấy theo năm gần nhất.', 'Flower and leaf dates are forecasts; festival and fruit-picking dates are for the nearest year.')}</span>`;
    root.querySelector('.mf-map').setAttribute('aria-label', tr('Bản đồ toàn cảnh Kyoto', 'Kyoto overview map'));
    // keep the chosen month in sight on narrow screens, where the month row scrolls sideways
    const strip = root.querySelector('.mf-months');
    strip.addEventListener('scroll', () => strip.classList.toggle('at-end', strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4), { passive: true });
    centerMonth(false);
}
/** Scroll the month row (not the page) so the chosen month sits in the middle. */
function centerMonth(smooth) {
    const strip = root.querySelector('.mf-months'), on = strip?.querySelector('[aria-pressed="true"]');
    if (!strip || strip.scrollWidth <= strip.clientWidth) return;
    if (on) strip.scrollTo({ left: on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
}

const festImg = it => (it.kind === 'festival' && window.THK_FEST_IMG_FOR?.(`${it.name}${it.sub ? ` (${it.sub})` : ''}`)) || null;
function popupHtml(it) {
    const s = status(it.start, it.end);
    const rows = [];
    if (it.ranges) rows.push(...it.ranges.map(r => `<li>${esc(T(r.label))}: ${dmy(r.start)} – ${dmy(r.end)}</li>`));
    const peak = it.peak ? ` · ${it.kind === 'koyo' ? tr('đẹp nhất', 'peak') : tr('nở rộ', 'full bloom')} ${dmy(it.peak)}` : '';
    return `<div class="mf-pop">
        <p class="mf-pop-k" style="color:${look(it).color}">${look(it).icon} ${it.kind === 'flower' && it.type ? esc(T(it.type)) : kindLabel(it.kind)}</p>
        ${festImg(it) ? `<img class="mf-pop-img" src="${esc(festImg(it).src)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
        <p class="mf-pop-n">${esc(placeName(it).title)}</p>${placeName(it).orig ? `<p class="mf-pop-s" lang="ja">${esc(placeName(it).orig)}</p>` : ''}
        <p class="mf-pop-d">📅 ${it.est ? '≈ ' : ''}${dmy(it.start)} – ${dmy(it.end)}/${it.end.slice(0, 4)}${peak}</p>
        ${it.est ? `<p class="mf-pop-x">${tr('Ước tính theo dự báo năm nay, chưa có dự báo chính thức cho năm sau.', "Estimated from this year's forecast; next year's forecast is not out yet.")}</p>` : ''}
        ${rows.length ? `<ul class="mf-pop-r">${rows.join('')}</ul>` : ''}
        <p class="mf-pop-st is-${s.cls}">● ${s.text}</p>
        ${it.place ? `<p class="mf-pop-x">📍 ${esc(T(it.place))}</p>` : ''}
        ${it.note ? `<p class="mf-pop-x">${esc(T(it.note))}</p>` : ''}
        ${festImg(it) ? `<p class="mf-pop-c"><a href="${esc(festImg(it).file)}" target="_blank" rel="noopener noreferrer">📷 ${tr('Nguồn', 'Source')}: Wikimedia Commons · ${esc(festImg(it).author)} · ${esc(festImg(it).license)}</a></p>` : ''}
        <p class="mf-pop-l"><a href="https://www.google.com/maps/search/?api=1&query=${it.lat},${it.lng}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>${it.url ? ` <a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${tr('Trang chính thức', 'Official site')} ↗</a>` : ''}</p>
    </div>`;
}

function markerIcon(it) {
    const s = status(it.start, it.end);
    return window.L.divIcon({ className: '', html: `<span class="mf-pin is-${s.cls}" style="--c:${look(it).color}">${look(it).icon}</span>`, iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14] });
}

function draw() {
    // ongoing first, then upcoming by date, then the ones that already ended (most recent first)
    const RANK = { now: 0, soon: 1, later: 1, past: 2 };
    const list = visible().map(view).map(it => ({ it, s: status(it.start, it.end).cls }))
        .sort((a, b) => RANK[a.s] - RANK[b.s] || (a.s === 'past' ? b.it.end.localeCompare(a.it.end) : a.it.start.localeCompare(b.it.start)) || placeName(a.it).title.localeCompare(placeName(b.it).title))
        .map(x => x.it);
    const keep = new Set(list.map(it => it.id));
    const byId = new Map(list.map(it => [it.id, it]));
    for (const [id, m] of st.markers) {
        const show = keep.has(id); if (show && !st.map.hasLayer(m)) m.addTo(st.map); if (!show && st.map.hasLayer(m)) m.remove();
        if (show) m.setIcon(markerIcon(byId.get(id)));   // past forecast vs next year's estimate
    }
    for (const k of Object.keys(KINDS)) { const b = root.querySelector(`[data-count="${k}"]`); if (b) b.textContent = String(st.items.filter(it => it.kind === k && inWindow(it, windowOf(st.when))).length); }
    // how many of the chosen kinds fall in each time choice, so empty months are easy to skip
    root.querySelectorAll('[data-wcount]').forEach(b => {
        const key = b.getAttribute('data-wcount'), w = windowOf(key);
        const n = st.items.filter(it => st.on.has(it.kind) && inWindow(it, w)).length;
        b.textContent = String(n); b.closest('button').classList.toggle('is-empty', n === 0);
    });
    root.querySelectorAll('[data-when]').forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-when') === st.when)));
    root.querySelector('.mf-count').textContent = tr(`${list.length} địa điểm`, `${list.length} ${list.length === 1 ? 'place' : 'places'}`);
    root.querySelector('.mf-list').innerHTML = list.map(it => {
        const s = status(it.start, it.end);
        return `<li><button type="button" data-id="${it.id}"><span class="mf-li-i" style="--c:${look(it).color}">${look(it).icon}</span><span class="mf-li-t"><b>${esc(placeName(it).title)}</b>${placeName(it).orig ? `<small class="mf-li-o" lang="ja">${esc(placeName(it).orig)}</small>` : ''}<small>${it.est ? '≈ ' : ''}${dmy(it.start)} – ${dmy(it.end)}/${it.end.slice(0, 4)}${it.est ? ` · ${tr('ước tính', 'estimate')}` : ''}</small></span><span class="mf-li-st is-${s.cls}">${s.text}</span></button></li>`;
    }).join('') || `<li class="mf-empty">${tr('Không có địa điểm nào trong khoảng thời gian / loại đã chọn.', 'No places in the chosen time / type.')}</li>`;
    const shown = list.map(it => [it.lat, it.lng]);
    if (shown.length) st.map.fitBounds(shown, { padding: [28, 28], maxZoom: 13 });
}

async function loadData() {
    const res = await Promise.allSettled(SOURCES.map(([, tool, args]) => window.JapanSeasons.callTool(tool, args)));
    const items = [];
    res.forEach((r, i) => {
        const [kind] = SOURCES[i];
        if (r.status !== 'fulfilled' || !r.value) { st.failed.push(kind); return; }
        cards(r.value).forEach((c, j) => { const d = PARSE[kind](c); if (d) items.push({ id: `${kind}-${j}`, kind, ...c, ...d, body: undefined }); });
    });
    return items;
}

function loadLeaflet() {
    if (window.L) return Promise.resolve();
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; css.crossOrigin = '';
    document.head.append(css);
    return new Promise((ok, fail) => {
        const s = document.createElement('script');
        s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.crossOrigin = ''; s.onload = () => ok(); s.onerror = () => fail(new Error(tr('Không tải được thư viện bản đồ', 'could not load the map library')));
        document.head.append(s);
    });
}

async function openFull() {
    if (st.loaded) { st.map?.invalidateSize(); return; }
    st.loaded = true;
    shell();
    const statusEl = root.querySelector('.mf-status');
    statusEl.textContent = tr('Đang tải dữ liệu…', 'Loading data…');
    try {
        const [items] = await Promise.all([loadData(), loadLeaflet()]);
        st.items = items;
        const L = window.L;
        st.map = L.map('mf-map', { scrollWheelZoom: false, zoomControl: true }).setView([35.0116, 135.7681], 11);
        // OpenStreetMap's standard tiles: free, no key; attribution required by the tile usage policy
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(st.map);
        setCredit();
        // a popup with a photo grows when the photo arrives: re-measure so Leaflet pans it fully into view
        st.map.on('popupopen', e => e.popup.getElement()?.querySelectorAll('img').forEach(img => { if (!img.complete) img.addEventListener('load', () => e.popup.update(), { once: true }); }));
        st.map.on('focus', () => st.map.scrollWheelZoom.enable()); st.map.on('blur', () => st.map.scrollWheelZoom.disable());
        for (const it of items) st.markers.set(it.id, L.marker([it.lat, it.lng], { icon: markerIcon(it), title: placeName(it).title, riseOnHover: true }).bindPopup(() => popupHtml(view(it)), { maxWidth: 280 }));
        showFailed();
        draw();
    } catch (e) {
        statusEl.textContent = tr('Không tải được bản đồ: ', 'Could not load the map: ') + e.message; st.loaded = false;
    }
}

function showFailed() {
    const el = root.querySelector('.mf-status');
    el.textContent = st.failed.length ? tr('Chưa tải được: ', 'Could not load: ') + st.failed.map(kindLabel).join(', ') + '.' : '';
    el.hidden = !st.failed.length;
}
function setCredit() {
    const ctl = st.map.attributionControl;
    if (st.credit) ctl.removeAttribution(st.credit);
    st.credit = tr('Dữ liệu: Japan in Seasons', 'Data: Japan in Seasons'); ctl.addAttribution(st.credit);
}

/** Fly to a marker, then open its popup once the map has really arrived (an earlier zoom may still be ending),
 *  so Leaflet's auto-pan keeps the whole popup inside the map. */
function flyAndOpen(m) {
    const target = m.getLatLng(); let opened = false;
    const open = () => { if (opened) return; opened = true; m.openPopup(); };
    const onEnd = () => { if (st.map.getCenter().distanceTo(target) > 25) st.map.once('moveend', onEnd); else open(); };
    st.map.closePopup(); st.map.once('moveend', onEnd);
    st.map.flyTo(target, Math.max(st.map.getZoom(), 14), { duration: .6 });
    setTimeout(open, 1500);   // already there: no move, no moveend
}

function setView(v) {
    const full = v === 'full';
    zones.hidden = full; root.hidden = !full;
    switcher.querySelectorAll('[data-mapview]').forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-mapview') === v)));
    if (full) openFull();
}

switcher.addEventListener('click', e => { const b = /** @type {HTMLElement} */ (e.target).closest('[data-mapview]'); if (b) setView(b.getAttribute('data-mapview')); });
root.addEventListener('click', e => {
    const el = /** @type {HTMLElement} */ (e.target);
    const kind = el.closest('[data-kind]');
    if (kind) {
        const k = kind.getAttribute('data-kind');
        if (st.on.has(k) && st.on.size > 1) st.on.delete(k); else st.on.add(k);
        root.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(st.on.has(b.getAttribute('data-kind')))));
        if (st.map) draw();
        return;
    }
    const when = el.closest('[data-when]');
    if (when) { st.when = when.getAttribute('data-when'); if (st.map) draw(); else root.querySelectorAll('[data-when]').forEach(b => b.setAttribute('aria-pressed', String(b === when))); centerMonth(true); return; }
    const row = el.closest('[data-id]');
    if (row && st.map) {
        const m = st.markers.get(row.getAttribute('data-id'));
        if (m) { flyAndOpen(m); { const wrap = root.querySelector('.mf-mapwrap'), r = wrap.getBoundingClientRect(), top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64; if (r.top < top + 8 || r.bottom > innerHeight) scrollBy({ top: r.top - top - 8, behavior: 'smooth' }); } }
    }
});
// the tab was hidden while the map was created: Leaflet needs to re-measure once it is visible
// The full view is the default, but its data and Leaflet load only once the Bản đồ tab is actually shown.
const tabShown = () => !root.closest('[data-tab]')?.hidden;
window.addEventListener('thk-tab', e => {
    if (/** @type {CustomEvent} */ (e).detail !== 'forecast-map-section' || root.hidden) return;
    if (!st.loaded) openFull(); else if (st.map) setTimeout(() => st.map.invalidateSize(), 50);
});
if (!root.hidden && tabShown()) openFull();   // page opened straight on #forecast-map-section
window.addEventListener('thk-lang', () => {
    if (!root.querySelector('.mf-bar')) return;
    renderBar();
    if (!st.map) return;
    const byId = new Map(st.items.map(it => [it.id, it]));
    st.markers.forEach((m, id) => { m.closePopup(); m.options.title = placeName(byId.get(id)).title; m.getElement()?.setAttribute('title', m.options.title); });
    setCredit(); showFailed(); draw();
});
})();
