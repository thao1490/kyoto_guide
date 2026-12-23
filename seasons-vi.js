/**
 * Vietnamese for text that comes from the Japan in Seasons API (MCP tools, festival resource) and JMA weather.
 *
 * The API answers in English (and some Japanese). Everything shown on the page passes through vi():
 *   1. whole-text / per-sentence lookup in SENT: hand translations of the free-text notes we currently receive
 *      (Kyoto festivals, flower spots, fruit notes, source footnotes);
 *   2. pattern rules for the templated lines (titles, statuses, forecasts, farm seasons, meta lines);
 *   3. dates turned to Vietnamese order (M/D → D/M, ISO → D/M/YYYY) and month names to "tháng N".
 * Unknown free text stays as written, so new upstream data degrades to English rather than breaking.
 * Exposed as window.THK_VI = { vi, dm, place, romaji }.
 */
(() => {
'use strict';

// ─── hand-translated sentences ─────────────────────────────────────────────
const SENT = {
    // Kyoto festivals: notes, calendar summaries, places
    "One of Japan's three greatest festivals.": 'Một trong ba lễ hội lớn nhất Nhật Bản.',
    'Giant decorated floats (yamaboko) parade through Kyoto.': 'Những cỗ xe hoa khổng lồ (yamaboko) diễu hành khắp Kyoto.',
    'The evening Yoiyama stalls are equally unmissable.': 'Các quầy hàng đêm Yoiyama cũng không thể bỏ lỡ.',
    "One of Kyoto's three great festivals.": 'Một trong ba lễ hội lớn của Kyoto.',
    'A slow procession of 500 Heian-era costumed participants from Kyoto Imperial Palace to Kamigamo Shrine.': 'Đoàn rước chậm rãi gồm 500 người mặc trang phục thời Heian, đi từ Hoàng cung Kyoto đến đền Kamigamo.',
    '2,000 participants in historical costumes spanning 1,200 years of history march from Kyoto Imperial Palace to Heian Shrine.': '2.000 người mặc trang phục trải dài 1.200 năm lịch sử diễu hành từ Hoàng cung Kyoto đến đền Heian.',
    "One of Kyoto's most dramatic festivals.": 'Một trong những lễ hội ấn tượng nhất Kyoto.',
    'Villagers carry torches through the mountain village of Kurama at night.': 'Dân làng rước đuốc qua làng núi Kurama vào ban đêm.',
    'Same date as Jidai Matsuri: do both.': 'Trùng ngày với Jidai Matsuri: có thể đi cả hai.',
    'A month of events in Kyoto, with giant decorated floats (yamaboko) paraded on July 17 and 24.': 'Cả tháng sự kiện ở Kyoto, cao điểm là đoàn xe hoa khổng lồ (yamaboko) diễu hành ngày 17 và 24/7.',
    'A slow procession of about 500 people in Heian-period dress through Kyoto.': 'Đoàn rước chậm rãi khoảng 500 người mặc trang phục thời Heian đi qua Kyoto.',
    'About 2,000 people in costumes from 1,200 years of Kyoto history march to Heian Shrine.': 'Khoảng 2.000 người mặc trang phục qua 1.200 năm lịch sử Kyoto diễu hành đến đền Heian.',
    'Villagers carry large torches through the mountain village of Kurama at night.': 'Dân làng rước những bó đuốc lớn qua làng núi Kurama vào ban đêm.',
    'Central Kyoto': 'Trung tâm Kyoto',
    'Kyoto Imperial Palace to Kamigamo Shrine': 'Từ Hoàng cung Kyoto đến đền Kamigamo',
    'Kyoto Imperial Palace to Heian Shrine': 'Từ Hoàng cung Kyoto đến đền Heian',
    'Kurama, Kyoto': 'Kurama, Kyoto',
    // Kyoto flower spots
    "Kyoto's most iconic plum shrine: 1,500 trees dedicated to Sugawara no Michizane.": 'Ngôi đền ngắm hoa mơ nổi tiếng nhất Kyoto: 1.500 cây dâng lên Sugawara no Michizane.',
    'Annual Baika-sai (plum blossom festival) in February.': 'Lễ hội hoa mơ Baika-sai tổ chức hằng năm vào tháng 2.',
    'Free to view outside; admission to garden.': 'Ngắm bên ngoài miễn phí; vào vườn mất phí.',
    'Famous for breathtaking weeping plum (shidarezume) in the shinden-style garden.': 'Nổi tiếng với những cây mơ rủ (shidare-ume) tuyệt đẹp trong khu vườn kiểu shinden.',
    "One of Kyoto's most photogenic spots in winter.": 'Một trong những điểm chụp ảnh đẹp nhất Kyoto vào mùa đông.',
    'Admission required.': 'Có thu phí vào cửa.',
    'UNESCO World Heritage site famous for its wisteria arbor beside the Phoenix Hall.': 'Di sản Thế giới UNESCO, nổi tiếng với giàn tử đằng bên cạnh điện Phượng Hoàng.',
    'Very photogenic.': 'Rất đẹp để chụp ảnh.',
    'Wisteria tunnel in the shrine grounds.': 'Đường hầm hoa tử đằng trong khuôn viên đền.',
    'Also famous for iris (June).': 'Cũng nổi tiếng với hoa diên vĩ (tháng 6).',
    'Free admission.': 'Vào cửa miễn phí.',
    'UNESCO World Heritage imperial temple with wisteria blooming alongside late Omuro cherry blossoms: a rare double-season spectacle.': 'Ngôi chùa hoàng gia, Di sản Thế giới UNESCO, nơi tử đằng nở cùng anh đào Omuro nở muộn: cảnh hai mùa hoa hiếm có.',
    'The arbor frames the ancient pagoda for incomparable photography.': 'Giàn hoa ôm lấy ngôi tháp cổ, cho khung hình khó nơi nào sánh được.',
    'Ancient Kyoto shrine with a tranquil iris garden in the inner precincts.': 'Ngôi đền cổ của Kyoto với vườn diên vĩ yên tĩnh ở khu nội điện.',
    'Less visited than major Kyoto sights: a peaceful local secret.': 'Ít khách hơn các điểm nổi tiếng: một góc bình yên của người địa phương.',
    'Irises planted to purify the air in early summer.': 'Hoa diên vĩ được trồng để thanh lọc không khí đầu hè.',
    '50 varieties and 10,000 hydrangea plants.': '50 giống với 10.000 gốc cẩm tú cầu.',
    "Called the 'flower temple' of the Uji area.": 'Được gọi là “ngôi chùa hoa” của vùng Uji.',
    'Mountain temple in Ohara with mossy gardens bursting with hydrangea.': 'Ngôi chùa trên núi ở Ohara với vườn rêu ngập cẩm tú cầu.',
    'Combine with Jakko-in temple.': 'Có thể ghé thêm chùa Jakko-in gần đó.',
    'Serene shrine famous for both iris and hydrangea gardens.': 'Ngôi đền thanh tịnh nổi tiếng với cả vườn diên vĩ lẫn cẩm tú cầu.',
    'June is the best time to visit.': 'Tháng 6 là thời điểm đẹp nhất để ghé.',
    // fruit notes (all 12 months)
    'Amaou variety from Fukuoka — most premium': 'Giống Amaou của Fukuoka — cao cấp nhất',
    "Aomori produces 60% of Japan's apples": 'Aomori sản xuất 60% lượng táo của Nhật',
    "Ehime is Japan's top mikan prefecture": 'Ehime là tỉnh trồng quýt mikan hàng đầu Nhật Bản',
    'Hachiya and Fuyu varieties dominate': 'Chủ yếu là giống Hachiya và Fuyu',
    'Harvested green for umeshu and umeboshi': 'Hái lúc còn xanh để ngâm rượu mơ (umeshu) và làm mơ muối (umeboshi)',
    'Harvested Nov–Dec; stored and sold through winter': 'Thu hoạch tháng 11–12; được trữ và bán suốt mùa đông',
    "Ibaraki Kuri is Japan's most famous variety": 'Hạt dẻ Ibaraki (kuri) là giống nổi tiếng nhất Nhật Bản',
    "Kumamoto produces Japan's best watermelons": 'Kumamoto có dưa hấu ngon nhất Nhật Bản',
    'Kyushu (Fukuoka) season ends ~April; May is Kanto & northern only': 'Ở Kyushu (Fukuoka) mùa kết thúc khoảng tháng 4; sang tháng 5 chỉ còn ở Kanto và phía bắc',
    'Shine Muscat and Kyoho are most sought-after': 'Shine Muscat và Kyoho là hai giống được săn đón nhất',
    'Short early-summer season; Nagasaki grows the most': 'Mùa ngắn vào đầu hè; Nagasaki trồng nhiều nhất',
    'Small farms mostly near Tokyo suburbs': 'Chủ yếu là nông trại nhỏ ở ngoại ô Tokyo',
    'Tottori is most famous — Nijisseiki variety': 'Tottori nổi tiếng nhất — giống Nijisseiki',
    "Yamagata produces 70% of Japan's cherries": 'Yamagata sản xuất 70% lượng anh đào (quả) của Nhật',
    'Yamanashi is the top peach prefecture': 'Yamanashi là tỉnh trồng đào hàng đầu',
    "Yubari King is Japan's most prized melon": 'Yubari King là giống dưa lưới quý nhất Nhật Bản',
    // source notes, intros, tips
    'Hokkaido and high mountains usually peak first from September to October.': 'Hokkaido và vùng núi cao thường đẹp sớm nhất, từ tháng 9 đến tháng 10.',
    'Tohoku and Nikko often peak in October.': 'Tohoku và Nikko thường đẹp vào tháng 10.',
    'Kyoto, Tokyo, and much of central Honshu usually peak in November.': 'Kyoto, Tokyo và phần lớn miền trung Honshu thường đẹp nhất vào tháng 11.',
    'Kyushu often continues into late November or early December.': 'Kyushu thường kéo dài đến cuối tháng 11 hoặc đầu tháng 12.',
    'Kawazu cherry is a deep pink variety blooming Jan-Feb in Izu Peninsula, south of Mt. Fuji.': 'Anh đào Kawazu là giống hoa hồng đậm, nở tháng 1–2 ở bán đảo Izu, phía nam núi Phú Sĩ.',
    'The one official government reference tree for this prefecture.': 'Cây chuẩn chính thức duy nhất của cơ quan khí tượng cho tỉnh này.',
    'A human observer checks it once per day.': 'Mỗi ngày có người quan sát kiểm tra một lần.',
    'If a spot observation is missing or stale, we show the JMC bloom-meter estimate and keep the last observed status visible as context when available.': 'Nếu thiếu số liệu hoặc số liệu đã cũ, trang hiển thị ước tính theo chỉ số nở của JMC và giữ trạng thái quan sát gần nhất để tham khảo.',
    'The prefecture JMA reference tree is context only.': 'Cây chuẩn JMA của tỉnh chỉ mang tính tham khảo.',
    'Farm seasons are the farm\'s own listing where given, otherwise estimates; festival dates marked "usually" or "probably" can move.': 'Mùa hái quả lấy theo thông tin của nông trại nếu có, nếu không là ước tính; ngày lễ hội ghi “thường” hoặc “có thể” có thể thay đổi.',
    'Check before you go.': 'Hãy kiểm tra lại trước khi đi.',
    'Season sources: "farm listing" is the farm\'s own dates; "regional estimate" comes from other farms\' listings nearby; "typical" is approximate.': 'Nguồn mùa vụ: “theo nông trại” là ngày do nông trại công bố; “ước tính khu vực” suy ra từ các nông trại lân cận; “thông thường” là gần đúng.',
    'Check with the farm before going.': 'Hãy hỏi nông trại trước khi đến.',
    'JMC publishes the koyo forecast in rounds, not daily.': 'JMC cập nhật dự báo lá đỏ theo từng đợt, không phải hằng ngày.',
    'Book accommodation months ahead for major festivals (Gion Matsuri, Nebuta, Sumida Fireworks)': 'Đặt chỗ ở trước vài tháng cho các lễ hội lớn (Gion Matsuri, Nebuta, pháo hoa Sumida)',
    'Fireworks season peaks July–August; winter events peak January–February': 'Mùa pháo hoa cao điểm tháng 7–8; sự kiện mùa đông cao điểm tháng 1–2',
};
const norm = s => s.replace(/\s+/g, ' ').trim();
const SENT_N = new Map(Object.entries(SENT).map(([k, v]) => [norm(k), v]));

// ─── names ─────────────────────────────────────────────────────────────────
const FLOWER = { Plum: 'Hoa mơ (ume)', Nanohana: 'Hoa cải (nanohana)', Wisteria: 'Tử đằng', Iris: 'Diên vĩ', Hydrangea: 'Cẩm tú cầu', Lavender: 'Oải hương', Sunflower: 'Hướng dương', Cosmos: 'Cúc cosmos', Shibazakura: 'Chi anh (shibazakura)', Tulip: 'Tulip', Nemophila: 'Nemophila', Lotus: 'Hoa sen', 'Spider lily': 'Hoa bỉ ngạn' };
const FRUIT = [['Amaou Strawberry', 'Dâu Amaou'], ['Japanese Pear', 'Lê Nhật'], ['Japanese pears', 'Lê Nhật'], ['Mandarin Orange', 'Quýt'], ['Plum (Ume)', 'Mơ (ume)'], ['Strawberries', 'Dâu tây'], ['Strawberry', 'Dâu tây'], ['Blueberries', 'Việt quất'], ['Blueberry', 'Việt quất'], ['Persimmons', 'Hồng'], ['Persimmon', 'Hồng'], ['Peaches', 'Đào'], ['Peach', 'Đào'], ['Grapes', 'Nho'], ['Grape', 'Nho'], ['Melons', 'Dưa lưới'], ['Watermelon', 'Dưa hấu'], ['Melon', 'Dưa lưới'], ['Apples', 'Táo'], ['Apple', 'Táo'], ['Cherries', 'Anh đào (quả)'], ['Cherry', 'Anh đào (quả)'], ['Chestnuts', 'Hạt dẻ'], ['Chestnut', 'Hạt dẻ'], ['Loquat', 'Sơn trà Nhật'], ['Kiwi', 'Kiwi'], ['Mikan', 'Quýt mikan'], ['Figs', 'Sung'], ['Pears', 'Lê'], ['Plums', 'Mận']];
const MONTHS = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12, Jan: 1, Feb: 2, Mar: 3, Apr: 4, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Sept: 9, Oct: 10, Nov: 11, Dec: 12 };
const M = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
const mn = k => MONTHS[k];
// JMA weather words (telop and short lines)
const JA_WX = [['明後日', 'Ngày kia'], ['明日', 'Ngày mai'], ['今日', 'Hôm nay'], ['所により', 'có nơi'], ['時々', 'lúc'], ['一時', 'có lúc'], ['のち', ' rồi '], ['未明', 'rạng sáng'], ['明け方', 'sáng sớm'], ['昼前', 'trước trưa'], ['昼過ぎ', 'đầu giờ chiều'], ['昼頃', 'khoảng trưa'], ['夕方', 'chiều tối'], ['夜遅く', 'khuya'], ['朝', 'sáng'], ['夜', 'đêm'], ['晴れ', 'nắng'], ['晴', 'nắng'], ['くもり', 'nhiều mây'], ['曇り', 'nhiều mây'], ['曇', 'nhiều mây'], ['雷雨', 'dông'], ['雷', 'sấm sét'], ['みぞれ', 'mưa tuyết'], ['雨', 'mưa'], ['雪', 'tuyết'], ['霧', 'sương mù'], ['強く', 'to'], ['激しく', 'rất to'], ['か', ' hoặc '], ['　', ' ']];
const JA_WX_EN = [['明後日', 'Day after tomorrow'], ['明日', 'Tomorrow'], ['今日', 'Today'], ['所により', 'in places'], ['時々', 'at times'], ['一時', 'briefly'], ['のち', ' then '], ['未明', 'before dawn'], ['明け方', 'early morning'], ['昼前', 'late morning'], ['昼過ぎ', 'early afternoon'], ['昼頃', 'around noon'], ['夕方', 'evening'], ['夜遅く', 'late night'], ['朝', 'morning'], ['夜', 'night'], ['晴れ', 'sunny'], ['晴', 'sunny'], ['くもり', 'cloudy'], ['曇り', 'cloudy'], ['曇', 'cloudy'], ['雷雨', 'thunderstorm'], ['雷', 'thunder'], ['みぞれ', 'sleet'], ['雨', 'rain'], ['雪', 'snow'], ['霧', 'fog'], ['強く', 'heavy'], ['激しく', 'very heavy'], ['か', ' or '], ['　', ' ']];
const CJK = /[\u3040-\u30ff\u4e00-\u9fff]/g;
const HAS_CJK = /[\u3040-\u30ff\u4e00-\u9fff]/;
const JP_CITY = { '京都': 'Kyoto', '大阪': 'Osaka', '東京': 'Tokyo', '奈良': 'Nara', '神戸': 'Kobe', '札幌': 'Sapporo', '福岡': 'Fukuoka', '名古屋': 'Nagoya', '仙台': 'Sendai', '広島': 'Hiroshima' };
const wxTitle = (s, word) => s.replace(/^(.+?)\s+(\S+?)\s*の天気$/, (m, p, c) => `${word} ${JP_CITY[c] || c}`);
/** English mode (THK_I18N): the API's own English, dates in the site's D/M order, JMA weather words in English. */
const isEn = () => window.THK_I18N?.lang === 'en';

// ─── pattern rules (order matters) ─────────────────────────────────────────
/** @type {Array<[RegExp, string | ((...a: string[]) => string)]>} */
const RULES = [
    // titles
    [/^Sakura forecast now$/, 'Hoa anh đào lúc này'],
    [/^Autumn leaves forecast now$/, 'Lá đỏ lúc này'],
    [/^Sakura Spots — (.+)$/, 'Điểm ngắm hoa anh đào — $1'],
    [/^Autumn Leaves — (.+)$/, 'Điểm ngắm lá đỏ — $1'],
    [/^Kawazu Cherry \((.+)\) Forecast$/, 'Dự báo anh đào Kawazu ($1)'],
    [/^Japan Fruit Picking Farms$/, 'Nông trại hái quả'],
    [/^Japan Fruit Picking — Full Year Calendar$/, 'Hái quả ở Nhật — lịch cả năm'], [/^All Fruits$/, 'Tất cả loại quả'],
    [/^Japan Fruit Picking — (.+)$/, 'Hái quả ở Nhật — $1'],
    [/^Japan Flower Spots — all types$/, 'Điểm ngắm hoa — mọi loại'],
    [/^Japan Flower Spots — (.+)$/, 'Điểm ngắm hoa — $1'],
    [/^Japan Festivals$/, 'Lễ hội Nhật Bản'],
    [/^Best cities for sakura: (\S+) to (\S+)$/, 'Nơi ngắm anh đào hợp ngày $1 → $2'],
    [/^Best cities for koyo: (\S+) to (\S+)$/, 'Nơi ngắm lá đỏ hợp ngày $1 → $2'],
    [/^What's on in Japan in (.+?), (\S+) to (\S+)$/, 'Có gì ở $1, $2 → $3'],
    [/^What's on in Japan, (\S+) to (\S+)$/, 'Có gì ở Nhật, $1 → $2'],
    [/^(.+?)\s+(\S+?)\s*の天気$/, m => wxTitle(m, 'Thời tiết')],
    // section headings
    [/^Still ahead$/, 'Sắp tới'], [/^Typical timing guide$/, 'Thời điểm thường thấy'], [/^JMC source commentary$/, 'Nhận định gốc của JMC'],
    [/^Best colou?r now or very soon$/, 'Đang đẹp hoặc sắp đẹp'], [/^Viewing spots$/, 'Điểm ngắm'], [/^JMA Station: (.+)$/, 'Cây chuẩn JMA: $1'],
    [/^Spots \((\d+)\)$/, 'Điểm ngắm ($1)'], [/^Season Overview \((\d+) types, (.+)\)$/, 'Tổng quan mùa hoa ($1 loại, $2)'], [/^Maps?$/, 'Bản đồ'],
    [/^In Season \((\d+) fruits?\)$/, 'Đang mùa ($1 loại quả)'], [/^Coming Up in (.+)$/, 'Sắp vào mùa ($1)'], [/^Fruit picking$/, 'Hái quả'], [/^Forecast$/, 'Dự báo'],
    [/^Festivals on$/, 'Lễ hội trong những ngày này'], [/^Tips$/, 'Mẹo'], [/^Best city matches$/, 'Thành phố phù hợp'],
    [/^Autumn leaves forecast for (\S+) to (\S+)$/, 'Dự báo lá đỏ $1 → $2'], [/^Sakura forecast for (\S+) to (\S+)$/, 'Dự báo hoa anh đào $1 → $2'],
    [/^(🏮 )?Matsuri \((\d+)\)$/, '$1Lễ hội truyền thống ($2)'], [/^(🎆 )?Fireworks \((\d+)\)$/, '$1Pháo hoa ($2)'], [/^(❄️ )?Winter(?: events)? \((\d+)\)$/, '$1Sự kiện mùa đông ($2)'],
    [/^(Blooming|In bloom)( now)?$/, 'Đang nở'], [/^In full bloom$|^Full bloom now$/, 'Đang nở rộ'], [/^(Already past|Past peak|Finished|Over)$/, 'Đã qua'],
    // meta lines
    [/^Database: (\d+) total farms \| Updated: \w{3} (\w{3}) (\d+) (\d{4})$/, (m, n, mo, d, y) => `Dữ liệu: ${n} nông trại | Cập nhật: ${d}/${mn(mo)}/${y}`],
    [/^Source: /, 'Nguồn: '], [/Today in Japan: /, 'Hôm nay ở Nhật: '], [/Forecast issued /, 'Dự báo phát hành '],
    [/Coverage: (\d+) JMA observation cit(?:y|ies)\./, 'Phạm vi: $1 trạm quan sát JMA.'], [/\| (\d+) events?/, '| $1 sự kiện'], [/Updated: /, 'Cập nhật: '],
    [/^Total: (\d+) spots$|^Total spots: (\d+)$/, (m, a, b) => `Tổng: ${a || b} điểm`], [/^Forecast updated: (\S+) \| (\d+) spots$/, 'Dự báo cập nhật: $1 | $2 điểm'],
    [/^Last updated: (\d{4}-\d{2}-\d{2})T\S+$/, 'Cập nhật: $1'],     [/^Filters:.*→\s*(\d+) matches?$/, '$1 nông trại phù hợp'], [/^Published: (\S+) (\d+:\d+):\d+$/, 'Phát hành: $1 $2'],
    [/^(\d+) cities with autumn colou?r in your window\.?$/, '$1 thành phố có lá đẹp trong khoảng ngày đã chọn.'],
    [/^(\d+) cities with bloom in your window\.?/, '$1 thành phố có hoa nở trong khoảng ngày đã chọn.'],
    [/Spot status uses fresh JMC spot observations first when updated within the last (\d+) hours\./, 'Trạng thái từng điểm ưu tiên số liệu quan sát của JMC nếu được cập nhật trong $1 giờ qua.'],
    [/^None of the (\d+) festivals in the calendar fall on these dates in (.+)\.$/, 'Không có lễ hội nào (trong $1 lễ hội) rơi vào những ngày này ở $2.'],
    [/^None of the (\d+) festivals in the calendar fall on these dates\.$/, 'Không có lễ hội nào (trong $1 lễ hội) rơi vào những ngày này.'],
    // weather lines
    [/^Temp: (.+)$/, 'Nhiệt độ: $1'], [/^Rain: (.+)$/, 'Khả năng mưa (0–6h | 6–12h | 12–18h | 18–24h): $1'],
    // statuses & forecasts
    [/Not yet — more than (\d+) weeks? away/, 'Chưa nở — còn hơn $1 tuần'], [/more than (\d+) weeks? away/, 'còn hơn $1 tuần'], [/about (\d+) weeks? away/, 'còn khoảng $1 tuần'],
    [/about a week away/, 'còn khoảng 1 tuần'], [/within a week/, 'trong vòng 1 tuần'], [/(\d+) days? away/, 'còn $1 ngày'], [/^Not yet$/, 'Chưa tới mùa'],
    [/([\d/]+) forecast \(avg ([\d/]+)\)/g, '$1 (dự báo, TB $2)'], [/([\d/]+) observed \(avg ([\d/]+)\)/g, '$1 (đã quan sát, TB $2)'],
    [/\(avg ([\d/]+)\)/g, '(TB $1)'],
    [/full bloom ([\d/]+) forecast/g, 'nở rộ $1 (dự báo)'], [/bloom ([\d/]+) forecast/g, 'nở $1 (dự báo)'],
    [/full bloom ([\d/]+) observed/g, 'nở rộ $1 (đã quan sát)'], [/bloom ([\d/]+) observed/g, 'nở $1 (đã quan sát)'],
    [/\bmaple ([\d/]+)/g, 'lá phong $1'], [/\bginkgo ([\d/]+)/g, 'ngân hạnh $1'],
    [/\((\d+) days? ago\)/g, '($1 ngày trước)'], [/\(in (\d+) days?\)/g, '(còn $1 ngày)'], [/\(today\)/g, '(hôm nay)'], [/\(tomorrow\)/g, '(ngày mai)'],
    [/Maple colou?ring date \(JMC forecast\):/, 'Lá phong đổi màu (dự báo JMC):'], [/Ginkgo colou?ring date \(JMC forecast\):/, 'Ngân hạnh chuyển vàng (dự báo JMC):'],
    [/⭐ PEAK/, '⭐ ĐỈNH MÙA'],
    // place names in card titles
    [/^(.+?) Fire Festival$/, 'Lễ hội lửa $1'], [/^(.+?) Shrine$/, 'Đền $1'], [/^(.+?) Temple$/, 'Chùa $1'], [/^(.+?) Park$/, 'Công viên $1'], [/^(.+?) Garden$/, 'Vườn $1'],
    // festival / farm details
    [/~?([\d,]+) visitors/, (m, n) => `~${n.replace(/,/g, '.')} lượt khách`], [/Same dates every year\./, 'Ngày cố định hằng năm.'],
    [/Dates vary each year\./, 'Ngày thay đổi theo năm.'], [/\b(\d{4}): /g, 'Năm $1: '], [/Yamaboko Junko procession/, 'rước xe hoa Yamaboko Junko'],
    [/\(typical, approximate\)/g, '(thông thường, gần đúng)'], [/\(regional estimate from (\d+) listings?\)/g, '(ước tính theo $1 nông trại lân cận)'], [/\(farm listing\)/g, '(theo nông trại)'],
    [/(\d+) farms? open\./g, '$1 nông trại đang mở.'], [/For example:/g, 'Ví dụ:'], [/, estimated\)/g, ', ước tính)'], [/\(estimated\)/g, '(ước tính)'],
    [/\(peak ([^,)]+), ([^)]+)\)/g, '(đẹp nhất $1, $2)'], [/\busually\b/g, 'thường'], [/\bprobably\b/g, 'có thể'],
];

