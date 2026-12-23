// "Lịch sự kiện" section: a month grid of festivals, seasons, Japanese holidays and forecast milestones.
// Same data the animations use (experience/app.js), so the calendar and the page atmosphere always agree.
// Classic script (not an ES module) so the page also works when opened from disk (file://).
(() => {
const THK = (window.THK ||= {});
const { onExperienceData, occurrence, japaneseHolidays, zonedClock, dayNumber } = THK;


/**
 * @typedef {'kyoto'|'nature'|'holiday'|'intl'} Group
 * @typedef {Object} CalItem
 * @property {string} key
 * @property {string} name
 * @property {string} icon
 * @property {string} start
 * @property {string} end
 * @property {Group} group
 * @property {boolean} long        spans more than a week: drawn as a band, not a label
 * @property {boolean} forecast    dates come from a forecast and may move
 * @property {boolean} [holiday]
 * @property {string} [note]
 * @property {string} [place]
 * @property {string} [url]
 */

const GROUPS = /** @type {Record<Group, {label:string}>} */ ({
    kyoto: { label: 'Lễ hội Kyoto' }, nature: { label: 'Mùa hoa, lá, trăng' }, holiday: { label: 'Ngày lễ Nhật' }, intl: { label: 'Quốc tế & Việt' },
});
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAY_LONG = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const WMO_ICON = c => c >= 95 ? '⛈️' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? '🌨️' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? '🌧️' : c === 45 || c === 48 ? '🌫️' : c === 3 ? '☁️' : c === 2 ? '⛅' : c === 1 ? '🌤️' : '☀️';
const DAY = 86400000;
const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dm = iso => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`;
/** "Sapporo Snow Festival (さっぽろ雪まつり)" → "Sapporo Snow Festival" for compact lists; full name stays in tooltips/detail */
const shortName = n => n.replace(/\s*[（(][^()（）]*[\u3040-\u30ff\u4e00-\u9fff][^()（）]*[)）]\s*$/, '');
const dowOf = iso => new Date(dayNumber(iso) * DAY).getUTCDay();

const root = document.getElementById('calendar-app');
const ui = {
    /** @type {ReturnType<typeof import('./app.js').experienceData>|null} */ data: null,
    today: '', month: '', selected: '',
    hidden: /** @type {Set<Group>} */ (new Set()), version: -1,
};

// ─── items ─────────────────────────────────────────────────────────────────
/** All calendar items overlapping [from, to]. */
function itemsBetween(from, to) {
    const d = ui.data; if (!d) return [];
    const y0 = +from.slice(0, 4) - 1, y1 = +to.slice(0, 4);
    /** @type {CalItem[]} */ const out = [];
    const push = it => { if (it.start <= to && it.end >= from && !ui.hidden.has(it.group)) out.push(it); };
    // Kyoto scope: registry events + MCP festivals held in Kyoto prefecture (d.festivals is already filtered to those)
    for (const f of d.festivals) {
        if (!f.region.some(r => d.config.festivals.regions.includes(r))) continue;
        const group = f.category === 'mcp' ? 'kyoto' : f.category === 'jp-seasonal' ? 'nature' : f.category === 'jp-holiday' ? 'holiday' : f.category === 'kyoto' ? 'kyoto' : 'intl';
        for (let y = y0; y <= y1; y++) {
            const w = occurrence(f.when, y, d.seasonal);
            if (!w) continue;
            push({ key: `${f.id}@${w.start}`, name: f.name, icon: f.icon || '✨', start: w.start, end: w.end, group, long: dayNumber(w.end) - dayNumber(w.start) >= 7, forecast: f.when.type === 'forecast' || f.when.type === 'approx', note: f.note, place: f.place, url: f.url });
        }
    }
    for (let y = y0; y <= y1; y++) for (const h of japaneseHolidays(y))
        push({ key: 'hol-' + h.date, name: `${h.name} (${h.nameJa})`, icon: '🎌', start: h.date, end: h.date, group: 'holiday', long: false, forecast: false, holiday: true, note: 'Ngày nghỉ lễ ở Nhật: tàu, điểm tham quan thường đông hơn; ngân hàng, cơ quan đóng cửa.' });
    for (const m of d.milestones) push({ key: 'ms-' + m.kind + m.date, name: m.name, icon: m.icon, start: m.date, end: m.date, group: 'nature', long: false, forecast: true, note: 'Mốc dự báo của Japan Meteorological Corporation, có thể thay đổi khi có dự báo mới.' });
    // the Kodomo-no-hi registry entry duplicates the national holiday of the same day: keep the holiday flag on it
    return out.sort((a, b) => a.start.localeCompare(b.start) || Number(b.long) - Number(a.long));
}
const onDay = (items, iso) => items.filter(i => i.start <= iso && i.end >= iso);
const isHoliday = (items, iso) => items.some(i => i.holiday && i.start === iso);

// ─── render ────────────────────────────────────────────────────────────────
function render() {
    if (!root || !ui.data) return;
    const [y, m] = ui.month.split('-').map(Number);
    const first = `${ui.month}-01`, offset = (dowOf(first) + 6) % 7;            // Monday-first
    const gridStart = isoOf(dayNumber(first) - offset);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const weeks = Math.ceil((offset + daysInMonth) / 7);
    const gridEnd = isoOf(dayNumber(gridStart) + weeks * 7 - 1);
    const items = itemsBetween(gridStart, gridEnd);
    const forecast = new Map((ui.data.forecast?.daily || []).map(d => [d.date, d]));

    const cells = [];
    for (let i = 0; i < weeks * 7; i++) {
        const iso = isoOf(dayNumber(gridStart) + i), here = onDay(items, iso), inMonth = iso.slice(0, 7) === ui.month;
        const short = here.filter(e => !e.long && !e.holiday), bands = here.filter(e => e.long).slice(0, 3), hol = isHoliday(here, iso), dow = dowOf(iso);
        const f = forecast.get(iso);
        const label = `${WEEKDAY_LONG[dow]} ${dm(iso)}${hol ? ', ngày lễ' : ''}${here.length ? `, ${here.length} sự kiện` : ''}`;
        cells.push(`<button type="button" class="cal-cell${inMonth ? '' : ' is-out'}${iso === ui.today ? ' is-today' : ''}${iso === ui.selected ? ' is-selected' : ''}${hol || dow === 0 ? ' is-red' : dow === 6 ? ' is-sat' : ''}"
            data-date="${iso}" aria-label="${esc(label)}" aria-pressed="${iso === ui.selected}" tabindex="${iso === ui.selected ? 0 : -1}">
            <span class="cal-num">${+iso.slice(8)}${hol ? '<span class="cal-hol" aria-hidden="true">祝</span>' : ''}</span>
            ${f ? `<span class="cal-wx" title="Dự báo">${WMO_ICON(f.code)}<span>${Math.round(f.tMax)}°</span></span>` : ''}
            <span class="cal-chips">${short.slice(0, 2).map(e => `<span class="cal-chip g-${e.group}"><span aria-hidden="true">${e.icon}</span><span class="cal-chip-t">${esc(e.name.replace(/ \(.+\)$/, ''))}</span></span>`).join('')}${short.length > 2 ? `<span class="cal-more">+${short.length - 2}</span>` : ''}</span>
            <span class="cal-dots" aria-hidden="true">${short.slice(0, 4).map(e => `<i class="g-${e.group}"></i>`).join('')}</span>
            <span class="cal-bands" aria-hidden="true">${bands.map(e => `<i class="g-${e.group}${e.start === iso ? ' is-start' : ''}${e.end === iso ? ' is-end' : ''}" title="${esc(e.name)}"></i>`).join('')}</span>
        </button>`);
    }

    const upcoming = itemsBetween(ui.today, isoOf(dayNumber(ui.today) + 90)).filter(e => e.end >= ui.today && !(e.long && e.start < ui.today)).slice(0, 8);
    const until = e => { const d = dayNumber(e.start) - dayNumber(ui.today); return d <= 0 ? 'đang diễn ra' : d === 1 ? 'ngày mai' : `còn ${d} ngày`; };
    const ongoing = onDay(itemsBetween(ui.today, ui.today), ui.today).filter(e => e.long);

    root.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-1.5">
                <button type="button" class="cal-nav" data-act="prev" aria-label="Tháng trước">‹</button>
                <h3 class="text-lg font-bold text-inkMain min-w-[9.5rem] text-center" aria-live="polite">Tháng ${m}/${y}</h3>
                <button type="button" class="cal-nav" data-act="next" aria-label="Tháng sau">›</button>
                <button type="button" class="cal-pill" data-act="today">Hôm nay</button>
            </div>
            <p class="text-xs text-inkMuted">📍 Kyoto · giờ Nhật Bản</p>
        </div>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="Lọc loại sự kiện">
            ${Object.entries(GROUPS).map(([g, v]) => `<button type="button" class="cal-filter g-${g}" data-act="filter" data-group="${g}" aria-pressed="${!ui.hidden.has(/** @type {Group} */ (g))}"><i></i>${v.label}</button>`).join('')}
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div class="lg:col-span-8 min-w-0 space-y-4">
                <div>
                    <div class="cal-head" aria-hidden="true">${WEEKDAYS.map((d, i) => `<span class="${i === 6 ? 'is-red' : i === 5 ? 'is-sat' : ''}">${d}</span>`).join('')}</div>
                    <div class="cal-grid" data-grid>${cells.join('')}</div>
                    <p class="text-[11px] text-inkMuted mt-2">Vạch màu dưới ô = mùa kéo dài nhiều ngày · 祝 = ngày lễ Nhật · biểu tượng thời tiết = dự báo 7 ngày (giờ Nhật).</p>
                </div>
                <div class="space-y-2">
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                        <p class="text-xs font-bold uppercase tracking-wider text-inkMuted">Sắp diễn ra</p>
                        ${ongoing.length ? `<p class="cal-ongoing"><span>Đang trong mùa:</span>${ongoing.map(e => `<span class="cal-tag g-${e.group}" title="${esc(e.name)}">${e.icon} ${esc(shortName(e.name))}</span>`).join('')}</p>` : ''}
                    </div>
                    <ul class="cal-uplist">${upcoming.map(e => `<li><button type="button" class="cal-up g-${e.group}" data-act="goto" data-date="${e.start < ui.today ? ui.today : e.start}" title="${esc(e.name)}">
                        <span class="cal-up-d"><b>${+e.start.slice(8, 10)}</b>Th${+e.start.slice(5, 7)}</span>
                        <span class="cal-up-t"><span class="cal-up-n">${e.icon} ${esc(shortName(e.name))}</span><small>${until(e)}${e.end !== e.start ? ` · đến ${dm(e.end)}` : ''}</small></span>
                    </button></li>`).join('') || '<li class="text-xs text-inkMuted">Chưa có sự kiện trong 90 ngày tới.</li>'}</ul>
                </div>
            </div>
            <div class="lg:col-span-4 min-w-0 lg:sticky lg:top-24">
                <div class="cal-detail" aria-live="polite">${detail(ui.selected, items, forecast.get(ui.selected))}</div>
            </div>
        </div>
        <p class="text-[11px] text-inkMuted">Nguồn: ${esc(['Japan in Seasons MCP (lễ hội, dự báo hoa & lá JMC)', 'lịch ngày lễ Nhật', ...ui.data.sources.filter(s => s === 'Open-Meteo')].join(' · '))}. Ngày lễ hội có thể thay đổi, hãy kiểm tra trang chính thức trước khi đi.</p>`;
}

/** Notes from the festival API are English: show them in the page language (our own notes are already Vietnamese). */
const apiText = v => /[À-ỹđĐ]/.test(v) ? v : (window.THK_VI ? window.THK_VI.vi(v) : v);

/** @param {string} iso @param {CalItem[]} items @param {any} f */
function detail(iso, items, f) {
    const here = onDay(items, iso), dow = dowOf(iso), hol = isHoliday(here, iso);
    const days = dayNumber(iso) - dayNumber(ui.today);
    const rel = days === 0 ? 'Hôm nay' : days === 1 ? 'Ngày mai' : days === -1 ? 'Hôm qua' : days > 0 ? `Còn ${days} ngày` : `${-days} ngày trước`;
    const busy = hol || dow === 0 || dow === 6 || here.some(e => ['golden-week', 'obon', 'oshogatsu'].some(k => e.key.startsWith(k + '@')));
    const span = e => e.start === e.end ? dm(e.start) : `${dm(e.start)} – ${dm(e.end)}${e.end.slice(0, 4) !== e.start.slice(0, 4) ? '/' + e.end.slice(0, 4) : ''}`;
    return `
        <div class="flex items-baseline justify-between gap-2">
            <p class="font-bold text-inkMain">${WEEKDAY_LONG[dow]}, ${dm(iso)}/${iso.slice(0, 4)}</p>
            <span class="text-xs text-inkMuted">${rel}</span>
        </div>
        ${f ? `<p class="text-xs text-inkMain">${WMO_ICON(f.code)} Dự báo ${Math.round(f.tMin)}–${Math.round(f.tMax)}°C · mưa ${f.precipitationProbability}%</p>` : ''}
        <p class="text-xs ${busy ? 'text-amber-700' : 'text-emerald-700'}">● ${busy ? 'Cuối tuần / ngày lễ: điểm nổi tiếng sẽ đông hơn, nên đi sớm.' : 'Ngày thường: tham quan thoáng hơn.'}</p>
        ${here.length ? `<ul class="space-y-2.5">${here.map(e => `
            <li class="cal-ev g-${e.group}">
                <p class="text-sm font-semibold text-inkMain"><span aria-hidden="true">${e.icon}</span> ${esc(e.name)}</p>
                <p class="text-[11px] text-inkMuted">${span(e)} · ${GROUPS[e.group].label}${e.forecast ? ' · ngày dự kiến' : ''}${e.place ? ' · ' + esc(apiText(e.place)) : ''}</p>
                ${e.note ? `<p class="text-xs text-inkMuted">${esc(apiText(e.note))}</p>` : ''}
                ${e.url ? `<a class="text-xs font-semibold underline" style="color: var(--accent-primary);" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Trang chính thức →</a>` : ''}
            </li>`).join('')}</ul>` : '<p class="text-xs text-inkMuted">Không có sự kiện đặc biệt trong ngày này.</p>'}`;
}

// ─── interaction ───────────────────────────────────────────────────────────
function select(iso, focus = false) {
    ui.selected = iso; ui.month = iso.slice(0, 7); render();
    if (focus) /** @type {HTMLElement|null} */ (root?.querySelector(`[data-date="${iso}"].cal-cell`))?.focus();
}
function shiftMonth(n) {
    const [y, m] = ui.month.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1));
    ui.month = d.toISOString().slice(0, 7);
    ui.selected = ui.today.slice(0, 7) === ui.month ? ui.today : ui.month + '-01';
    render();
}
function onClick(e) {
    const el = /** @type {HTMLElement} */ (e.target).closest('button'); if (!el || !root?.contains(el)) return;
    const act = el.dataset.act;
    if (el.classList.contains('cal-cell')) select(el.dataset.date || ui.today);
    else if (act === 'prev') shiftMonth(-1);
    else if (act === 'next') shiftMonth(1);
    else if (act === 'today') select(ui.today, true);
    else if (act === 'goto') select(el.dataset.date || ui.today, true);
    else if (act === 'filter') { const g = /** @type {Group} */ (el.dataset.group); ui.hidden.has(g) ? ui.hidden.delete(g) : ui.hidden.add(g); render(); }
}
function onKey(e) {
    const cell = /** @type {HTMLElement} */ (e.target).closest?.('.cal-cell'); if (!cell) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step) { e.preventDefault(); select(isoOf(dayNumber(cell.dataset.date) + step), true); }
    if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); shiftMonth(e.key === 'PageUp' ? -1 : 1); root?.querySelector('.cal-cell.is-selected')?.focus(); }
}

if (root) {
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey);
    window.addEventListener('thk-lang', () => { if (ui.data) render(); });
    onExperienceData(d => {
        if (d.version === ui.version) return;
        const first = !ui.data;
        ui.data = d; ui.version = d.version;
        ui.today = zonedClock(new Date(), d.config.location.timezone).iso;
        if (first) { ui.selected = ui.today; ui.month = ui.today.slice(0, 7); }
        // keep keyboard focus where it was across a data refresh
        const focused = /** @type {HTMLElement|null} */ (document.activeElement)?.dataset?.date;
        render();
        window.dispatchEvent(new Event('thk-layout'));   // lets a #hash jump re-align when the grid changes height
        if (focused && root.contains(document.activeElement) === false) /** @type {HTMLElement|null} */ (root.querySelector(`.cal-cell[data-date="${focused}"]`))?.focus();
    });
}
})();
