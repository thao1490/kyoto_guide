// Date-range picker for the discovery filters, on every screen size (native date inputs render inconsistently on phones).
// Enhances the native <input type="date"> pair (#sd-start, #sd-end), which stay the source of truth.
// Desktop: centred popup. Phones: bottom sheet.
(() => {
const THK = (window.THK ||= {});
const start = /** @type {HTMLInputElement|null} */ (document.getElementById('sd-start'));
const end = /** @type {HTMLInputElement|null} */ (document.getElementById('sd-end'));
const host = start?.closest('.sd-dates');
if (!start || !end || !host) return;

const DAY = 86400000;
const dayNum = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY;
const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date());
const dm = iso => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`;
const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const st = { open: false, from: '', to: '', hover: '', month: '' };   // month = first visible month YYYY-MM

const trigger = document.createElement('button');
trigger.type = 'button'; trigger.className = 'drp-trigger'; trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-expanded', 'false');
// A centred modal on <body>: never clipped by the section, always inside the window.
const overlay = document.createElement('div');
overlay.className = 'drp-overlay'; overlay.hidden = true;
const pop = document.createElement('div');
pop.className = 'drp-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true'); pop.setAttribute('aria-labelledby', 'drp-title');
overlay.append(pop);
host.append(trigger);
document.body.append(overlay);

function label() {
    const a = start.value, b = end.value || start.value;
    trigger.innerHTML = a
        ? `<span aria-hidden="true">📅</span><span><b>${dm(a)}${b !== a ? ' – ' + dm(b) : ''}</b>/${b.slice(0, 4)}</span><span class="drp-count">${dayNum(b) - dayNum(a) + 1} ngày</span>`
        : '<span aria-hidden="true">📅</span><span class="text-inkMuted">Chọn ngày đi</span>';
}
function enhance() { host.classList.add('is-enhanced'); label(); }

// ─── presets ───────────────────────────────────────────────────────────────
function presets() {
    const t = today(), n = dayNum(t), dow = (new Date(n * DAY).getUTCDay() + 6) % 7;   // Monday = 0
    const [y, m] = t.split('-').map(Number);
    const monthRange = k => { const a = new Date(Date.UTC(y, m - 1 + k, 1)), b = new Date(Date.UTC(y, m + k, 0)); return [a.toISOString().slice(0, 10), b.toISOString().slice(0, 10)]; };
    const list = [
        ['Hôm nay', t, t], ['Cuối tuần này', isoOf(n + Math.max(0, 5 - dow)), isoOf(n + 6 - dow)], ['7 ngày tới', t, isoOf(n + 6)], ['14 ngày tới', t, isoOf(n + 13)],
        ['Tháng này', t, monthRange(0)[1]], ['Tháng sau', ...monthRange(1)],
    ];
    const seasonal = THK.experienceData?.().seasonal || {};   // live JMC windows when the experience data has loaded
    if (seasonal.sakura) list.push(['🌸 Mùa anh đào Kyoto', seasonal.sakura.start, seasonal.sakura.end]);
    if (seasonal.koyo && seasonal.koyo.end >= t) list.push(['🍁 Mùa lá đỏ Kyoto', seasonal.koyo.start < t ? t : seasonal.koyo.start, seasonal.koyo.end]);
    return list;
}

// ─── calendar ──────────────────────────────────────────────────────────────
function holidaysOf(y) { try { return new Set((THK.japaneseHolidays?.(y) || []).map(h => h.date)); } catch { return new Set(); } }
function monthGrid(ym) {
    const [y, m] = ym.split('-').map(Number), first = `${ym}-01`, offset = (new Date(dayNum(first) * DAY).getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate(), t = today(), hol = holidaysOf(y);
    const a = st.from, b = st.to || (st.from && st.hover ? st.hover : '');
    const [lo, hi] = a && b ? (a <= b ? [a, b] : [b, a]) : [a, a];
    let cells = '<span></span>'.repeat(offset);
    for (let d = 1; d <= days; d++) {
        const iso = `${ym}-${String(d).padStart(2, '0')}`, wd = (offset + d - 1) % 7;
        const cls = ['drp-day', iso === t && 'is-today', iso < t && 'is-past', (wd === 6 || hol.has(iso)) && 'is-red', wd === 5 && 'is-sat', lo && iso >= lo && iso <= hi && 'in-range', iso === lo && 'is-from', iso === hi && 'is-to'].filter(Boolean).join(' ');
        cells += `<button type="button" class="${cls}" data-day="${iso}" tabindex="${iso === (st.from || t) ? 0 : -1}" aria-label="${d}/${m}/${y}${hol.has(iso) ? ', ngày lễ' : ''}" aria-pressed="${iso === lo || iso === hi}">${d}</button>`;
    }
    return `<div class="drp-month"><p class="drp-mtitle">Tháng ${m}/${y}</p><div class="drp-week">${WEEK.map((w, i) => `<span class="${i === 6 ? 'is-red' : i === 5 ? 'is-sat' : ''}">${w}</span>`).join('')}</div><div class="drp-days">${cells}</div></div>`;
}
const addMonths = (ym, k) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 7); };

function render() {
    const a = st.from, b = st.to;
    pop.innerHTML = `
        <div class="drp-head"><p id="drp-title">Chọn ngày đi</p><button type="button" class="drp-x" data-act="close" aria-label="Đóng">✕</button></div>
        <div class="drp-body">
        <div class="drp-presets">${presets().map(([l, x, y]) => `<button type="button" data-preset="${x}|${y}" class="${x === a && y === b ? 'is-on' : ''}">${l}</button>`).join('')}</div>
        <div class="drp-main">
            <div class="drp-nav"><button type="button" data-nav="-1" aria-label="Tháng trước">‹</button><button type="button" data-nav="1" aria-label="Tháng sau">›</button></div>
            <div class="drp-months">${monthGrid(st.month)}${monthGrid(addMonths(st.month, 1))}</div>
            <div class="drp-foot">
                <p>${a ? `<b>${dm(a)}/${a.slice(0, 4)}</b> → ${b ? `<b>${dm(b)}/${b.slice(0, 4)}</b> · ${dayNum(b) - dayNum(a) + 1} ngày` : '<span>chọn ngày về</span>'}` : '<span>Chọn ngày đến, rồi ngày về</span>'}</p>
                <div><button type="button" data-act="clear" class="drp-btn">Xóa</button><button type="button" data-act="apply" class="drp-btn is-primary" ${a ? '' : 'disabled'}>Áp dụng</button></div>
            </div>
        </div>
        </div>`;
}

function open() {
    st.from = start.value; st.to = end.value || start.value; st.hover = '';
    st.month = (st.from || today()).slice(0, 7);
    st.open = true; overlay.hidden = false; trigger.setAttribute('aria-expanded', 'true'); render();
    document.documentElement.classList.add('drp-lock');   // no background scrolling behind the modal
    /** @type {HTMLElement|null} */ (pop.querySelector('.drp-day[tabindex="0"]'))?.focus({ preventScroll: true });
}
function close(focus = false) {
    if (!st.open) return;
    st.open = false; overlay.hidden = true; trigger.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('drp-lock');
    if (focus) trigger.focus({ preventScroll: true });
}
function apply(a, b) {
    start.value = a; end.value = b || a;
    end.dispatchEvent(new Event('change', { bubbles: true }));   // the discovery panel re-runs its search on change
    label(); close(true);
}

trigger.addEventListener('click', () => (st.open ? close() : open()));
overlay.addEventListener('click', e => { if (e.target === overlay) close(true); });   // click on the backdrop
pop.addEventListener('click', e => {
    const el = /** @type {HTMLElement} */ (e.target).closest('button'); if (!el) return;
    e.stopPropagation();
    if (el.dataset.act === 'close') { close(true); return; }
    if (el.dataset.preset) { const [a, b] = el.dataset.preset.split('|'); apply(a, b); }
    else if (el.dataset.nav) { st.month = addMonths(st.month, +el.dataset.nav); render(); }
    else if (el.dataset.day) {
        const d = el.dataset.day;
        if (!st.from || st.to) { st.from = d; st.to = ''; }                       // first click: arrival day
        else { if (d < st.from) { st.to = st.from; st.from = d; } else st.to = d; }   // second click: departure day
        render(); /** @type {HTMLElement|null} */ (pop.querySelector(`[data-day="${d}"]`))?.focus();
    }
    else if (el.dataset.act === 'clear') { start.value = end.value = ''; end.dispatchEvent(new Event('change', { bubbles: true })); label(); close(true); }
    else if (el.dataset.act === 'apply' && st.from) apply(st.from, st.to || st.from);
});
pop.addEventListener('mouseover', e => {
    const d = /** @type {HTMLElement} */ (e.target).closest?.('[data-day]')?.dataset.day;
    if (d && st.from && !st.to && d !== st.hover) { st.hover = d; render(); }
});
pop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key === 'Tab') {   // keep focus inside the dialog
        const f = [...pop.querySelectorAll('button:not([disabled])')].filter(b => b.tabIndex >= 0);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        return;
    }
    const cur = /** @type {HTMLElement} */ (e.target).dataset?.day, step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!cur || !step) return;
    e.preventDefault();
    const next = isoOf(dayNum(cur) + step);
    if (next.slice(0, 7) < st.month) st.month = addMonths(st.month, -1);
    else if (next.slice(0, 7) > addMonths(st.month, 1)) st.month = addMonths(st.month, 1);
    if (st.from && !st.to) st.hover = next;
    render(); /** @type {HTMLElement|null} */ (pop.querySelector(`[data-day="${next}"]`))?.focus();
});
start.addEventListener('change', label); end.addEventListener('change', label);
THK.refreshDateRange = label;   // the discovery panel calls this after it fills dates itself
enhance();
})();