// ─── dates & months ────────────────────────────────────────────────────────
/** Source dates are M/D (Japanese order); Vietnamese readers expect D/M. */
const dm = s => String(s)
    .replace(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g, (m, a, b) => `${+b}/${+a}`)
    .replace(/\b(\d{4})\/(\d{1,2})\/(\d{1,2})\b/g, (m, y, mo, d) => `${+d}/${+mo}/${y}`)
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, y, mo, d) => `${+d}/${+mo}/${y}`)
    .replace(/(?<![\d-])(\d{2})-(\d{2})(?![\d-])/g, (m, mo, d) => `${+d}/${+mo}`);   // "02-10 → 03-20" (MM-DD)
const months = s => {
    if (new RegExp(`^(?:${M})(?:,\\s*(?:${M}))+$`).test(s)) return s.split(/,\s*/).map(k => 'T' + mn(k)).join(', ');   // "Dec, Jan, Feb"
    return s
        .replace(new RegExp(`\\b(${M}) (\\d{1,2}) to (\\d{1,2}), (\\d{4})`, 'g'), (m, k, a, b, y) => `${a}–${b}/${mn(k)}/${y}`)
        .replace(new RegExp(`\\b(${M}) (\\d{1,2})(?:–(\\d{1,2}))?, (\\d{4})`, 'g'), (m, k, a, b, y) => `${a}${b ? '–' + b : ''}/${mn(k)}/${y}`)
        .replace(new RegExp(`\\b(${M}) (\\d{1,2}) (?:&|and) (\\d{1,2})\\b`, 'g'), (m, k, a, b) => `${a} & ${b}/${mn(k)}`)
        .replace(new RegExp(`\\b(${M}) (\\d{1,2})–(\\d{1,2})\\b`, 'g'), (m, k, a, b) => `${a}–${b}/${mn(k)}`)
        .replace(new RegExp(`\\b(${M}) (\\d{1,2})\\b(?!:)`, 'g'), (m, k, a) => `${a}/${mn(k)}`)
        .replace(new RegExp(`\\b(${M})\\s*(?:–|-|to)\\s*(${M})\\b`, 'g'), (m, a, b) => `tháng ${mn(a)}–${mn(b)}`)
        .replace(new RegExp(`\\b(?:early|Early) (${M})\\b`, 'g'), (m, k) => `đầu tháng ${mn(k)}`)
        .replace(new RegExp(`\\b(?:late|Late) (${M})\\b`, 'g'), (m, k) => `cuối tháng ${mn(k)}`)
        .replace(new RegExp(`\\b(?:mid|Mid)-?(${M})\\b`, 'g'), (m, k) => `giữa tháng ${mn(k)}`)
        .replace(new RegExp(`\\b(${M})\\b`, 'g'), (m, k) => `tháng ${mn(k)}`);
};
const names = s => {
    for (const [en, vi] of FRUIT) s = s.replace(new RegExp(`(^|[\\s(🍓🍎🍊🍇🍐🍑🍈🍉🍒🌰🥝🫐])${en.replace(/[()]/g, '\\$&')}(?=$|[\\s:,)])`, 'g'), `$1${vi}`);
    return s.replace(new RegExp(`(^|\\s|\\*\\*)(${Object.keys(FLOWER).join('|')})(?=$|\\s|\\*\\*|,)`, 'g'), (m, p, k) => p + FLOWER[k]);
};
const isJa = s => (s.match(CJK) || []).length > s.replace(/\s/g, '').length * 0.4;

