// Wires live data → engine → renderer, and shows the "Kyoto lúc này" prompt card.
// Data: weather from the page's existing Open-Meteo call (event 'kyoto-weather'),
// festivals / sakura / koyo from Japan in Seasons (MCP resource + REST), via window.JapanSeasons.
// Classic script (not an ES module) so the page also works when opened from disk (file://).
(() => {
const THK = (window.THK ||= {});
const SCRIPT_BASE = document.currentScript?.src || location.href;   // resolve renderer.js next to this file
const { resolveConfig, FESTIVALS, ANIMATIONS, getDynamicExperience, festivalsFromMcp, dayNumber } = THK;


/** @typedef {import('./engine.js').Experience} Experience @typedef {import('./engine.js').WeatherSnapshot} WeatherSnapshot @typedef {import('./engine.js').Forecast} Forecast */

const config = resolveConfig();
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const params = new URLSearchParams(location.search);
const previewMode = params.has('fx-preview') || location.hash === '#fx-preview';

const state = {
    /** @type {WeatherSnapshot|null} */ weather: null,
    /** @type {Forecast|null} */ forecast: null,
    /** @type {import('./config.js').FestivalConfig[]} */ mcpFestivals: [],
    /** @type {import('./engine.js').SeasonalForecasts} */ seasonal: {},
    /** @type {string|null} */ browsingSeason: null,         // season tab the visitor picked
    /** @type {Record<string,string>} */ preview: previewMode ? parsePreview(params.get('fx-preview') || '') : {},
    previewIntensity: 1, previewProfile: '',
    enabled: config.enabled && localStorage.getItem('thk-fx') !== 'off',
    sources: /** @type {Set<string>} */ (new Set()),
    /** @type {Array<{date:string, name:string, icon:string, kind:'sakura'|'koyo'}>} forecast milestones */ milestones: [],
};

// ─── shared data for other modules (calendar) ─────────────────────────────
const listeners = new Set();
let dataVersion = 0;
function dataChanged() { dataVersion++; for (const fn of listeners) fn(experienceData()); }
/** Everything the page knows about dates: registry, MCP festivals, forecast windows, weather. */
function experienceData() {
    return { version: dataVersion, config, festivals: [...FESTIVALS, ...state.mcpFestivals], seasonal: state.seasonal, milestones: state.milestones, forecast: state.forecast, sources: [...state.sources] };
}
/** @param {(d: ReturnType<typeof experienceData>) => void} fn */
function onExperienceData(fn) { listeners.add(fn); fn(experienceData()); return () => listeners.delete(fn); }
/** @type {import('./renderer.js').FxRenderer|null} */ let renderer = null;
/** @type {Experience|null} */ let current = null;

/** "weather:rain,festival:sakura,time:night" → object */
function parsePreview(str) { return Object.fromEntries(str.split(',').map(kv => kv.split(':')).filter(([k, v]) => k && v)); }

// ─── device profile ────────────────────────────────────────────────────────
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
function profile() {
    const nav = /** @type {any} */ (navigator), p = config.performance;
    const forced = state.previewProfile;
    const low = forced === 'low' || (!forced && ((nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory || 8) <= 2 || nav.connection?.saveData));
    const w = innerWidth, kind = forced || (low ? 'low' : w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop');
    const limit = { low: p.lowPowerParticleLimit, mobile: p.mobileParticleLimit, tablet: p.tabletParticleLimit, desktop: p.desktopParticleLimit }[kind];
    return { kind, particleLimit: limit, reducedMotion: p.reducedMotion || reducedQuery.matches, maxDpr: kind === 'desktop' ? p.maxDpr : 1 };
}

// ─── data sources ──────────────────────────────────────────────────────────
/** Open-Meteo response → engine types. */
function fromOpenMeteo(d) {
    const c = d.current || {};
    state.weather = { code: c.weather_code ?? 0, temperature: c.temperature_2m ?? 15, cloudCover: c.cloud_cover ?? 0, precipitation: c.precipitation ?? 0, windSpeed: c.wind_speed_10m ?? 0, windDirection: c.wind_direction_10m ?? 270 };
    const h = d.hourly || {}, dl = d.daily || {};
    state.forecast = {
        hourly: (h.time || []).map((t, i) => ({ time: t, code: h.weather_code?.[i] ?? 0, precipitationProbability: h.precipitation_probability?.[i] ?? 0, precipitation: h.precipitation?.[i] ?? 0, cloudCover: h.cloud_cover?.[i] ?? 0 })),
        daily: (dl.time || []).map((t, i) => ({ date: t, code: dl.weather_code?.[i] ?? 0, tMax: dl.temperature_2m_max?.[i] ?? 0, tMin: dl.temperature_2m_min?.[i] ?? 0, precipitationProbability: dl.precipitation_probability_max?.[i] ?? 0, windMax: dl.wind_speed_10m_max?.[i] ?? 0, sunrise: dl.sunrise?.[i], sunset: dl.sunset?.[i] })),
    };
    state.sources.add('Open-Meteo');
    update(); dataChanged();
}

const isoDay = v => (v ? String(v).slice(0, 10) : null);
const plusDays = (iso, n) => new Date((dayNumber(iso) + n) * 86400000).toISOString().slice(0, 10);

/** Sakura window: first bloom → full bloom + 7 days (observed dates win over forecasts). */
function sakuraWindow(data, city) {
    const c = (data?.regions || []).flatMap(r => r.cities || []).find(x => x.cityName === city);
    const start = isoDay(c?.bloom?.observation || c?.bloom?.forecast), full = isoDay(c?.fullBloom?.observation || c?.fullBloom?.forecast);
    state.milestones = state.milestones.filter(m => m.kind !== 'sakura');
    if (start) state.milestones.push({ date: start, kind: 'sakura', icon: '🌸', name: `Anh đào ${city} bắt đầu nở${c.bloom.observation ? '' : ' (dự báo)'}` });
    if (full) state.milestones.push({ date: full, kind: 'sakura', icon: '🌸', name: `Anh đào ${city} nở rộ${c.fullBloom.observation ? '' : ' (dự báo)'}` });
    return start ? { start, end: plusDays(full || start, 7) } : null;
}
/** Koyo window: first colour (ginkgo or maple, whichever is earlier) → maple peak + 12 days. */
function koyoWindow(data, city) {
    let hit = null;
    const walk = o => { if (!o || typeof o !== 'object' || hit) return; if (o.nameEn === city && o.maple) { hit = o; return; } for (const v of Object.values(o)) walk(v); };
    walk(data);
    const maple = isoDay(hit?.maple?.forecast), ginkgo = isoDay(hit?.ginkgo?.forecast);
    state.milestones = state.milestones.filter(m => m.kind !== 'koyo');
    if (ginkgo) state.milestones.push({ date: ginkgo, kind: 'koyo', icon: '💛', name: `Ngân hạnh ${city} vàng đẹp nhất (dự báo)` });
    if (maple) state.milestones.push({ date: maple, kind: 'koyo', icon: '🍁', name: `Lá phong ${city} đỏ đẹp nhất (dự báo)` });
    if (!maple) return null;
    return { start: ginkgo && ginkgo < maple ? ginkgo : maple, end: plusDays(maple, 12) };
}

async function loadSeasonalData() {
    const js = /** @type {any} */ (window).JapanSeasons;
    if (!js) return;
    const city = config.location.mcpCity;
    const jobs = [
        js.readResource('japan-seasons://festivals').then(r => { state.mcpFestivals = festivalsFromMcp(r, config.location.mcpPrefectures); state.sources.add('Japan in Seasons MCP'); }),
        js.rest('/api/sakura/forecast').then(d => { state.seasonal.sakura = sakuraWindow(d, city); }),
        js.rest('/api/koyo/forecast').then(d => { state.seasonal.koyo = koyoWindow(d, city); }),
    ];
    // each source updates the page as soon as it arrives; one failing does not block the others
    await Promise.allSettled(jobs.map(j => j.then(() => { update(); dataChanged(); }, e => console.warn('[experience]', e.message))));
}

// ─── compute & render ──────────────────────────────────────────────────────
// One effect per season, nothing else (no weather, festival or time-of-day layers).
// count = particles on desktop; scaled down on tablet, phone and low-power devices.
const SEASON_ONLY = {
    spring: { id: 'sakura-petals', count: 28, opacity: 0.75 },
    summer: { id: 'fireworks', count: 0, opacity: 0.8 },
    autumn: { id: 'autumn-leaves', count: 22, opacity: 0.7 },
    winter: { id: 'snow', count: 60, opacity: 0.8 },
};

function seasonEffects(season, prof) {
    const s = SEASON_ONLY[season];
    if (!s || prof.reducedMotion) return [];   // reduced motion: no animation at all
    const particles = Math.round(s.count * prof.particleLimit / config.performance.desktopParticleLimit);
    return [{ id: s.id, layer: 'front', opacity: s.opacity, intensity: 0.5, particles, speed: 1, zIndex: 100, params: {} }];
}

function compute() {
    const prof = profile();
    const pv = { ...state.preview };
    if (state.browsingSeason && !pv.season) pv.season = state.browsingSeason;
    const exp = getDynamicExperience({
        weather: state.weather, forecast: state.forecast, location: config.location, currentDate: new Date(), timezone: config.location.timezone,
        festivals: [...FESTIVALS, ...state.mcpFestivals], seasonalForecasts: state.seasonal,
        preferences: { particleLimit: prof.particleLimit, intensity: state.previewIntensity, reducedMotion: prof.reducedMotion },
        config, preview: pv,
    });
    exp.effects = seasonEffects(exp.seasonalTheme, prof);
    return exp;
}

let pending = 0;
function update() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(async () => {
        current = compute();
        renderPrompt(current);
        if (previewMode) renderPreviewPanel(current);
        if (!state.enabled) { renderer?.setExperience({ ...current, effects: [] }); return; }
        if (!renderer) renderer = await createRenderer();
        renderer.setExperience(current);
        document.documentElement.dataset.fx = current.primaryTheme;
    });
}

async function createRenderer() {
    if (!THK.FxRenderer) await new Promise((ok, fail) => {   // lazy: the renderer loads only when effects are on
        const tag = document.createElement('script'); tag.src = new URL('renderer.js', SCRIPT_BASE).href;
        tag.onload = ok; tag.onerror = () => fail(new Error('Không tải được renderer.js')); document.head.append(tag);
    });
    const { FxRenderer } = THK;
    let back = /** @type {HTMLCanvasElement|null} */ ($('fx-back-canvas'));
    if (!back) { back = document.createElement('canvas'); back.id = 'fx-back-canvas'; back.setAttribute('aria-hidden', 'true'); document.body.prepend(back); }
    const front = /** @type {HTMLCanvasElement} */ ($('season-fx-canvas'));
    const prof = profile();
    const r = new FxRenderer(back, front, { maxDpr: prof.maxDpr, reducedMotion: prof.reducedMotion });
    reducedQuery.addEventListener('change', () => { r.opts.reducedMotion = profile().reducedMotion; update(); });
    return r;
}

// ─── prompt card ("Kyoto lúc này") ─────────────────────────────────────────
const WEATHER_VI = { clear: ['☀️', 'Trời quang'], cloudy: ['⛅', 'Có mây'], overcast: ['☁️', 'Nhiều mây'], fog: ['🌫️', 'Sương mù'], drizzle: ['🌦️', 'Mưa phùn'], rain: ['🌧️', 'Có mưa'], 'heavy-rain': ['🌧️', 'Mưa to'], thunderstorm: ['⛈️', 'Dông'], snow: ['🌨️', 'Có tuyết'], 'heavy-snow': ['❄️', 'Tuyết dày'], blizzard: ['🌬️', 'Bão tuyết'] };
const TIME_VI = { dawn: 'bình minh', day: 'ban ngày', dusk: 'hoàng hôn', night: 'buổi tối' };
const EFFECT_VI = { 'sakura-petals': 'cánh anh đào', 'spring-petals': 'cánh hoa xuân', 'autumn-leaves': 'lá đỏ', 'green-leaves': 'lá xanh', rain: 'mưa', snow: 'tuyết', 'snow-deco': 'bông tuyết trang trí', clouds: 'mây', fog: 'sương', lightning: 'chớp', 'sun-rays': 'nắng', stars: 'sao', moon: 'trăng', fireflies: 'đom đóm', 'string-lights': 'đèn trang trí', sparkles: 'ánh lấp lánh', fireworks: 'pháo hoa', lanterns: 'đèn lồng', 'hanging-lanterns': 'đèn lồng đỏ', koinobori: 'cờ cá chép', kadomatsu: 'kadomatsu', confetti: 'giấy màu', beans: 'đậu ném', oni: 'mặt quỷ oni', hearts: 'trái tim', bats: 'dơi', tanzaku: 'giấy ước tanzaku', 'star-glints': 'sao lấp lánh', pampas: 'cỏ susuki', eggs: 'trứng màu', embers: 'tàn lửa', 'wind-gusts': 'gió' };
const fmtDate = iso => { const [, m, d] = iso.split('-'); return `${+d}/${+m}`; };

function eventLine(ev) {
    const when = {
        today: 'hôm nay', 'in-progress': `đang diễn ra, đến ${fmtDate(ev.window.end)}`, tomorrow: 'ngày mai', 'in-3-days': `còn ${ev.daysUntil} ngày (${fmtDate(ev.window.start)})`,
        'in-7-days': `còn ${ev.daysUntil} ngày (${fmtDate(ev.window.start)})`, later: `từ ${fmtDate(ev.window.start)}`, 'just-ended': 'vừa kết thúc', fading: `đã kết thúc ${fmtDate(ev.window.end)}`,
    }[ev.timing];
    const forecastNote = ev.id === 'sakura' || ev.id === 'koyo' ? ' · theo dự báo JMC' : '';
    const name = ev.url ? `<a class="underline" href="${esc(ev.url)}" target="_blank" rel="noopener noreferrer">${esc(ev.name)}</a>` : esc(ev.name);
    return `<li class="flex gap-2"><span aria-hidden="true">${ev.icon}</span><span><b class="font-semibold">${name}</b> <span class="text-inkMuted">· ${esc(when)}${forecastNote}</span></span></li>`;
}

function renderPrompt(exp) {
    if (!config.prompt.enabled) return;
    let card = $('fx-prompt');
    if (!card) {
        card = document.createElement('aside');
        card.id = 'fx-prompt'; card.setAttribute('aria-label', 'Không khí Kyoto lúc này');
        card.className = 'fx-prompt';
        document.body.append(card);
        card.addEventListener('click', onPromptClick);
        // collapsed to the small pill by default; it opens only when the visitor taps it (remembered for the session)
        if (sessionStorage.getItem('thk-prompt') !== 'open') card.dataset.min = '1';
        // once the visitor scrolls into the content, fold to the pill so it never sits on top of the page
        // on phones an opened card also folds after a short scroll, since it covers a big share of the screen
        let openedAt = scrollY;
        card.addEventListener('click', () => { openedAt = scrollY; });
        addEventListener('scroll', () => {
            if (card.dataset.min) return;
            if ((scrollY > innerHeight * 0.6 && !sessionStorage.getItem('thk-prompt')) || (innerWidth < 640 && Math.abs(scrollY - openedAt) > 150)) card.dataset.min = '1';
        }, { passive: true });
    }
    const [wIcon, wLabel] = WEATHER_VI[exp.weatherTheme] || ['📍', 'Đang tải thời tiết…'];
    const w = state.weather, live = !!w && !state.preview.weather;
    const events = exp.activeEvents.filter(e => e.phase !== 'upcoming' || e.daysUntil <= config.festivals.lookAheadDays).slice(0, 4);
    const visible = (renderer ? exp.effects : []).filter(e => EFFECT_VI[e.id]).slice(0, 5).map(e => EFFECT_VI[e.id]);
    const pills = [...new Set(events.slice(0, 2).map(e => e.icon))].join(' ');

    card.innerHTML = `
        <button type="button" class="fx-pill" data-act="expand" aria-expanded="false" aria-controls="fx-prompt-body">
            <span aria-hidden="true">${wIcon} ${pills}</span><span>${live ? Math.round(w.temperature) + '°C' : 'Kyoto'}</span><span class="sr-only">Mở thông tin Kyoto lúc này</span>
        </button>
        <div id="fx-prompt-body" class="fx-body">
            <div class="flex items-start justify-between gap-2">
                <div>
                    <p class="text-[11px] uppercase tracking-wider text-inkMuted font-semibold">Kyoto lúc này · ${esc(exp.clock.localTime)}</p>
                    <p class="text-sm font-bold text-inkMain">${wIcon} ${esc(wLabel)}${live ? `, ${Math.round(w.temperature)}°C` : ''} <span class="font-normal text-inkMuted">· ${TIME_VI[exp.timeTheme] || ''}</span></p>
                </div>
                <button type="button" data-act="min" class="fx-icon-btn" aria-label="Thu gọn">–</button>
            </div>
            ${exp.sekki ? `<p class="text-[11px] text-inkMuted">Tiết khí: <span lang="ja">${esc(exp.sekki.kanji)}</span> ${esc(exp.sekki.label)}</p>` : ''}
            ${exp.warnings.map(x => `<p class="fx-warn ${x.level === 'critical' ? 'is-critical' : ''}" role="${x.level === 'critical' ? 'alert' : 'note'}">⚠️ ${esc(x.text)}</p>`).join('')}
            ${exp.upcomingWeather.length ? `<ul class="space-y-0.5 text-xs">${exp.upcomingWeather.map(u => `<li class="text-inkMuted">↗ ${esc(u.text)}</li>`).join('')}</ul>` : ''}
            ${events.length ? `<ul class="space-y-1 text-xs">${events.map(eventLine).join('')}</ul>` : ''}
            ${visible.length && state.enabled ? `<p class="text-[11px] text-inkMuted">Đang hiển thị: ${esc(visible.join(' · '))}${exp.upcomingWeather.some(u => u.when === 'soon') ? ' (mây báo trước, chưa phải mưa thật)' : ''}</p>` : ''}
            <div class="flex flex-wrap gap-1.5 pt-1">
                <button type="button" data-act="calendar" class="fx-chip">📅 Xem lịch</button>
                <button type="button" data-act="toggle" class="fx-chip" aria-pressed="${!state.enabled}">${state.enabled ? 'Tắt hiệu ứng' : 'Bật hiệu ứng'}</button>
            </div>
            <p class="text-[10px] text-inkMuted">Nguồn: ${esc([...state.sources].join(', ') || 'đang tải…')}${previewMode ? ' · CHẾ ĐỘ XEM THỬ' : ''}</p>
        </div>`;
}

function onPromptClick(e) {
    const act = /** @type {HTMLElement} */ (e.target).closest('[data-act]')?.getAttribute('data-act');
    const card = $('fx-prompt');
    if (!act || !card) return;
    if (act === 'expand') { delete card.dataset.min; sessionStorage.setItem('thk-prompt', 'open'); }
    if (act === 'min') { card.dataset.min = '1'; sessionStorage.setItem('thk-prompt', 'min'); }
    if (act === 'toggle') { state.enabled = !state.enabled; localStorage.setItem('thk-fx', state.enabled ? 'on' : 'off'); update(); }
    if (act === 'calendar') { card.dataset.min = '1'; if (window.showTab) window.showTab('calendar-section'); else document.getElementById('calendar-section')?.scrollIntoView({ block: 'start' }); }
}

// ─── developer preview panel (?fx-preview or #fx-preview) ──────────────────
function renderPreviewPanel(exp) {
    let panel = $('fx-preview');
    if (!panel) {
        panel = document.createElement('aside'); panel.id = 'fx-preview'; panel.className = 'fx-preview';
        const festivalOpts = [...new Set([...FESTIVALS.map(f => f.id), ...Object.keys(ANIMATIONS)])];
        const sel = (name, opts) => `<label>${name}<select data-pv="${name}"><option value="">auto</option>${opts.map(o => `<option${state.preview[name] === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label>`;
        panel.innerHTML = `<p><b>FX preview</b> <span>(không đổi dữ liệu thật)</span></p>
            ${sel('weather', ['sunny', 'cloudy', 'overcast', 'rain', 'heavy-rain', 'thunderstorm', 'snow', 'heavy-snow', 'blizzard', 'fog', 'wind'])}
            ${sel('festival', ['none', ...festivalOpts])}
            ${sel('season', ['spring', 'summer', 'autumn', 'winter'])}
            ${sel('time', ['dawn', 'day', 'dusk', 'night'])}
            <label>device<select data-pv="device"><option value="">auto</option><option>desktop</option><option>tablet</option><option>mobile</option><option>low</option></select></label>
            <label>intensity<input type="range" min="0" max="1" step="0.05" value="1" data-pv="intensity"></label>
            <pre data-out></pre>`;
        panel.addEventListener('input', e => {
            const el = /** @type {HTMLInputElement} */ (e.target), k = el.dataset.pv;
            if (k === 'intensity') state.previewIntensity = +el.value;
            else if (k === 'device') state.previewProfile = el.value;
            else if (k) { if (el.value) state.preview[k] = el.value; else delete state.preview[k]; }
            update();
        });
        document.body.append(panel);
    }
    const out = panel.querySelector('[data-out]');
    if (out) out.textContent = `${exp.primaryTheme} | ${exp.weatherTheme} | ${exp.seasonalTheme} | ${exp.timeTheme} | ${profile().kind}\n` + exp.effects.map(e => `${e.id.padEnd(16)} ${e.type.padEnd(8)} i=${e.intensity.toFixed(2)} n=${e.particles} p=${e.priority}`).join('\n');
}

// ─── season tabs: browsing a season previews its ambience ──────────────────
function hookSeasonTabs(detected) {
    const w = /** @type {any} */ (window), original = w.switchSeason;
    if (typeof original !== 'function') return;
    original(detected);                          // open the tab for today's real season
    w.switchSeason = key => { original(key); state.browsingSeason = key === detected ? null : key; update(); };
}

// ─── boot ──────────────────────────────────────────────────────────────────
if (config.enabled) {
    const w = /** @type {any} */ (window);
    current = compute();
    hookSeasonTabs(current.seasonalTheme);
    if (w.__kyotoWeather) fromOpenMeteo(w.__kyotoWeather);
    addEventListener('kyoto-weather', e => fromOpenMeteo(/** @type {CustomEvent} */ (e).detail));
    update();
    (w.requestIdleCallback || (f => setTimeout(f, 300)))(() => loadSeasonalData());
    // time of day and festival phases move on their own: re-evaluate every 5 minutes while visible
    setInterval(() => { if (!document.hidden) update(); }, 5 * 60 * 1000);
    let lastW = innerWidth;
    addEventListener('resize', () => { if (Math.abs(innerWidth - lastW) > 120) { lastW = innerWidth; update(); } }, { passive: true });
}

Object.assign(THK, { experienceData, onExperienceData });
})();
