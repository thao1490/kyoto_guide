// Dynamic experience engine: pure functions, no DOM.
// detectors (weather, forecast, festivals, season, time) → candidates → composer → effects
// Classic script (not an ES module) so the page also works when opened from disk (file://).
(() => {
const THK = (window.THK ||= {});
const { DEFAULT_RAMP, ANIMATIONS, EFFECT_PRESETS, SEASON_CALENDARS, SEKKI, SEASON_EFFECTS, MCP_FESTIVAL_ANIMATION, JP_HOLIDAYS } = THK;


/**
 * @typedef {import('./config.js').FestivalConfig} FestivalConfig
 * @typedef {import('./config.js').DateRule} DateRule
 * @typedef {import('./config.js').EffectSpec} EffectSpec
 *
 * @typedef {Object} WeatherSnapshot   current conditions
 * @property {number} code             WMO weather code
 * @property {number} temperature      °C
 * @property {number} cloudCover       %
 * @property {number} precipitation    mm in the last hour
 * @property {number} windSpeed        km/h
 * @property {number} windDirection    degrees, direction the wind comes FROM
 *
 * @typedef {{time:string, code:number, precipitationProbability:number, precipitation:number, cloudCover:number}} HourlyPoint  local time YYYY-MM-DDTHH:mm
 * @typedef {{date:string, code:number, tMax:number, tMin:number, precipitationProbability:number, windMax:number, sunrise?:string, sunset?:string}} DailyPoint
 * @typedef {{hourly: HourlyPoint[], daily: DailyPoint[]}} Forecast
 *
 * @typedef {{start:string, end:string}} DateWindow   ISO dates, inclusive
 * @typedef {{sakura?: DateWindow|null, koyo?: DateWindow|null}} SeasonalForecasts
 *
 * @typedef {Object} ActiveEvent
 * @property {string} id
 * @property {string} name
 * @property {string} icon
 * @property {string} animationId
 * @property {'upcoming'|'active'|'ended'} phase
 * @property {'later'|'in-7-days'|'in-3-days'|'tomorrow'|'today'|'in-progress'|'just-ended'|'fading'} timing
 * @property {number} daysUntil       negative once started
 * @property {number} intensity       0-1, what the effects use
 * @property {DateWindow} window
 * @property {string} category
 * @property {string} [url]
 *
 * @typedef {Object} Effect
 * @property {string} id
 * @property {'warning'|'festival'|'weather'|'forecast'|'season'|'time'} type
 * @property {'back'|'front'} layer
 * @property {number} intensity
 * @property {number} opacity
 * @property {number} speed
 * @property {number} priority        0-100
 * @property {number} zIndex
 * @property {GlobalCompositeOperation} blend
 * @property {number} particles       particle budget assigned to this effect
 * @property {Record<string, string|number|boolean|string[]>} params
 *
 * @typedef {Object} Experience
 * @property {string} primaryTheme
 * @property {string} weatherTheme
 * @property {string} seasonalTheme
 * @property {string} timeTheme
 * @property {ActiveEvent[]} activeEvents
 * @property {Effect[]} effects
 * @property {{label:string, kanji:string}|null} sekki
 * @property {Array<{id:string, level:'critical'|'advisory', text:string}>} warnings
 * @property {Array<{kind:string, inHours?:number, when:string, text:string}>} upcomingWeather
 * @property {{x:number, strength:number}} wind
 * @property {number} daylight        0 night … 1 noon
 * @property {number} moonPhase       0 new … 0.5 full … 1
 * @property {{localDate:string, localTime:string, timezone:string}} clock
 */

const DAY = 86400000;

// ─── dates & clock ──────────────────────────────────────────────────────────

/** Wall-clock parts of `date` in `timezone` (never the visitor's or the server's zone). */
function zonedClock(date, timezone) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(date).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
    return { year: +p.year, month: +p.month, day: +p.day, minutes: +p.hour * 60 + +p.minute, iso: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
/** @param {string} iso YYYY-MM-DD */
const dayNumber = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY;
/** @param {number} n */
const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
/** @param {number} y @param {string} mmdd */
const at = (y, mmdd) => `${y}-${mmdd}`;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Gregorian Easter (anonymous algorithm). @param {number} y */
function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** n-th weekday (0=Sun … 6=Sat) of a month; n=-1 is the last one. */
function nthWeekday(y, month, weekday, n) {
    if (n > 0) {
        const first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay();
        return Date.UTC(y, month - 1, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7) / DAY;
    }
    const lastDay = new Date(Date.UTC(y, month, 0));
    return lastDay.getTime() / DAY - ((lastDay.getUTCDay() - weekday + 7) % 7);
}

/**
 * Occurrence of a date rule in a given year, or null when that year has no reliable date.
 * @param {DateRule} rule @param {number} y @param {SeasonalForecasts} forecasts @returns {DateWindow|null}
 */
function occurrence(rule, y, forecasts = {}) {
    switch (rule.type) {
        case 'fixed': case 'approx': case 'season': {
            const wraps = rule.end < rule.start;
            return { start: at(y, rule.start), end: at(wraps ? y + 1 : y, rule.end) };
        }
        case 'weekday': {
            const s = nthWeekday(y, rule.month, rule.weekday, rule.n);
            return { start: isoOf(s), end: isoOf(s + Math.max(1, rule.days) - 1) };
        }
        case 'nearest-weekend': {
            const target = dayNumber(at(y, rule.date)), dow = new Date(target * DAY).getUTCDay();
            const fwd = 6 - dow, sat = target + (fwd > 3 ? fwd - 7 : fwd);   // nearest Saturday
            return { start: isoOf(sat), end: isoOf(sat + Math.max(1, rule.days) - 1) };
        }
        case 'table': {
            const mmdd = rule.dates[String(y)] || rule.fallback;
            if (!mmdd) return null;
            const s = dayNumber(at(y, mmdd));
            return { start: isoOf(s), end: isoOf(s + (rule.days || 1) - 1) };
        }
        case 'easter': {
            const s = dayNumber(easter(y)) + (rule.offset || 0);
            return { start: isoOf(s), end: isoOf(s + (rule.days || 1) - 1) };
        }
        case 'forecast': {
            const w = forecasts[rule.source];
            return w && +w.start.slice(0, 4) === y ? w : null;   // forecast belongs to one specific year only
        }
        default: return null;  // 'several': no exact dates, never animated
    }
}

/** Ramp intensity for the lead-in: linear between [daysBefore, intensity] points. */
function rampAt(ramp, days) {
    const pts = [...ramp].sort((a, b) => b[0] - a[0]);
    if (days > pts[0][0]) return 0;
    for (let i = 0; i < pts.length - 1; i++) {
        const [d0, v0] = pts[i], [d1, v1] = pts[i + 1];
        if (days <= d0 && days >= d1) return v0 + (v1 - v0) * ((d0 - days) / (d0 - d1 || 1));
    }
    return pts[pts.length - 1][1];
}

// ─── festival detector ─────────────────────────────────────────────────────

/**
 * Turn the MCP festival resource (japan-seasons://festivals) into registry entries for the configured prefectures.
 * @param {{spots?: Array<{id:string, type:string, name:string, nameJa?:string, prefecture:string, when?:DateRule, url?:string, summary?:string, place?:string}>}} resource
 * @param {string[]} prefectures @returns {FestivalConfig[]}
 */
function festivalsFromMcp(resource, prefectures) {
    const m = MCP_FESTIVAL_ANIMATION;
    return (resource?.spots || [])
        .filter(f => prefectures.includes(f.prefecture) && f.when && f.when.type !== 'several')
        .map(f => ({
            id: 'mcp-' + f.id, name: f.nameJa ? `${f.name} (${f.nameJa})` : f.name, icon: m.icons[f.type] || '🏮',
            region: ['JP-Kyoto'], category: /** @type {const} */ ('mcp'), when: f.when, url: f.url,
            note: f.summary, place: f.place,
            animationId: m.byName.find(([re]) => re.test(f.name))?.[1] || m.byType[f.type] || 'lanterns',
            preparationDays: m.preparationDays, fadeOutDays: m.fadeOutDays, priority: m.priority, enabled: true,
        }));
}

/**
 * Events in progress, starting soon, or just ended, with their lead-in / fade-out intensity.
 * @param {FestivalConfig[]} festivals @param {string} today ISO local date
 * @param {{lookAheadDays:number, regions:string[], disabled:string[]}} opts @param {SeasonalForecasts} forecasts
 * @returns {ActiveEvent[]}
 */
function detectFestivals(festivals, today, opts, forecasts) {
    const t = dayNumber(today), y = +today.slice(0, 4);
    /** @type {ActiveEvent[]} */ const out = [];
    for (const f of festivals) {
        if (!f.enabled || opts.disabled.includes(f.id) || !f.region.some(r => opts.regions.includes(r))) continue;
        let best = null;
        for (const yy of [y - 1, y, y + 1]) {
            const w = occurrence(f.when, yy, forecasts);
            if (!w) continue;
            const s = dayNumber(w.start), e = dayNumber(w.end), daysUntil = s - t, daysSince = t - e;
            let phase, intensity, timing;
            if (daysUntil <= 0 && daysSince <= 0) { phase = 'active'; intensity = 1; timing = daysUntil === 0 ? 'today' : 'in-progress'; }
            else if (daysUntil > 0 && daysUntil <= Math.max(opts.lookAheadDays, f.preparationDays)) {
                phase = 'upcoming';
                intensity = daysUntil <= f.preparationDays ? rampAt(f.ramp || DEFAULT_RAMP, daysUntil) : 0;
                timing = daysUntil === 1 ? 'tomorrow' : daysUntil <= 3 ? 'in-3-days' : daysUntil <= 7 ? 'in-7-days' : 'later';
            } else if (daysSince > 0 && daysSince <= f.fadeOutDays) {
                phase = 'ended'; intensity = 1 - daysSince / (f.fadeOutDays + 1); timing = daysSince === 1 ? 'just-ended' : 'fading';
            } else continue;
            const ev = { id: f.id, name: f.name, icon: f.icon || '✨', animationId: f.animationId, phase, timing, daysUntil, intensity, window: w, category: f.category, url: f.url, priority: f.priority };
            if (!best || Math.abs(daysUntil) < Math.abs(best.daysUntil) || phase === 'active') best = ev;
        }
        if (best) out.push(best);
    }
    const order = { active: 0, upcoming: 1, ended: 2 };
    return out.sort((a, b) => order[a.phase] - order[b.phase] || b.priority - a.priority || a.daysUntil - b.daysUntil);
}

/**
 * Japanese national holidays of a year, with substitute holidays (a holiday on Sunday moves to the next
 * non-holiday day) and citizens' holidays (a weekday between two holidays).
 * Years whose equinox is not in the table simply lack that day.
 * @param {number} y @returns {Array<{date:string, name:string, nameJa:string, id:string}>}
 */
function japaneseHolidays(y) {
    const map = new Map();
    for (const h of JP_HOLIDAYS) { const w = occurrence(h.when, y); if (w) map.set(w.start, { date: w.start, name: h.name, nameJa: h.nameJa, id: h.id }); }
    const dow = iso => new Date(dayNumber(iso) * DAY).getUTCDay();
    for (const d of [...map.keys()].sort()) {
        const n = dayNumber(d);
        if (map.has(isoOf(n + 2)) && !map.has(isoOf(n + 1)) && dow(isoOf(n + 1)) !== 0)
            map.set(isoOf(n + 1), { date: isoOf(n + 1), name: 'Ngày nghỉ quốc dân', nameJa: '国民の休日', id: 'kokumin-' + isoOf(n + 1) });
    }
    for (const d of [...map.keys()].sort()) {
        if (dow(d) !== 0) continue;
        let n = dayNumber(d) + 1; while (map.has(isoOf(n))) n++;
        map.set(isoOf(n), { date: isoOf(n), name: 'Nghỉ bù', nameJa: '振替休日', id: 'furikae-' + isoOf(n) });
    }
    return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// ─── weather detector ──────────────────────────────────────────────────────

const RAIN = c => (c >= 51 && c <= 67) || (c >= 80 && c <= 82);
const SNOW = c => (c >= 71 && c <= 77) || c === 85 || c === 86;
const STORM = c => c >= 95;

/** @param {WeatherSnapshot} w */
function classifyWeather(w) {
    const c = w.code, mm = w.precipitation || 0;
    if (STORM(c)) return { theme: 'thunderstorm', intensity: clamp(0.8 + mm / 30) };
    if (SNOW(c)) {
        const base = c === 75 || c === 86 ? 0.85 : c === 73 ? 0.6 : 0.35;
        if (w.windSpeed >= 40) return { theme: 'blizzard', intensity: 1 };
        return { theme: base >= 0.8 ? 'heavy-snow' : 'snow', intensity: clamp(Math.max(base, mm / 4)) };
    }
    if (RAIN(c)) {
        if (c <= 57) return { theme: 'drizzle', intensity: clamp(Math.max(0.2, mm / 2), 0, 0.35) };
        const base = c === 65 || c === 82 ? 0.85 : c === 63 || c === 81 ? 0.55 : 0.3;
        const i = clamp(Math.max(base, mm / 8));
        return { theme: i >= 0.8 ? 'heavy-rain' : 'rain', intensity: i };
    }
    if (c === 45 || c === 48) return { theme: 'fog', intensity: 0.8 };
    if (c === 3 || w.cloudCover >= 85) return { theme: 'overcast', intensity: clamp(w.cloudCover / 100, 0.7) };
    if (c === 2 || w.cloudCover >= 35) return { theme: 'cloudy', intensity: clamp(w.cloudCover / 100, 0.35) };
    return { theme: 'clear', intensity: 1 };
}

/** @param {WeatherSnapshot} w */
function weatherWarnings(w) {
    /** @type {Array<{id:string, level:'critical'|'advisory', text:string}>} */ const out = [];
    if (STORM(w.code)) out.push({ id: 'storm', level: 'critical', text: 'Đang có dông, hạn chế ra ngoài và tránh khu vực trống trải.' });
    if (w.windSpeed >= 60) out.push({ id: 'strong-wind', level: 'critical', text: `Gió rất mạnh (${Math.round(w.windSpeed)} km/h).` });
    else if (w.windSpeed >= 40) out.push({ id: 'wind', level: 'advisory', text: `Gió mạnh (${Math.round(w.windSpeed)} km/h), cẩn thận ô dù.` });
    if (w.precipitation >= 20) out.push({ id: 'heavy-rain', level: 'critical', text: `Mưa rất to (${w.precipitation} mm/giờ).` });
    else if (w.precipitation >= 8) out.push({ id: 'heavy-rain', level: 'advisory', text: `Mưa to (${w.precipitation} mm/giờ).` });
    if (w.temperature >= 35) out.push({ id: 'heat', level: 'advisory', text: `Nắng nóng ${Math.round(w.temperature)}°C, uống đủ nước và tránh nắng trưa.` });
    if (w.temperature <= -3) out.push({ id: 'cold', level: 'advisory', text: `Rét đậm ${Math.round(w.temperature)}°C, đường có thể đóng băng.` });
    return out;
}

/** Upcoming changes from the forecast. Never presented as current weather. @param {WeatherSnapshot} now @param {Forecast} f @param {string} localNow YYYY-MM-DDTHH:mm @param {number} hours */
function upcomingWeather(now, f, localNow, hours) {
    /** @type {Array<{kind:string, inHours?:number, when:string, text:string}>} */ const out = [];
    const wetNow = RAIN(now.code) || SNOW(now.code) || STORM(now.code);
    const hourKey = localNow.slice(0, 13);
    const idx = f.hourly.findIndex(h => h.time.slice(0, 13) === hourKey);
    if (idx >= 0) {
        for (let k = 1; k <= hours; k++) {
            const h = f.hourly[idx + k];
            if (!h) break;
            const kind = STORM(h.code) ? 'storm' : SNOW(h.code) ? 'snow' : RAIN(h.code) || h.precipitationProbability >= 60 ? 'rain' : null;
            if (kind && !wetNow) { out.push({ kind, inHours: k, when: 'soon', text: `${kind === 'snow' ? 'Tuyết' : kind === 'storm' ? 'Dông' : 'Mưa'} có thể bắt đầu trong khoảng ${k} giờ tới (${h.precipitationProbability}%).` }); break; }
            if (!kind && wetNow && k === hours && h.precipitationProbability < 30) out.push({ kind: 'clearing', inHours: k, when: 'soon', text: 'Trời có thể tạnh trong vài giờ tới.' });
        }
    }
    const tomorrow = f.daily[1];
    if (tomorrow) {
        const kind = STORM(tomorrow.code) ? 'storm' : SNOW(tomorrow.code) ? 'snow' : RAIN(tomorrow.code) ? 'rain' : tomorrow.code <= 1 ? 'clear' : 'cloudy';
        const label = { storm: 'có dông', snow: 'có tuyết', rain: 'có mưa', clear: 'nắng đẹp', cloudy: 'nhiều mây' }[kind];
        out.push({ kind, when: 'tomorrow', text: `Ngày mai ${label}, ${Math.round(tomorrow.tMin)}–${Math.round(tomorrow.tMax)}°C, khả năng mưa ${tomorrow.precipitationProbability}%.` });
    }
    return out;
}

// ─── season & time detectors ───────────────────────────────────────────────

/** @param {{month:number, day:number}} clock @param {string} calendar */
function detectSeason(clock, calendar) {
    const cal = SEASON_CALENDARS[calendar] || SEASON_CALENDARS.JP;
    const theme = /** @type {import('./config.js').SeasonTheme} */ (cal.months[clock.month]);
    let sekki = null;
    if (cal.sekki) {
        const mmdd = `${String(clock.month).padStart(2, '0')}-${String(clock.day).padStart(2, '0')}`;
        const cur = [...SEKKI].reverse().find(([d]) => d <= mmdd) || SEKKI[SEKKI.length - 1];
        sekki = { kanji: cur[1], label: cur[2] };
    }
    return { theme, sekki, firefliesMonth: (cal.firefliesMonths || []).includes(clock.month) };
}

/** @param {string|undefined} iso local YYYY-MM-DDTHH:mm @param {number} fallback minutes */
const minutesOf = (iso, fallback) => iso && iso.length >= 16 ? +iso.slice(11, 13) * 60 + +iso.slice(14, 16) : fallback;

/** @param {number} minutes local minutes since midnight @param {DailyPoint|undefined} today */
function detectTimeOfDay(minutes, today) {
    const sr = minutesOf(today?.sunrise, 6 * 60 + 45), ss = minutesOf(today?.sunset, 17 * 60);
    /** @type {import('./config.js').TimeTheme} */
    const theme = minutes >= sr - 40 && minutes < sr + 50 ? 'dawn' : minutes >= ss - 50 && minutes < ss + 35 ? 'dusk' : minutes >= sr && minutes < ss ? 'day' : 'night';
    const noon = (sr + ss) / 2, half = (ss - sr) / 2;
    const daylight = minutes < sr - 40 || minutes > ss + 40 ? 0 : clamp(Math.cos(((minutes - noon) / (half + 40)) * (Math.PI / 2)));
    return { theme, daylight };
}

/** 0 new moon … 0.5 full … 1. @param {Date} date */
function moonPhase(date) {
    const synodic = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14) / DAY;
    return (((date.getTime() / DAY - ref) % synodic) + synodic) % synodic / synodic;
}

// ─── composer ──────────────────────────────────────────────────────────────

const TIER = { warning: 1000, festival: 800, upcoming: 600, weather: 400, forecast: 350, season: 200, time: 100 };

/**
 * @param {Object} input
 * @param {WeatherSnapshot|null} input.weather
 * @param {Forecast|null} input.forecast
 * @param {{country:string, timezone:string, name:string}} input.location
 * @param {Date} input.currentDate
 * @param {string} input.timezone
 * @param {FestivalConfig[]} input.festivals          registry + MCP festivals
 * @param {SeasonalForecasts} [input.seasonalForecasts]
 * @param {{intensity?:number, particleLimit:number, reducedMotion?:boolean}} input.preferences
 * @param {ReturnType<import('./config.js').resolveConfig>} input.config
 * @param {{weather?:string, festival?:string, season?:string, time?:string}} [input.preview]  developer overrides
 * @returns {Experience}
 */
function getDynamicExperience({ weather, forecast, location, currentDate, timezone, festivals, seasonalForecasts = {}, preferences, config, preview = {} }) {
    const clock = zonedClock(currentDate, timezone || location.timezone);
    const fc = forecast || { hourly: [], daily: [] };

    // detectors
    const season = detectSeason(clock, config.seasons.calendar);
    const tod = detectTimeOfDay(clock.minutes, fc.daily[0]);
    let timeTheme = /** @type {string} */ (preview.time || tod.theme);
    const daylight = preview.time ? { dawn: 0.35, day: 1, dusk: 0.3, night: 0 }[preview.time] ?? tod.daylight : tod.daylight;
    const seasonalTheme = preview.season || season.theme;
    const isNight = timeTheme === 'night';

    const w = weather && config.weather.enabled ? weather : null;
    // no weather data yet (offline, API down): show no weather at all rather than invent sunshine; the season still animates
    const wx = preview.weather ? previewWeather(preview.weather) : w ? classifyWeather(w) : { theme: 'unknown', intensity: 0 };
    const wind = { x: 0, strength: 0 };
    const windKmh = preview.weather === 'wind' || preview.weather === 'blizzard' ? 45 : w?.windSpeed || 0;
    if (windKmh) {
        const dir = preview.weather ? 250 : w.windDirection;
        wind.x = -Math.sin((dir * Math.PI) / 180) * clamp(windKmh / 50);   // FROM-direction → screen drift
        wind.strength = clamp((windKmh - 15) / 40);
    }
    const warnings = preview.weather ? [] : w ? weatherWarnings(w) : [];
    const upcoming = !preview.weather && w && fc.hourly.length ? upcomingWeather(w, fc, `${clock.iso}T${clock.time}`, config.weather.forecastHours) : [];

    // a previewed festival replaces the real calendar ('none' previews no festival at all)
    const events = preview.festival ? [] : config.festivals.enabled ? detectFestivals(festivals, clock.iso, config.festivals, seasonalForecasts) : [];
    if (preview.festival && preview.festival !== 'none') {
        const f = festivals.find(x => x.id === preview.festival || x.animationId === preview.festival);
        events.unshift({ id: f?.id || preview.festival, name: f?.name || preview.festival, icon: f?.icon || '✨', animationId: f?.animationId || preview.festival, phase: 'active', timing: 'today', daysUntil: 0, intensity: 1, window: { start: clock.iso, end: clock.iso }, category: 'preview', priority: 100 });
    }

    // candidates
    /** @type {Array<{id:string, type:Effect['type'], intensity:number, rank:number, params:Effect['params']}>} */
    const cand = [];
    const add = (/** @type {EffectSpec} */ spec, /** @type {Effect['type']} */ type, scale, rank) => {
        if (!EFFECT_PRESETS[spec.id]) return;
        cand.push({ id: spec.id, type, intensity: clamp((spec.intensity ?? 1) * scale), rank, params: { ...(spec.params || {}) } });
    };

    add({ id: 'sky', params: { weather: wx.theme, time: timeTheme, season: seasonalTheme } }, 'time', 1, TIER.time);

    const wi = config.weather.intensity, theme = wx.theme;
    for (const spec of weatherEffects(theme, wx.intensity, w, windKmh, timeTheme)) add(spec, 'weather', wi, TIER.weather);
    for (const u of upcoming) {
        if (u.when === 'soon' && u.kind !== 'clearing') add({ id: 'clouds', intensity: 0.35 + 0.4 * (1 - (u.inHours || 1) / (config.weather.forecastHours + 1)), params: { incoming: true } }, 'forecast', wi, TIER.forecast);
        if (u.when === 'tomorrow' && u.kind === 'snow') add({ id: 'snow-deco', intensity: 0.3 }, 'forecast', wi, TIER.forecast);
    }
    for (const wn of warnings) if (wn.level === 'critical') add({ id: 'tint', params: { color: '#2B3440' }, intensity: 0.5 }, 'warning', 1, TIER.warning);

    for (const ev of events) {
        if (ev.intensity <= 0) continue;
        const rank = (ev.phase === 'active' ? TIER.festival : TIER.upcoming) + (ev.priority || 50);
        for (const spec of ANIMATIONS[ev.animationId] || []) add({ ...spec, params: { ...(spec.params || {}), event: ev.id } }, 'festival', ev.intensity * config.festivals.intensity, rank);
    }

    if (config.seasons.enabled) {
        const set = SEASON_EFFECTS[seasonalTheme]?.[isNight ? 'night' : 'day'] || [];
        for (const spec of set) {
            if (spec.id === 'fireflies' && !season.firefliesMonth && !preview.season) continue;
            add(spec, 'season', config.seasons.intensity, TIER.season);
        }
    }

    if (config.timeOfDay.enabled && isNight) {
        add({ id: 'stars' }, 'time', 0.8, TIER.time);
        const ph = moonPhase(currentDate);
        if (ph > 0.12 && ph < 0.88) add({ id: 'moon', params: { phase: ph } }, 'time', 0.8, TIER.time);
    }

    // merge by id: strongest intensity wins, highest rank keeps its params, rank is the max
    /** @type {Map<string, typeof cand[number]>} */ const merged = new Map();
    for (const c of cand) {
        const m = merged.get(c.id);
        if (!m) { merged.set(c.id, { ...c }); continue; }
        if (c.rank > m.rank) { m.params = { ...m.params, ...c.params }; m.type = c.type; m.rank = c.rank; }
        else m.params = { ...c.params, ...m.params };
        m.intensity = Math.max(m.intensity, c.intensity);
    }

    resolveConflicts(merged, { theme, intensity: wx.intensity, timeTheme, critical: warnings.some(x => x.level === 'critical'), cloudCover: w?.cloudCover ?? 20, preview: !!preview.weather });

    const globalScale = clamp(preferences.intensity ?? 1);
    const effects = allocate([...merged.values()].filter(c => c.intensity > 0.02), preferences.particleLimit, globalScale, wind, theme);

    const lead = events.find(e => e.phase === 'active' && e.intensity > 0) || (warnings.some(x => x.level === 'critical') ? { animationId: 'warning' } : null)
        || events.find(e => e.phase === 'upcoming' && e.intensity >= 0.4);
    return {
        primaryTheme: lead?.animationId || (theme !== 'clear' ? theme : seasonalTheme),
        weatherTheme: theme, seasonalTheme, timeTheme,
        activeEvents: events, effects, sekki: season.sekki, warnings, upcomingWeather: upcoming, wind, daylight,
        moonPhase: moonPhase(currentDate),
        clock: { localDate: clock.iso, localTime: clock.time, timezone: timezone || location.timezone },
    };
}

/** @param {string} theme @param {number} k @param {WeatherSnapshot|null} w @param {number} windKmh @param {string} time @returns {EffectSpec[]} */
function weatherEffects(theme, k, w, windKmh, time) {
    const cloud = (w?.cloudCover ?? 20) / 100;
    const golden = time === 'dawn' || time === 'dusk';
    /** @type {EffectSpec[]} */ const out = [];
    switch (theme) {
        case 'clear':
            out.push({ id: 'sun-rays', intensity: 0.75, params: { golden } }, { id: 'light-motes', intensity: 0.6 });
            if (cloud > 0.08) out.push({ id: 'clouds', intensity: clamp(cloud * 1.2, 0.12, 0.35) });
            if ((w?.temperature ?? 0) >= 33) out.push({ id: 'heat-shimmer', intensity: clamp(((w?.temperature ?? 33) - 31) / 6) });
            break;
        case 'cloudy':
            out.push({ id: 'clouds', intensity: clamp(cloud, 0.4, 0.7) });
            if (cloud < 0.6) out.push({ id: 'sun-rays', intensity: 0.3, params: { golden } });
            break;
        case 'overcast': out.push({ id: 'clouds', intensity: 1, params: { overcast: true } }); break;
        case 'fog': out.push({ id: 'fog', intensity: 0.85 }, { id: 'clouds', intensity: 0.45, params: { overcast: true } }); break;
        case 'drizzle': out.push({ id: 'rain', intensity: 0.22, params: { drizzle: true } }, { id: 'clouds', intensity: 0.8, params: { overcast: true } }); break;
        case 'rain': out.push({ id: 'rain', intensity: k }, { id: 'clouds', intensity: 0.9, params: { overcast: true } }, { id: 'fog', intensity: 0.2, params: { low: true } }); break;
        case 'heavy-rain': out.push({ id: 'rain', intensity: 1, params: { heavy: true } }, { id: 'clouds', intensity: 1, params: { overcast: true } }, { id: 'fog', intensity: 0.4, params: { low: true } }); break;
        case 'thunderstorm': out.push({ id: 'rain', intensity: 1, params: { heavy: true } }, { id: 'lightning', intensity: 0.7 }, { id: 'clouds', intensity: 1, params: { overcast: true, storm: true } }); break;
        case 'snow': case 'heavy-snow': out.push({ id: 'snow', intensity: k }, { id: 'clouds', intensity: 0.7, params: { overcast: true } }); break;
        case 'blizzard': out.push({ id: 'snow', intensity: 1, params: { blizzard: true } }, { id: 'fog', intensity: 0.45 }, { id: 'clouds', intensity: 1, params: { overcast: true } }); break;
    }
    if (windKmh >= 25 && theme !== 'blizzard') out.push({ id: 'wind-gusts', intensity: clamp((windKmh - 20) / 35) });
    return out;
}

/** @param {string} p */
function previewWeather(p) {
    const map = { sunny: ['clear', 1], clear: ['clear', 1], cloudy: ['cloudy', 0.5], overcast: ['overcast', 0.9], rain: ['rain', 0.55], 'heavy-rain': ['heavy-rain', 1], thunderstorm: ['thunderstorm', 1], snow: ['snow', 0.55], 'heavy-snow': ['heavy-snow', 0.9], blizzard: ['blizzard', 1], fog: ['fog', 0.8], wind: ['cloudy', 0.4] };
    const [theme, intensity] = map[p] || ['clear', 1];
    return { theme, intensity };
}

/**
 * Visual conflict rules. Compatible effects coexist; incompatible ones are dimmed or dropped.
 * @param {Map<string, {id:string, intensity:number, rank:number, params:Record<string, any>, type:string}>} m
 */
function resolveConflicts(m, { theme, intensity, timeTheme, critical, cloudCover }) {
    const del = id => m.delete(id), scale = (id, k) => { const e = m.get(id); if (e) e.intensity *= k; };
    const wet = ['drizzle', 'rain', 'heavy-rain', 'thunderstorm'].includes(theme);
    const snowy = ['snow', 'heavy-snow', 'blizzard'].includes(theme);
    const dull = wet || snowy || theme === 'overcast' || theme === 'fog';
    const isNight = timeTheme === 'night', isDay = timeTheme === 'day';

    if (dull) { del('sun-rays'); del('light-motes'); del('heat-shimmer'); }
    // sky objects: hidden by cloud, but a festival moon (Tsukimi) stays, veiled
    for (const id of ['stars', 'moon']) {
        const e = m.get(id); if (!e) continue;
        if (dull || cloudCover > 75) { if (e.params.force) { e.params.veiled = true; e.intensity *= 0.55; } else del(id); }
    }
    if (wet) {
        for (const id of ['sakura-petals', 'spring-petals', 'autumn-leaves', 'green-leaves']) { scale(id, 0.75); const e = m.get(id); if (e) e.params.wet = true; }
        del('fireflies'); del('light-motes'); scale('sparkles', 0.6); scale('lanterns', 0.7); scale('star-glints', 0.5);
        if (intensity > 0.5) { del('confetti'); scale('fireworks', 0.4); }
        if (theme === 'thunderstorm') del('fireworks');
    }
    if (snowy || wet) del('snow-deco');   // real snow replaces decorative flakes; decorative snow in the rain would misstate the weather
    if (m.has('sakura-petals')) del('spring-petals');
    if (m.has('autumn-leaves') && m.get('autumn-leaves').intensity > 0.5) del('green-leaves');

    // time of day gates
    for (const e of [...m.values()]) {
        const p = EFFECT_PRESETS[e.id];
        if (p.nightOnly && !isNight) { if (e.params.force) e.intensity *= timeTheme === 'dusk' ? 0.8 : 0.3; else if (timeTheme === 'dusk') e.intensity *= 0.5; else del(e.id); }
        if (p.dayOnly && isNight) del(e.id);
        if (p.nightFavored && isDay) e.intensity *= 0.35;
    }
    // critical weather: decoration steps back so the warning reads clearly
    if (critical) {
        del('confetti'); del('fireworks');
        for (const e of m.values()) if (e.type === 'festival' || e.type === 'season') e.intensity = Math.min(e.intensity, 0.45);
    }
}

/** Opacity, speed, z-order and particle budget per effect. Higher priority claims particles first. */
function allocate(list, limit, globalScale, wind, theme) {
    list.sort((a, b) => b.rank - a.rank);
    let left = Math.max(0, limit);
    // precipitation that is really falling has its own budget (one batched draw call), so festivals never starve it
    const reserved = new Map();
    for (const c of list) if (EFFECT_PRESETS[c.id].family === 'precip')
        reserved.set(c.id, Math.round(EFFECT_PRESETS[c.id].count * clamp(c.intensity * globalScale) * clamp(limit / 100, 0.35, 1.2)));
    const heavy = theme === 'heavy-rain' || theme === 'thunderstorm' || theme === 'blizzard';
    return list.map((c, i) => {
        const p = EFFECT_PRESETS[c.id];
        const intensity = clamp(c.intensity * globalScale);
        let particles = 0;
        if (p.layer === 'back') { if (p.count) particles = Math.max(1, Math.round(p.count * intensity * clamp(limit / 100, 0.5, 1))); }
        else if (reserved.has(c.id)) particles = Math.max(2, reserved.get(c.id));
        else if (p.count) {
            const want = Math.max(2, Math.round(p.count * intensity));
            particles = Math.min(want, Math.max(left, c.rank >= TIER.upcoming ? 3 : 0));
            left = Math.max(0, left - particles);
        }
        const speed = (c.id === 'rain' || c.id === 'snow') && heavy ? 1.35 : 1 + wind.strength * 0.5;
        return /** @type {Effect} */ ({
            id: c.id, type: c.type, layer: p.layer, intensity,
            opacity: p.layer === 'back' ? intensity : clamp(0.3 + intensity * 0.55, 0, 0.85),
            speed, priority: Math.round(c.rank / 11), zIndex: (p.layer === 'back' ? 0 : 100) + (list.length - i),
            blend: c.id === 'sparkles' || c.id === 'fireflies' || c.id === 'lanterns' || c.id === 'embers' ? 'lighter' : 'source-over',
            particles, params: c.params,
        });
    }).filter(e => !EFFECT_PRESETS[e.id].count || e.particles > 0);
}

Object.assign(THK, { zonedClock, dayNumber, easter, occurrence, festivalsFromMcp, detectFestivals, japaneseHolidays, classifyWeather, weatherWarnings, upcomingWeather, detectSeason, detectTimeOfDay, moonPhase, getDynamicExperience });
})();