/** Translate one display string. Safe to call on already-Vietnamese text. */
function vi(input) {
    if (input == null) return '';
    let s = norm(String(input));
    if (!s) return s;
    if (isEn() && !HAS_CJK.test(s)) return dm(s);   // the API already speaks English
    const whole = SENT_N.get(s);
    if (whole) return whole;
    // "Central Kyoto (Kyoto, Kansai)" → translate the part before the trailing parenthesis
    const paren = s.match(/^(.+?)(\s*\([^()]*\))$/);
    if (paren && SENT_N.has(paren[1])) return SENT_N.get(paren[1]) + paren[2];
    // per sentence, for notes made of several known sentences
    const parts = s.split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
    if (parts.length > 1 && parts.some(p => SENT_N.has(p))) s = parts.map(p => SENT_N.get(p) || p).join(' ');
    // JMA telop / short weather lines: only when every Japanese word is one we know (prose stays as written)
    if (HAS_CJK.test(s) && !JA_WX.reduce((r, [ja]) => r.split(ja).join(' '), s).match(CJK)) {
        for (const [ja, v] of (isEn() ? JA_WX_EN : JA_WX)) s = s.split(ja).join(` ${v} `);
        return norm(dm(s)).replace(/^(\p{Ll})/u, c => c.toUpperCase());
    }
    if (isEn()) return wxTitle(dm(s), 'Weather in');
    for (const [re, to] of RULES) s = s.replace(re, /** @type {any} */ (to));
    return names(months(dm(s)));
}

