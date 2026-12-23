// Central configuration + registries for the dynamic weather / festival / season experience.
// Everything here is data: the engine and renderer never hard-code a festival or a region.
// Override any value from the page before the module loads:
//   <script>window.THK_EXPERIENCE_CONFIG = { festivals: { disabled: ['halloween'] } };</script>
// Classic script (not an ES module) so the page also works when opened from disk (file://).
(() => {
const THK = (window.THK ||= {});

/**
 * @typedef {'clear'|'cloudy'|'overcast'|'fog'|'drizzle'|'rain'|'heavy-rain'|'thunderstorm'|'snow'|'heavy-snow'|'blizzard'} WeatherTheme
 * @typedef {'spring'|'summer'|'autumn'|'winter'} SeasonTheme
 * @typedef {'dawn'|'day'|'dusk'|'night'} TimeTheme
 *
 * Festival date rules. The first six share the vocabulary of the Japan in Seasons MCP festival resource.
 * @typedef {{type:'fixed'|'approx'|'season', start:string, end:string}} RangeRule        MM-DD, may wrap the year
 * @typedef {{type:'weekday', month:number, weekday:number, n:number, days:number}} WeekdayRule  n=-1 means last
 * @typedef {{type:'nearest-weekend', date:string, days:number}} NearestWeekendRule
 * @typedef {{type:'several', months:number[]}} SeveralRule                                 no exact dates: never animated
 * @typedef {{type:'table', dates:Record<string,string>, fallback?:string, days?:number}} TableRule  lunar / astronomical dates, YYYY → MM-DD
 * @typedef {{type:'easter', offset?:number, days?:number}} EasterRule
 * @typedef {{type:'forecast', source:'sakura'|'koyo'}} ForecastRule                         dates come from the live JMC forecast
 * @typedef {RangeRule|WeekdayRule|NearestWeekendRule|SeveralRule|TableRule|EasterRule|ForecastRule} DateRule
 *
 * @typedef {Object} FestivalConfig
 * @property {string} id
 * @property {string} name              Vietnamese display name
 * @property {string[]} region          matched against experienceConfig.festivals.regions
 * @property {'jp-seasonal'|'jp-holiday'|'kyoto'|'international'|'mcp'} category
 * @property {DateRule} when
 * @property {string} animationId       key of ANIMATIONS
 * @property {number} preparationDays   effects start fading in this many days before
 * @property {number} fadeOutDays       and fade out over this many days after
 * @property {number} priority          0-100
 * @property {boolean} enabled
 * @property {Array<[number, number]>} [ramp]  [daysBefore, intensity] pairs for the lead-in
 * @property {string} [icon]
 * @property {string} [url]
 * @property {string} [note]           one-line Vietnamese description (calendar)
 * @property {string} [place]
 *
 * @typedef {Object} EffectSpec       what an animation asks the composer for
 * @property {string} id              key of EFFECT_PRESETS
 * @property {number} [intensity]     0-1, multiplied by the event's intensity
 * @property {Record<string, string|number|boolean|string[]>} [params]
 */

/** @type {Array<[number, number]>} 7 days before: hint; 3 days before: noticeable; event: full */
const DEFAULT_RAMP = [[7, 0.15], [3, 0.4], [1, 0.6], [0, 1]];

const experienceConfig = {
    enabled: true,
    location: {
        name: 'Kyoto',
        country: 'JP',
        lat: 35.0116,
        lon: 135.7681,
        timezone: 'Asia/Tokyo',
        mcpCity: 'Kyoto',              // city name in the Japan in Seasons sakura/koyo forecasts
        mcpPrefectures: ['Kyoto'],     // MCP festivals from these prefectures can animate the page
    },
    weather: { enabled: true, intensity: 0.8, forecastHours: 3 },
    festivals: {
        enabled: true,
        lookAheadDays: 7,
        intensity: 0.9,
        // JP: national, JP-Kyoto: local, INTL: international, VN: the site's Vietnamese audience (Tết, Trung thu)
        regions: ['JP', 'JP-Kyoto', 'INTL', 'VN'],
        disabled: /** @type {string[]} */ ([]),
    },
    seasons: { enabled: true, intensity: 0.5, calendar: 'JP' },
    timeOfDay: { enabled: true },
    performance: {
        desktopParticleLimit: 100,
        tabletParticleLimit: 60,
        mobileParticleLimit: 30,
        lowPowerParticleLimit: 14,
        reducedMotion: false,          // force reduced motion regardless of the OS setting
        maxDpr: 1.5,
    },
    prompt: { enabled: true },         // the "Kyoto lúc này" prompt card
};

// Lunar and astronomical dates, checked per year. Extend the tables as years pass;
// an event whose year is missing (and has no fallback) is skipped rather than guessed.
const LUNAR_NEW_YEAR = { 2025: '01-29', 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23', 2032: '02-11' };
const MID_AUTUMN = { 2025: '10-06', 2026: '09-25', 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12', 2031: '10-01', 2032: '09-19' };
const SETSUBUN = { 2025: '02-02', 2026: '02-03', 2027: '02-03', 2028: '02-03', 2029: '02-02', 2030: '02-03' };

/** @type {FestivalConfig[]} */
const FESTIVALS = [
    { id: 'oshogatsu', name: 'Tết Nhật (Oshōgatsu)', icon: '🎍', region: ['JP'], category: 'jp-holiday', when: { type: 'fixed', start: '01-01', end: '01-03' }, animationId: 'new-year-jp', preparationDays: 4, fadeOutDays: 3, priority: 90, enabled: true, note: 'Ba ngày đầu năm: đi hatsumōde ở Fushimi Inari, Yasaka. Nhiều cửa hàng, bảo tàng nghỉ.' },
    { id: 'new-years-eve', name: 'Đêm giao thừa', icon: '🎆', region: ['JP', 'INTL'], category: 'international', when: { type: 'fixed', start: '12-31', end: '12-31' }, animationId: 'new-years-eve', preparationDays: 1, fadeOutDays: 0, priority: 88, enabled: true, note: 'Đêm Ōmisoka: nghe chuông chùa Chion-in đánh 108 tiếng (joya no kane).' },
    { id: 'setsubun', name: 'Setsubun (ném đậu đuổi quỷ)', icon: '👹', region: ['JP'], category: 'jp-holiday', when: { type: 'table', dates: SETSUBUN, fallback: '02-03' }, animationId: 'setsubun', preparationDays: 3, fadeOutDays: 1, priority: 70, enabled: true, note: 'Ném đậu đuổi quỷ, lễ ở đền Yoshida và Yasaka, ăn ehōmaki.' },
    { id: 'lunar-new-year', name: 'Tết Nguyên đán', icon: '🧧', region: ['VN'], category: 'international', when: { type: 'table', dates: LUNAR_NEW_YEAR, days: 3 }, animationId: 'lunar-new-year', preparationDays: 7, fadeOutDays: 3, priority: 80, enabled: true, note: 'Tết của người Việt. Nhật không nghỉ Tết âm lịch.' },
    { id: 'valentine', name: 'Valentine', icon: '💗', region: ['INTL'], category: 'international', when: { type: 'fixed', start: '02-14', end: '02-14' }, animationId: 'valentine', preparationDays: 3, fadeOutDays: 0, priority: 50, enabled: true, note: 'Ngày Valentine: ở Nhật thường là nữ tặng sô-cô-la.' },
    { id: 'sakura', name: 'Mùa hoa anh đào Kyoto', icon: '🌸', region: ['JP-Kyoto'], category: 'jp-seasonal', when: { type: 'forecast', source: 'sakura' }, animationId: 'sakura', preparationDays: 10, fadeOutDays: 5, priority: 95, enabled: true, note: 'Từ khi hoa bắt đầu nở đến khoảng 1 tuần sau khi nở rộ, theo dự báo JMC.', ramp: [[10, 0.12], [7, 0.2], [3, 0.45], [1, 0.65], [0, 1]] },
    { id: 'easter', name: 'Lễ Phục sinh', icon: '🥚', region: ['INTL'], category: 'international', when: { type: 'easter', days: 1 }, animationId: 'easter', preparationDays: 3, fadeOutDays: 1, priority: 30, enabled: true, note: 'Lễ Phục sinh, ít không khí lễ hội ở Nhật.' },
    { id: 'golden-week', name: 'Tuần lễ Vàng', icon: '🎌', region: ['JP'], category: 'jp-holiday', when: { type: 'fixed', start: '04-29', end: '05-05' }, animationId: 'golden-week', preparationDays: 3, fadeOutDays: 1, priority: 60, enabled: true, note: 'Chuỗi ngày nghỉ dài nhất mùa xuân: tàu, khách sạn và điểm tham quan rất đông.' },
    { id: 'kodomo-no-hi', name: 'Ngày Thiếu nhi Nhật (cờ cá chép)', icon: '🎏', region: ['JP'], category: 'jp-holiday', when: { type: 'fixed', start: '05-05', end: '05-05' }, animationId: 'koinobori', preparationDays: 12, fadeOutDays: 1, priority: 72, enabled: true, note: 'Ngày Thiếu nhi: cờ cá chép koinobori treo khắp nơi.', ramp: [[12, 0.3], [5, 0.6], [0, 1]] },
    { id: 'tanabata', name: 'Tanabata (lễ Thất tịch)', icon: '🎋', region: ['JP'], category: 'jp-seasonal', when: { type: 'fixed', start: '07-07', end: '07-07' }, animationId: 'tanabata', preparationDays: 5, fadeOutDays: 1, priority: 75, enabled: true, note: 'Lễ Thất tịch: viết điều ước lên giấy tanzaku treo trên cành tre.' },
    { id: 'obon', name: 'Obon (lễ Vu Lan Nhật)', icon: '🏮', region: ['JP'], category: 'jp-holiday', when: { type: 'fixed', start: '08-13', end: '08-16' }, animationId: 'obon', preparationDays: 3, fadeOutDays: 1, priority: 78, enabled: true, note: 'Mùa Vu Lan, nhiều người về quê. Đêm 16/8 có lễ đốt lửa Gozan no Okuribi trên núi.' },
    { id: 'tsukimi', name: 'Tsukimi (ngắm trăng)', icon: '🎑', region: ['JP'], category: 'jp-seasonal', when: { type: 'table', dates: MID_AUTUMN }, animationId: 'tsukimi', preparationDays: 3, fadeOutDays: 2, priority: 74, enabled: true, note: 'Đêm ngắm trăng rằm tháng 8 âm lịch, nhiều chùa tổ chức lễ ngắm trăng.' },
    { id: 'trung-thu', name: 'Tết Trung thu', icon: '🥮', region: ['VN'], category: 'international', when: { type: 'table', dates: MID_AUTUMN }, animationId: 'mid-autumn', preparationDays: 5, fadeOutDays: 1, priority: 70, enabled: true, note: 'Tết Trung thu của người Việt, cùng đêm với Tsukimi.' },
    { id: 'halloween', name: 'Halloween', icon: '🎃', region: ['INTL'], category: 'international', when: { type: 'fixed', start: '10-31', end: '10-31' }, animationId: 'halloween', preparationDays: 5, fadeOutDays: 0, priority: 55, enabled: true, note: 'Halloween: không khí hoá trang, đông nhất ở Osaka và Tokyo.' },
    { id: 'koyo', name: 'Mùa lá đỏ Kyoto', icon: '🍁', region: ['JP-Kyoto'], category: 'jp-seasonal', when: { type: 'forecast', source: 'koyo' }, animationId: 'koyo', preparationDays: 10, fadeOutDays: 6, priority: 92, enabled: true, note: 'Từ khi lá ngân hạnh vàng đến khoảng 12 ngày sau đỉnh lá phong, theo dự báo JMC.', ramp: [[10, 0.15], [5, 0.35], [2, 0.6], [0, 1]] },
    { id: 'winter-illumination', name: 'Mùa lễ hội ánh sáng', icon: '✨', region: ['JP'], category: 'jp-seasonal', when: { type: 'season', start: '11-20', end: '02-14' }, animationId: 'illumination', preparationDays: 0, fadeOutDays: 3, priority: 40, enabled: true, note: 'Mùa đèn trang trí mùa đông ở các phố, chùa và vườn.' },
    { id: 'christmas', name: 'Giáng sinh', icon: '🎄', region: ['JP', 'INTL'], category: 'international', when: { type: 'fixed', start: '12-24', end: '12-25' }, animationId: 'christmas', preparationDays: 10, fadeOutDays: 1, priority: 85, enabled: true, note: 'Giáng sinh: không phải ngày nghỉ ở Nhật, phố xá trang trí rực rỡ.', ramp: [[10, 0.2], [5, 0.4], [2, 0.65], [0, 1]] },
];

/**
 * Japanese national holidays (国民の祝日). Substitute holidays (振替休日) and days sandwiched
 * between two holidays (国民の休日) are derived by japaneseHolidays() in engine.js.
 * @type {Array<{id:string, name:string, nameJa:string, when:DateRule}>}
 */
const JP_HOLIDAYS = [
    { id: 'ganjitsu', name: 'Tết Dương lịch', nameJa: '元日', when: { type: 'fixed', start: '01-01', end: '01-01' } },
    { id: 'seijin', name: 'Ngày Thành nhân', nameJa: '成人の日', when: { type: 'weekday', month: 1, weekday: 1, n: 2, days: 1 } },
    { id: 'kenkoku', name: 'Ngày Quốc khánh', nameJa: '建国記念の日', when: { type: 'fixed', start: '02-11', end: '02-11' } },
    { id: 'tenno', name: 'Sinh nhật Thiên hoàng', nameJa: '天皇誕生日', when: { type: 'fixed', start: '02-23', end: '02-23' } },
    { id: 'shunbun', name: 'Xuân phân', nameJa: '春分の日', when: { type: 'table', dates: { 2025: '03-20', 2026: '03-20', 2027: '03-21', 2028: '03-20', 2029: '03-20', 2030: '03-20' } } },
    { id: 'showa', name: 'Ngày Chiêu Hòa', nameJa: '昭和の日', when: { type: 'fixed', start: '04-29', end: '04-29' } },
    { id: 'kenpo', name: 'Ngày Hiến pháp', nameJa: '憲法記念日', when: { type: 'fixed', start: '05-03', end: '05-03' } },
    { id: 'midori', name: 'Ngày Xanh', nameJa: 'みどりの日', when: { type: 'fixed', start: '05-04', end: '05-04' } },
    { id: 'kodomo', name: 'Ngày Thiếu nhi', nameJa: 'こどもの日', when: { type: 'fixed', start: '05-05', end: '05-05' } },
    { id: 'umi', name: 'Ngày của Biển', nameJa: '海の日', when: { type: 'weekday', month: 7, weekday: 1, n: 3, days: 1 } },
    { id: 'yama', name: 'Ngày của Núi', nameJa: '山の日', when: { type: 'fixed', start: '08-11', end: '08-11' } },
    { id: 'keiro', name: 'Ngày Kính lão', nameJa: '敬老の日', when: { type: 'weekday', month: 9, weekday: 1, n: 3, days: 1 } },
    { id: 'shubun', name: 'Thu phân', nameJa: '秋分の日', when: { type: 'table', dates: { 2025: '09-23', 2026: '09-23', 2027: '09-23', 2028: '09-22', 2029: '09-23', 2030: '09-23' } } },
    { id: 'sports', name: 'Ngày Thể thao', nameJa: 'スポーツの日', when: { type: 'weekday', month: 10, weekday: 1, n: 2, days: 1 } },
    { id: 'bunka', name: 'Ngày Văn hóa', nameJa: '文化の日', when: { type: 'fixed', start: '11-03', end: '11-03' } },
    { id: 'kinro', name: 'Ngày Cảm tạ Lao động', nameJa: '勤労感謝の日', when: { type: 'fixed', start: '11-23', end: '11-23' } },
];

/** How festivals from the MCP resource japan-seasons://festivals map to animations. */
const MCP_FESTIVAL_ANIMATION = {
    byType: { fireworks: 'fireworks', matsuri: 'lanterns', winter: 'illumination' },
    byName: [[/fire festival|okuribi|daimonji|taimatsu/i, 'embers']],
    icons: { fireworks: '🎆', matsuri: '🏮', winter: '❄️' },
    preparationDays: 3, fadeOutDays: 1, priority: 76,
};

/** Animation identities: an animation is a bundle of effects. @type {Record<string, EffectSpec[]>} */
const ANIMATIONS = {
    'sakura': [{ id: 'sakura-petals', intensity: 1 }, { id: 'tint', params: { color: '#F6C9D4' }, intensity: 0.6 }],
    'koyo': [{ id: 'autumn-leaves', intensity: 1 }, { id: 'tint', params: { color: '#F2B58C' }, intensity: 0.5 }],
    'christmas': [{ id: 'string-lights' }, { id: 'sparkles', params: { palette: 'warm' }, intensity: 0.7 }, { id: 'snow-deco', intensity: 0.5 }],
    'illumination': [{ id: 'sparkles', params: { palette: 'cool' }, intensity: 0.6 }, { id: 'string-lights', intensity: 0.35 }],
    'new-year-jp': [{ id: 'kadomatsu' }, { id: 'confetti', params: { palette: 'kohaku' }, intensity: 0.7 }, { id: 'sparkles', params: { palette: 'gold' }, intensity: 0.5 }],
    'new-years-eve': [{ id: 'fireworks' }, { id: 'sparkles', params: { palette: 'gold' }, intensity: 0.6 }],
    'setsubun': [{ id: 'beans' }, { id: 'oni' }],
    'lunar-new-year': [{ id: 'hanging-lanterns', params: { palette: 'red' } }, { id: 'confetti', params: { palette: 'tet' }, intensity: 0.6 }, { id: 'fireworks', intensity: 0.5 }],
    'valentine': [{ id: 'hearts' }, { id: 'tint', params: { color: '#F7C6D3' }, intensity: 0.4 }],
    'easter': [{ id: 'eggs' }, { id: 'spring-petals', intensity: 0.6 }],
    'golden-week': [{ id: 'confetti', params: { palette: 'kohaku' }, intensity: 0.4 }, { id: 'koinobori', intensity: 0.6 }],
    'koinobori': [{ id: 'koinobori' }, { id: 'tint', params: { color: '#BFE0F5' }, intensity: 0.4 }],
    'tanabata': [{ id: 'stars', params: { force: true } }, { id: 'tanzaku' }, { id: 'star-glints' }],
    'obon': [{ id: 'lanterns' }],
    'tsukimi': [{ id: 'moon', params: { force: true, full: true } }, { id: 'pampas' }],
    'mid-autumn': [{ id: 'moon', params: { force: true, full: true } }, { id: 'lanterns', intensity: 0.7 }],
    'halloween': [{ id: 'bats' }, { id: 'spooky-motes' }, { id: 'tint', params: { color: '#5B3B6E' }, intensity: 0.45 }],
    'fireworks': [{ id: 'fireworks' }],
    'lanterns': [{ id: 'lanterns', intensity: 0.8 }],
    'embers': [{ id: 'embers' }],
};

/**
 * Effect presets: where an effect draws and how many particles it wants at full intensity on desktop.
 * layer 'back' sits behind page content (sky, clouds, moon); 'front' floats over it at low opacity.
 * nightOnly / dayOnly gate effects by time of day. family groups mutually-exclusive looks.
 */
const EFFECT_PRESETS = {
    // atmosphere (back)
    'sky': { layer: 'back', count: 0 },
    'tint': { layer: 'back', count: 0 },
    'sun-rays': { layer: 'back', count: 0, dayOnly: true },
    'clouds': { layer: 'back', count: 9 },
    'fog': { layer: 'back', count: 6 },
    'lightning': { layer: 'back', count: 0 },
    'stars': { layer: 'back', count: 70, nightOnly: true },
    'moon': { layer: 'back', count: 0, nightOnly: true },
    'koinobori': { layer: 'back', count: 0 },
    'kadomatsu': { layer: 'back', count: 0 },
    'pampas': { layer: 'back', count: 0 },
    'string-lights': { layer: 'back', count: 0 },
    'hanging-lanterns': { layer: 'back', count: 0 },
    'oni': { layer: 'back', count: 0 },
    'fireworks': { layer: 'back', count: 0, nightFavored: true },
    'heat-shimmer': { layer: 'back', count: 0, dayOnly: true },
    // particles (front)
    'rain': { layer: 'front', count: 150, family: 'precip' },
    'snow': { layer: 'front', count: 110, family: 'precip' },
    'snow-deco': { layer: 'front', count: 20 },
    'light-motes': { layer: 'front', count: 14, dayOnly: true },
    'wind-gusts': { layer: 'front', count: 10 },
    'sakura-petals': { layer: 'front', count: 28 },
    'spring-petals': { layer: 'front', count: 14 },
    'autumn-leaves': { layer: 'front', count: 22 },
    'green-leaves': { layer: 'front', count: 8 },
    'fireflies': { layer: 'front', count: 16, nightOnly: true },
    'sparkles': { layer: 'front', count: 22 },
    'confetti': { layer: 'front', count: 22 },
    'beans': { layer: 'front', count: 14 },
    'hearts': { layer: 'front', count: 14 },
    'eggs': { layer: 'front', count: 8 },
    'tanzaku': { layer: 'front', count: 12 },
    'star-glints': { layer: 'front', count: 16 },
    'lanterns': { layer: 'front', count: 10 },
    'bats': { layer: 'front', count: 7 },
    'spooky-motes': { layer: 'front', count: 14 },
    'embers': { layer: 'front', count: 22 },
};

/**
 * Regional season calendars. months: month number → season theme.
 * Japan uses the meteorological calendar for visuals and shows the traditional
 * 24 sekki (二十四節気) name in the prompt card.
 */
const SEASON_CALENDARS = {
    JP: { months: { 1: 'winter', 2: 'winter', 3: 'spring', 4: 'spring', 5: 'spring', 6: 'summer', 7: 'summer', 8: 'summer', 9: 'autumn', 10: 'autumn', 11: 'autumn', 12: 'winter' }, sekki: true, firefliesMonths: [6, 7] },
    'VN-North': { months: { 1: 'winter', 2: 'spring', 3: 'spring', 4: 'spring', 5: 'summer', 6: 'summer', 7: 'summer', 8: 'summer', 9: 'autumn', 10: 'autumn', 11: 'winter', 12: 'winter' }, firefliesMonths: [5, 6] },
    // The south has a dry and a wet season; both read visually as summer, the wet one adds no fake rain.
    'VN-South': { months: { 1: 'summer', 2: 'summer', 3: 'summer', 4: 'summer', 5: 'summer', 6: 'summer', 7: 'summer', 8: 'summer', 9: 'summer', 10: 'summer', 11: 'summer', 12: 'summer' }, labels: { dry: [12, 1, 2, 3, 4], wet: [5, 6, 7, 8, 9, 10, 11] }, firefliesMonths: [] },
};

/** 24 solar terms with their usual start date (±1 day). */
const SEKKI = [
    ['01-05', '小寒', 'Tiểu hàn'], ['01-20', '大寒', 'Đại hàn'], ['02-04', '立春', 'Lập xuân'], ['02-19', '雨水', 'Vũ thủy'],
    ['03-05', '啓蟄', 'Kinh trập'], ['03-20', '春分', 'Xuân phân'], ['04-04', '清明', 'Thanh minh'], ['04-20', '穀雨', 'Cốc vũ'],
    ['05-05', '立夏', 'Lập hạ'], ['05-21', '小満', 'Tiểu mãn'], ['06-05', '芒種', 'Mang chủng'], ['06-21', '夏至', 'Hạ chí'],
    ['07-07', '小暑', 'Tiểu thử'], ['07-22', '大暑', 'Đại thử'], ['08-07', '立秋', 'Lập thu'], ['08-23', '処暑', 'Xử thử'],
    ['09-07', '白露', 'Bạch lộ'], ['09-22', '秋分', 'Thu phân'], ['10-08', '寒露', 'Hàn lộ'], ['10-23', '霜降', 'Sương giáng'],
    ['11-07', '立冬', 'Lập đông'], ['11-22', '小雪', 'Tiểu tuyết'], ['12-07', '大雪', 'Đại tuyết'], ['12-21', '冬至', 'Đông chí'],
];

/** Seasonal ambience: always low intensity, the first thing to give way. @type {Record<SeasonTheme, {day: EffectSpec[], night: EffectSpec[]}>} */
const SEASON_EFFECTS = {
    spring: { day: [{ id: 'spring-petals', intensity: 0.6 }], night: [{ id: 'spring-petals', intensity: 0.4 }] },
    summer: { day: [{ id: 'light-motes', intensity: 0.5 }, { id: 'green-leaves', intensity: 0.5 }], night: [{ id: 'fireflies', intensity: 0.8 }] },
    autumn: { day: [{ id: 'autumn-leaves', intensity: 0.45 }], night: [{ id: 'autumn-leaves', intensity: 0.3 }] },
    winter: { day: [{ id: 'snow-deco', intensity: 1 }], night: [{ id: 'snow-deco', intensity: 0.85 }] },   // the site's default winter snowfall
};

/** Merge window.THK_EXPERIENCE_CONFIG over the defaults (plain objects only). */
function resolveConfig() {
    /** @param {any} base @param {any} over */
    const merge = (base, over) => {
        if (!over || typeof over !== 'object' || Array.isArray(over)) return over ?? base;
        const out = { ...base };
        for (const [k, v] of Object.entries(over)) out[k] = (base?.[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) ? merge(base[k], v) : v;
        return out;
    };
    return merge(experienceConfig, /** @type {any} */ (window).THK_EXPERIENCE_CONFIG);
}

Object.assign(THK, { DEFAULT_RAMP, experienceConfig, FESTIVALS, JP_HOLIDAYS, MCP_FESTIVAL_ANIMATION, ANIMATIONS, EFFECT_PRESETS, SEASON_CALENDARS, SEKKI, SEASON_EFFECTS, resolveConfig });
})();