// ─── Japanese place names → readable Vietnamese / English ─────────────────
const KANA = { あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko', さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so', た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to', な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho', ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo', ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', を: 'o', ん: 'n', が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo', だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do', ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo', ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po', ゔ: 'vu' };
const YOON = { ゃ: 'a', ゅ: 'u', ょ: 'o' };
/** Hepburn-style romaji for a kana reading (long vowels shortened: どう → do). */
function romaji(kana) {
    const h = kana.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
    let out = '';
    for (let i = 0; i < h.length; i++) {
        const c = h[i], n = h[i + 1];
        if (c === 'っ') { const nx = KANA[n] || ''; out += nx[0] === 'c' ? 't' : nx[0] || ''; continue; }
        if (c === 'ー') continue;
        let r = KANA[c];
        if (r == null) { out += /[\s　・]/.test(c) ? ' ' : /[\w-]/.test(c) ? c : ''; continue; }
        if (YOON[n]) { r = (r === 'shi' ? 'sh' : r === 'chi' ? 'ch' : r === 'ji' ? 'j' : r.slice(0, -1) + 'y') + YOON[n]; i++; }
        if (r === 'n' && /^[aiueoy]/.test(KANA[n] || '')) r = "n'";
        out += r;
    }
    out = out.replace(/ou/g, 'o').replace(/uu/g, 'u').replace(/\s+/g, ' ').trim();
    return out.replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase());
}
const isKana = s => /^[\u3040-\u30ff\s　・ー]+$/.test(s);
// a name ending in one of these is split: "芝公園 / しばこうえん" → Shiba + Park
const SUFFIX = [
    ['植物公園', 'しょくぶつこうえん', 'Vườn thực vật', 'Botanical Garden'], ['植物園', 'しょくぶつえん', 'Vườn thực vật', 'Botanical Garden'],
    ['恩賜庭園', 'おんしていえん', 'Vườn', 'Garden'], ['庭園', 'ていえん', 'Vườn', 'Garden'], ['公園', 'こうえん', 'Công viên', 'Park'],
    ['神社', 'じんじゃ', 'Đền', 'Shrine'], ['神宮', 'じんぐう', 'Đền', 'Shrine'], ['大社', 'たいしゃ', 'Đền', 'Grand Shrine'],
    ['城址', 'じょうし', 'Thành cổ', 'Castle ruins'], ['城跡', 'じょうあと', 'Thành cổ', 'Castle ruins'], ['城', 'じょう', 'Thành', 'Castle'],
    ['の桜並木', 'のさくらなみき', 'Hàng anh đào', 'cherry avenue'], ['桜並木', 'さくらなみき', 'Hàng anh đào', 'cherry avenue'], ['の桜', 'のさくら', 'Anh đào', 'cherry trees'],
    ['緑道', 'りょくどう', 'Đường cây xanh', 'Greenway'], ['並木', 'なみき', 'Hàng cây', 'tree avenue'], ['ダム', 'だむ', 'Đập', 'Dam'],
];
// otherwise the kind of place is read from the name and the whole reading kept ("Chùa Kiyomizudera")
const KIND = [[/神社|大社|神宮|天満宮|八幡宮|稲荷|宮$/, 'Đền', 'Shrine'], [/寺|院|堂|庵|坊|大師/, 'Chùa', 'Temple'], [/公園/, 'Công viên', 'Park'], [/城/, 'Thành', 'Castle'], [/庭園|苑|植物園/, 'Vườn', 'Garden']];
// names with no kana reading (Kawazu cherry spots)
const JA_PLACE = {
    '河津桜原木': ['Cây anh đào Kawazu gốc', 'The original Kawazu cherry tree'], '笹原公園': ['Công viên Sasahara', 'Sasahara Park'],
    '河津桜まつりメイン会場周辺': ['Quanh khu chính của lễ hội anh đào Kawazu', 'Around the main Kawazu Cherry Festival site'],
    '豊泉橋周辺': ['Quanh cầu Hōsen', 'Around Hōsen Bridge'], '館橋下流側の桜並木': ['Hàng anh đào phía hạ lưu cầu Tachi', 'Cherry row downstream of Tachi Bridge'],
    '河津駅前の桜並木': ['Hàng anh đào trước ga Kawazu', 'Cherry row in front of Kawazu Station'], '今井浜温泉周辺': ['Quanh suối nước nóng Imaihama', 'Around Imaihama Onsen'],
    '体感型動物園iZoo周辺': ['Quanh vườn thú iZoo', 'Around iZoo (hands-on zoo)'], '涅槃の桜': ['Cây anh đào Nehan (Niết bàn)', 'Nehan cherry tree'],
    '河津七滝ループ橋の河津桜': ['Anh đào Kawazu ở cầu xoắn Nanadaru', 'Kawazu cherries at Nanadaru Loop Bridge'],
};
/** A Japanese place name (+ optional kana reading) → { title, orig } in the page language, or null when it cannot be made readable. */
function place(name, reading) {
    name = String(name || '').trim(); reading = String(reading || '').trim();
    const en = isEn();
    if (JA_PLACE[name]) return { title: JA_PLACE[name][en ? 1 : 0], orig: name };
    if (!HAS_CJK.test(name) || !reading || !isKana(reading)) return null;
    const orig = `${name} · ${reading}`, r = reading.replace(/\s+/g, '');
    for (const [kj, kn, vi, e] of SUFFIX) if (name.endsWith(kj) && r.endsWith(kn) && r.length > kn.length) {
        const stem = romaji(r.slice(0, -kn.length));
        return { title: en ? `${stem} ${e}` : `${vi} ${stem}`, orig };
    }
    const ro = romaji(reading), k = KIND.find(([re]) => re.test(name));
    return { title: k ? (en ? `${ro} ${k[2]}` : `${k[1]} ${ro}`) : ro, orig };
}

window.THK_VI = { vi, dm, place, romaji };
})();
