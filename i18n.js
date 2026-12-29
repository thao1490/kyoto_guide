/**
 * EN / VI language switch.
 *
 * The page is written in Vietnamese. In English mode this swaps visible text nodes and the title / aria-label /
 * placeholder / alt attributes using the dictionary below (exact strings, then patterns for strings with numbers,
 * then phrase replacements for composed strings). Originals are kept, so switching back is exact.
 * A MutationObserver covers everything rendered later (calendar, discovery panel, date picker, popup card).
 * API text: seasons-vi.js shows the API's own English in EN mode and its Vietnamese translation in VI mode.
 *
 * window.THK_I18N = { lang, set(lang), t(viText) }; fires 'thk-lang' on window when the language changes.
 * Elements marked data-i18n-skip (and their children), lang="ja" and form fields' typed values are left alone.
 */
(() => {
'use strict';
const KEY = 'thk-lang';
const fromUrl = new URLSearchParams(location.search).get('lang');
let lang = fromUrl === 'en' || fromUrl === 'vi' ? fromUrl : (() => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'vi'; } catch { return 'vi'; } })();

const MONTH = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WDAY = { CN: 'Sun', T2: 'Mon', T3: 'Tue', T4: 'Wed', T5: 'Thu', T6: 'Fri', T7: 'Sat' };

// ─── exact strings ─────────────────────────────────────────────────────────
const EN = {
    // head
    'ThaHiKyo — Tha hồ du hí Kyoto': 'ThaHiKyo — Explore Kyoto your way',
    'ThaHiKyo — Tha hồ du hí Kyoto: Cẩm nang bốn mùa, góc đẹp ít người biết và lịch trình gọn gàng cho người Việt.': 'ThaHiKyo — Explore Kyoto your way: a four-season guide, little-known spots and easy itineraries.',
    // header & nav
    'Tha hồ du hí Kyoto': 'Explore Kyoto your way', '· Tha hồ du hí Kyoto': '· Explore Kyoto your way', 'Logo ThaHiKyo': 'ThaHiKyo logo',
    'Góc đẹp': 'Photo Spots',
    'ThaHiKyo là dự án được thực hiện bởi nhóm học viên MBA tại Đại học Doshisha trong khuôn khổ môn học eMarketing.': 'ThaHiKyo is a student project created by a team of MBA students at Doshisha University as part of the eMarketing course.',
    "Kyoto không chỉ có những điểm đến nổi tiếng. Mỗi khu vực còn có những khu vườn, con phố và góc nhỏ mang vẻ đẹp riêng theo mùa. ThaHiKyo giúp bạn khám phá các địa điểm, tham khảo tuyến đi và tìm cảm hứng cho hành trình của mình.": "Kyoto is more than its best-known sights. Each area has gardens, streets and small places with their own seasonal character. ThaHiKyo helps you discover places, explore suggested routes and find ideas for your own trip.",
    "Thành phố Miyazu (宮津市)": "Miyazu City (宮津市)",
    "Quanh năm (đặc biệt là Mùa hè & Mùa thu)": "All year (especially summer and autumn)",
    "Ngắm dải cát phủ thông từ đài quan sát hoặc đi bộ dọc bờ biển. Có thể dành riêng một ngày cho khu Miyazu.": "View the pine-covered sandbar from an observatory or explore it on foot. Allow a full day for the Miyazu area.",
    "Thị trấn Ine, huyện Yosa (与謝郡伊根町)": "Ine Town, Yosa District (与謝郡伊根町)",
    "Quanh năm (đặc biệt là Mùa xuân – Mùa thu)": "All year (especially spring to autumn)",
    "Khám phá làng chài ven vịnh với những ngôi nhà thuyền truyền thống. Tôn trọng đời sống riêng tư vì đây vẫn là khu dân cư đang sinh sống.": "Explore a fishing village known for its traditional boathouses. Please respect residents' privacy; this is a living community.",
    "Thành phố Nantan (南丹市)": "Nantan City (南丹市)",
    "Mùa đông (Lễ hội Đèn lồng Tuyết) & Mùa thu": "Winter (Snow Lantern Festival) and autumn",
    "Một ngôi làng miền núi với những mái nhà tranh truyền thống. Nên kiểm tra phương tiện công cộng và thời tiết trước khi đi.": "A mountain hamlet of traditional thatched-roof houses. Check public transport and weather before travelling.",
    "Thành phố Uji (宇治市)": "Uji City (宇治市)",
    "Mùa xuân (Tháng 4) & Mùa thu (Tháng 11)": "Spring (April) and autumn (November)",
    "Kết hợp tham quan Phượng Hoàng Đường, dạo ven sông Uji và khám phá văn hóa trà của khu vực.": "Combine a visit to the Phoenix Hall with a walk along the Uji River and the area's tea culture.",
    "Thành phố Maizuru (舞鶴市)": "Maizuru City (舞鶴市)",
    "Quanh năm": "All year",
    "Khám phá các nhà kho gạch đỏ lịch sử và không gian ven cảng ở Maizuru.": "Explore historic red-brick warehouses and the harbourfront area in Maizuru.",
    "Thị trấn Wazuka, huyện Soraku (相楽郡和束町)": "Wazuka Town, Soraku District (相楽郡和束町)",
    "Mùa xuân (thu hoạch trà đầu mùa tháng 5) & Mùa hè": "Spring (first tea harvest in May) and summer",
    "Ngắm những đồi chè ở Wazuka. Đây là khu vực sản xuất trà; cần kiểm tra quy định tham quan và đặt trước nếu muốn trải nghiệm tại nông trại.": "See the tea-growing landscape of Wazuka. Check access rules and whether advance booking is needed for farm experiences.",
    "Quận Kita (北区)": "Kita Ward (北区)",
    "Mùa thu (Tháng 11)": "Autumn (November)",
    "Hai ô cửa sổ tròn và vuông tạo khung nhìn rất đặc trưng cho khu vườn; kết hợp câu chuyện lịch sử của trần nhà. Phù hợp với người thích kiến trúc, thiền và nhiếp ảnh.": "A round window and a square window give the garden its distinctive framing, along with the history behind the temple ceiling. Suited to those who enjoy architecture, Zen and photography.",
    "Quanh năm (đặc biệt mùa thu)": "All year (especially autumn)",
    "Vườn khô sử dụng núi Hiei làm cảnh nền; có trần lịch sử và không gian tĩnh, khác với các điểm ngắm cảnh phổ biến.": "A dry garden that uses Mount Hiei as borrowed scenery, with a historic ceiling and a quiet atmosphere unlike the popular viewpoints.",
    "Quận Shimogyo (下京区)": "Shimogyo Ward (下京区)",
    "Mùa xuân & mùa thu (theo file nhóm)": "Spring and autumn (per the team file)",
    "Vườn dạo bộ có ao, cầu, trà thất và cảnh quan thay đổi theo mùa; vị trí thuận tiện gần Kyoto Station.": "A strolling garden with a pond, bridges, tea houses and scenery that changes with the seasons; conveniently close to Kyoto Station.",
    "Quận Nishikyo (西京区)": "Nishikyo Ward (西京区)",
    "Lối vào rợp tre và vườn rêu tạo trải nghiệm ngắn, xanh và yên tĩnh ở phía tây Kyoto.": "A bamboo-lined approach and a moss garden make for a short, green and peaceful visit in western Kyoto.",
    "Quận Sakyo (左京区)": "Sakyo Ward (左京区)",
    "Mùa xuân (Tháng 5–6) & Mùa thu (Tháng 11)": "Spring (May–June) and autumn (November)",
    "Ngôi chùa mở cửa theo mùa nổi tiếng với hình ảnh lá phong phản chiếu như gương trên mặt bàn sơn mài. Chỉ mở cửa trong các đợt tham quan đặc biệt vào mùa xuân/thu.": "A temple that opens seasonally, famous for maple leaves mirrored in a lacquered table top. Open only during special spring and autumn viewing periods.",
    "Quận Fushimi (伏見区)": "Fushimi Ward (伏見区)",
    "Quần thể chùa Di sản Thế giới UNESCO nổi bật với vườn Sanbo-in và ngôi chùa tháp gỗ cổ nhất Kyoto (năm 951), nhưng yên tĩnh hơn hẳn các quận trung tâm.": "A UNESCO World Heritage temple complex known for the Sanbo-in garden and the oldest wooden pagoda in Kyoto (951), yet far quieter than the central wards.",
    "Quận Higashiyama (東山区)": "Higashiyama Ward (東山区)",
    "Mùa thu (Tháng 11) & Quanh năm": "Autumn (November) and all year",
    "Đài quan sát bằng gỗ trên cao thuộc núi Higashiyama, mang đến tầm nhìn toàn cảnh thành phố và có quán trà bằng kính yên tĩnh.": "A raised wooden viewing deck on the Higashiyama mountains with a panorama of the city and a quiet glass tea house.",
    "Quận Ukyo (右京区)": "Ukyo Ward (右京区)",
    "Mùa xuân (anh đào rủ tháng 4) & Mùa thu (Tháng 11)": "Spring (weeping cherry in April) and autumn (November)",
    "Tiểu viện nằm trong quần thể Thiền tông lớn nhất Nhật Bản, sở hữu khu vườn cổ điển \"Motonobu-no-Niwa\" và vườn dạo bộ hiện đại \"Yoko-en\".": "A sub-temple within the largest Zen temple complex in Japan, with the classic \"Motonobu-no-Niwa\" garden and the modern strolling garden \"Yoko-en\".",
    "Thời tiết hiện tại": "Current weather",
    "Nhiệt độ lúc này ở Kyoto:": "Temperature in Kyoto now:",
    "Xem dự báo trước khi đi, nhất là khi lên vùng núi.": "Check the forecast before you go, especially for the mountains.",
    "Dịp đầu năm": "New Year season",
    "Ngày 1–3/1 là dịp đi lễ đầu năm (hatsumode). Các đền chùa lớn thường rất đông.": "1–3 January is the time for the first shrine or temple visit of the year (hatsumode). Major sites are usually very crowded.",
    "Sự kiện đêm giao thừa": "New Year’s Eve event",
    "Đền Yasaka, 31/12: lễ Okera Mairi. Lửa thiêng được trao từ khoảng 19:30 đến 5:00 sáng hôm sau.": "Yasaka Shrine, 31 December: Okera Mairi. The sacred fire is shared from about 19:30 until 5:00 the next morning.",
    "Lưu ý đi lại": "Getting around",
    "Đêm giao thừa, xe buýt và tàu điện ngầm thành phố không chạy xuyên đêm. Tuyến Keihan có chạy xuyên đêm.": "On New Year’s Eve, city buses and the subway do not run all night. The Keihan line does.",
    "Kyoto tuần này": "Kyoto this week",
    "Cập nhật: 27/12/2026": "Updated: 27/12/2026",
    "Chưa có thông tin mới đã được kiểm chứng cho tuần này.": "There is no new verified information for this week yet.",
    "Nguồn:": "Source:",
    "Ảnh:": "Photo:",
    "Khép lại năm cũ, chậm rãi đón năm mới": "Closing the old year, easing into the new",
    "Tuần này Kyoto bước qua giao thừa. Đây là dịp nhiều người đi lễ đền chùa, nên hãy chọn giờ vắng nếu bạn thích không gian yên tĩnh.": "This week Kyoto moves into the new year. Many people visit shrines and temples, so choose a quiet hour if you prefer calm.",
    "Một nét riêng của đêm 31/12: người dân đến đền Yasaka xin lửa thiêng mang về, gọi là Okera Mairi.": "A Kyoto custom on 31 December: people carry home sacred fire from Yasaka Shrine, known as Okera Mairi.",
    "Mẹo đi lại đêm giao thừa": "New Year’s Eve travel tip",
    "Nhiệt độ hiện tại": "Temperature now",
    "Số đo lúc này, không phải dự báo.": "A current reading, not a forecast.",
    "Xe buýt và tàu điện ngầm thành phố không chạy xuyên đêm. Tuyến Keihan có chạy xuyên đêm.": "City buses and the subway do not run all night. The Keihan line does.",
    "Gợi ý nổi bật": "Featured picks",
    "Khám phá một nét đẹp khác của Kyoto": "Discover another side of Kyoto",
    "Ảnh minh họa tạm: vườn đá Ryoan-ji, không phải Shoden-ji": "Temporary illustration: Ryoan-ji rock garden, not Shoden-ji",
    'Xem thêm': 'Read more', 'Thu gọn': 'Show less', 'Chưa có bài chia sẻ nào. Hãy là người đầu tiên kể về chuyến đi của bạn!': 'No stories yet. Be the first to share your trip!', 'Chưa tải được bài chia sẻ. Bạn thử tải lại trang nhé.': 'Could not load the stories. Please reload the page.',
    'Về ThaHiKyo': 'About Us',
    'Các bài bên dưới là bài mẫu minh họa do nhóm ThaHiKyo chuẩn bị. Ngày đăng cũng chỉ mang tính minh họa.': 'The posts below are illustrative samples prepared by the ThaHiKyo team. Their dates are illustrative too.',
    'Quận Yamashina (山科区)': 'Yamashina Ward (山科区)',
    "Gợi ý chia sẻ từ nhóm ThaHiKyo": "Stories from the ThaHiKyo Team",
    "Các bài bên dưới là bài mẫu minh họa do nhóm ThaHiKyo chuẩn bị. Ngày ở bài Maruyama Park, Ine và Mount Hiei lấy theo ngày chụp lưu trong ảnh; ngày ở các bài còn lại chỉ mang tính minh họa.": "The posts below are illustrative samples prepared by the ThaHiKyo team. Dates for Maruyama Park, Ine and Mount Hiei follow the capture date saved in each photo; the other dates are illustrative.",
    'Tiêu điểm': 'Highlights', 'Khám phá Nhật Bản': 'Explore Japan', 'Góc khám phá': 'Discoveries',
    'Khám phá Kyoto theo mùa,': "Explore Kyoto through the seasons", 'chạm góc bình yên.': "and find your own quiet corner.",
    'Tổng hợp gợi ý địa điểm, trải nghiệm theo mùa, lộ trình tham khảo và một số thông tin hữu ích giúp bạn chuẩn bị chuyến đi Kyoto.': 'Places to visit, seasonal experiences, sample routes and useful information to help you prepare for your trip to Kyoto.',
    'Cẩm nang dành cho bạn': 'A guide for you', 'Nhận cẩm nang du hí Kyoto': 'Get the Kyoto travel guide',
    'Gợi ý lộ trình, địa điểm theo mùa và những lưu ý hữu ích để bạn lên kế hoạch khám phá Kyoto thuận tiện hơn.': 'Route ideas, seasonal places and useful tips to make planning your Kyoto trip easier.',
    'Đăng ký nhận cẩm nang': 'Sign up for the guide',
    'Chia sẻ trải nghiệm': 'Share your experience', 'Gửi trải nghiệm thật qua biểu mẫu. Nhóm ThaHiKyo sẽ xem xét trước khi đăng.': 'Send us a real experience through the form. The ThaHiKyo team reviews it before publishing.',
    'Thông tin chỉ được gửi khi bạn bấm nút Gửi trong biểu mẫu.': 'Nothing is sent until you press Submit in the form.', 'Mở trong tab mới': 'Open in a new tab', 'Đóng': 'Close',
    'Khám phá': 'Explore',
    'Điều hướng chính': 'Main navigation', 'Đi ngay lúc này': 'Go right now', 'Lúc này': 'Now', 'Kyoto bốn mùa': 'Kyoto through the seasons', 'Bốn mùa': 'Four Seasons',
    'Góc ít người biết': 'Little-known spots', 'Góc vắng': 'Hidden gems', 'Lịch sự kiện': 'Events', 'Lịch': 'Calendar',
    'Khám phá theo mùa khắp Nhật Bản': 'Seasonal discovery across Japan', 'Khắp Nhật': 'Japan', 'Bản đồ & Lộ trình': 'Maps & routes', 'Bản đồ': 'Map',
    'Chia sẻ từ cộng đồng': 'Community tips', 'Cộng đồng': 'Community', 'Thời tiết thực tế tại Kyoto': 'Live weather in Kyoto', 'Mở menu điều hướng': 'Open navigation menu',
    'Ngôn ngữ / Language': 'Language / Ngôn ngữ',
    // hero
    
    
    'Tìm địa điểm, hoa, mùa hoặc khu vực tại Kyoto': 'Search places, flowers, seasons or areas in Kyoto', 'Tìm nhanh: hoa trà, Enko-ji, Arashiyama, tuyết...': 'Quick search: camellia, Enko-ji, Arashiyama, snow...',
    
    
    
    'Đã ghi nhận!': 'Got it!', 'Mở Google Form nhận PDF →': 'Open the Google Form to get the PDF →',
    // now in Kyoto
    'Đang đẹp & ít người biết ngay lúc này': 'Beautiful & little-known right now', 'Hoa trà Tsubaki mùa đông tại Kyoto': 'Winter camellias (tsubaki) in Kyoto', 'Ít người biết': 'Little-known',
    'Mùa hoa trà (Tsubaki)': 'Camellia season (tsubaki)', 'Đầu mùa nở rộ ở các chùa phía Bắc và Sakyo-ku. Rất yên tĩnh, hợp đi buổi sáng trời quang.': 'Early-season blooms at the temples of northern Kyoto and Sakyo-ku. Very quiet; best on a clear morning.',
    'Xem danh sách địa điểm hoa trà →': 'See camellia spots →', 'Đền Kifune mùa đông': 'Kifune Shrine in winter', 'Hot mùa đông': 'Winter favourite', 'Đền Kifune (Bắc Kyoto)': 'Kifune Shrine (north Kyoto)',
    'Lạnh hơn trung tâm 2–4°C, đèn lồng đỏ dọc bậc đá cực đẹp nếu gặp hôm có tuyết nhẹ.': '2–4°C colder than the city centre; the red lanterns along the stone steps are stunning on a day with light snow.',
    'Mở Google Maps chỉ đường →': 'Get directions in Google Maps →', 'Chùa Tenju-an yên tĩnh gần Nanzen-ji': 'Quiet Tenju-an Temple near Nanzen-ji', 'Dễ đi · Ít đông': 'Easy to reach · Quiet',
    'Chùa Tenju-an (khu Nanzen-ji)': 'Tenju-an Temple (Nanzen-ji area)', 'Nằm sát ga tàu điện ngầm Keage, đi bộ chỉ 7 phút. Vườn rêu và hồ cá koi yên tĩnh hơn nhiều so với khu trung tâm.': 'Just a 7-minute walk from Keage subway station. The moss garden and koi pond are far calmer than the centre.',
    'Tình hình hoa & lá tuần này': 'Flowers & leaves this week', 'Thanh trạng thái để nhóm cập nhật nhanh tiến độ hoa nở / tuyết nhẹ mỗi tuần.': 'A weekly status bar the team updates with bloom / light-snow progress.',
    'Hoa trà (Tsubaki)': 'Camellia (tsubaki)', '● Đang nở rải rác': '● Scattered blooms', 'Lá đỏ muộn (Momiji)': 'Late autumn leaves (momiji)', '● Cuối mùa': '● End of season',
    'Tuyết vùng núi Bắc': 'Snow in the northern mountains', '● Chưa dày, dễ đi': '● Still thin, easy going', 
    
    'Chưa tải được dự báo, bạn xem ở link nguồn bên dưới nhé.': 'Could not load the forecast; please check the source link below.',
    // seasons section
    'Khám phá Kyoto qua bốn mùa': 'Kyoto through the four seasons', '🌸 Mùa Xuân': '🌸 Spring', '🌿 Mùa Hạ': '🌿 Summer', '🍁 Mùa Thu': '🍁 Autumn', '❄️ Mùa Đông': '❄️ Winter', '🌸 Xuân': '🌸 Spring', '🌿 Hạ': '🌿 Summer', '🍁 Thu': '🍁 Autumn', '❄️ Đông': '❄️ Winter',
    'Nhịp khách mùa này': 'Crowds this season', 'Hoa & Sự kiện': 'Flowers & events', 'Thời tiết & Trang phục': 'Weather & what to wear', 'Mẹo né đông': 'Beat-the-crowd tip',
    'Đi chậm, khám phá sâu': 'Slow down, look closer', 'Góc đẹp ít người biết & điểm chụp ảnh': 'Little-known beauty spots & photo points', 'Điểm đến tiêu biểu': 'Signature spots', 'Những nơi Kyoto được yêu thích': "Kyoto's best-loved places",
    'MÙA XUÂN · THÁNG 3 — THÁNG 5': 'SPRING · MARCH — MAY', 'Hoa mơ, Sakura & nhịp xuân dịu nhẹ ven sông Kamo': 'Plum blossoms, sakura & a gentle spring along the Kamo River',
    'Hoa anh đào nở rộ khá ngắn (khoảng 7–10 ngày), tiếp nối là hoa đỗ quyên và tử đằng.': 'Full bloom is short (about 7–10 days), followed by azaleas and wisteria.',
    'Cao điểm khi hoa nở': 'Peak during the bloom', 'Nên đi trước 8h30 sáng': 'Go before 8:30 am', 'Hoa mơ (đầu T3), Sakura (cuối T3 – đầu T4), đỗ quyên & tử đằng (cuối T4 – T5).': 'Plum (early March), sakura (late March – early April), azaleas & wisteria (late April – May).',
    '10–20°C, ngày ấm tối se lạnh. Hợp sơ mi, váy dài phối áo khoác nhẹ.': '10–20°C, warm days and cool evenings. Shirts or long skirts with a light jacket.',
    'Ưu tiên dạo bộ ven sông Kamo sáng sớm để tránh dồn khách ở phố cổ trung tâm.': 'Walk along the Kamo River early in the morning to avoid the crowds in the old town.',
    'Lối đi dạo ven sông': 'Riverside walk', 'Lối đi Nakaragi-no-Michi (Bờ sông Kamo)': 'Nakaragi-no-Michi path (Kamo River bank)', 'Hoa anh đào rủ · Đường dạo thoáng': 'Weeping cherries · Open path', '07:30 — 09:30 sáng': '07:30 — 09:30 am',
    'Con đường lát đá dọc bờ sông rợp tán hoa anh đào rủ xuống hai bên, rất thoáng để đi bộ chậm và chụp ảnh toàn cảnh lối đi.': 'A stone path along the river under weeping cherries on both sides: roomy enough for a slow walk and wide shots of the path.',
    'Điểm nổi bật mùa xuân': 'Spring highlight', 'Đường Triết Học (Philosopher’s Path)': 'Philosopher’s Path', 'Rất được yêu thích · Đông từ giữa sáng': 'Very popular · Busy from mid-morning', 'Trước 08:30 sáng': 'Before 08:30 am',
    'Con đường ven kênh đào rợp sắc hoa xuân, hợp đi dạo sớm khi không khí còn mát lành.': 'A canal-side path full of spring blossoms, lovely for an early walk while the air is still cool.',
    'MÙA HÈ · THÁNG 6 — THÁNG 8': 'SUMMER · JUNE — AUGUST', 'Hoa tú cầu, sắc xanh mướt & lễ hội Gion Matsuri': 'Hydrangeas, lush greenery & the Gion Matsuri',
    'Mùa hè Kyoto rộn ràng lễ hội truyền thống nhưng ban ngày khá oi nóng, phù hợp đi sớm hoặc chiều muộn.': "Kyoto's summer is full of traditional festivals but the days are hot and humid; go early or late in the afternoon.",
    'Đông dịp lễ hội lớn': 'Busy during big festivals', 'Tránh đi ngoài trời 11h–15h': 'Avoid being outdoors 11:00–15:00', 'Hoa tú cầu Ajisai (T6), lễ hội Gion Matsuri (T7) và Gozan Okuribi (16/8).': 'Hydrangeas (June), Gion Matsuri (July) and Gozan Okuribi (16 August).',
    '25–35°C, độ ẩm cao. Ưu tiên đồ linen thoáng mát, ô che nắng và nước uống.': '25–35°C and humid. Light linen, a sun umbrella and plenty of water.', 'Tối diễn ra lễ hội lớn khu trung tâm & ven sông Kamo sẽ rất đông.': 'On big festival nights the centre and the Kamo River banks get very crowded.',
    'Góc mùa tú cầu': 'Hydrangea corner', 'Đền Fujinomori (Fushimi)': 'Fujinomori Shrine (Fushimi)', 'Nhiều tú cầu · Không gian rộng': 'Lots of hydrangeas · Spacious', '08:30 — 10:30 sáng': '08:30 — 10:30 am',
    'Góc nhẹ nhàng ở phía Nam Kyoto để ngắm hoa tú cầu đầu hè trong khuôn viên thoáng đãng.': 'A gentle spot in south Kyoto for early-summer hydrangeas in open grounds.', 'Không khí lễ hội': 'Festival atmosphere', 'Ven sông Kamo': 'Along the Kamo River',
    'Rộn ràng vào chiều tối': 'Lively in the evening', 'Sau 17:00 chiều': 'After 5 pm', 'Nơi người dân địa phương tụ họp hóng mát và tận hưởng không khí mùa hè Kyoto.': 'Where locals gather to cool off and enjoy the Kyoto summer.',
    'MÙA THU · THÁNG 11 — ĐẦU THÁNG 12': 'AUTUMN · NOVEMBER — EARLY DECEMBER', 'Lá phong đỏ (Momiji) & bạch quả vàng rực rỡ': 'Red maples (momiji) & golden ginkgo',
    'Mùa cao điểm nhất năm tại Kyoto. Chọn các chùa vùng Sakyo-ku hoặc đi sớm sẽ dễ chịu hơn nhiều.': "Kyoto's busiest season. Temples in Sakyo-ku or an early start make it much nicer.", 'Cao điểm điểm hot': 'Peak at famous spots',
    'Lá phong đỏ & bạch quả chuyển màu từ vùng núi phía Bắc (giữa T11) xuống nội đô (cuối T11).': 'Maples and ginkgo turn from the northern mountains (mid-November) down to the city (late November).',
    '8–18°C, trời khô ráo, tối lạnh nhanh. Hợp áo len mỏng và áo khoác dáng dài.': '8–18°C, dry, evenings cool down fast. A light sweater and a long coat.', 'Kiểm tra biểu đồ độ đông trên Google Maps trước khi khởi hành.': 'Check the popular-times chart in Google Maps before you set off.',
    'Góc ít đông hơn': 'Less crowded', 'Chùa Enko-ji (Ichijoji)': 'Enko-ji Temple (Ichijoji)', 'Vườn lá đỏ · Không gian gọn gàng': 'Autumn garden · Compact grounds', '08:00 — 09:30 sáng': '08:00 — 09:30 am',
    'Ngôi chùa nhỏ với khung cửa nhìn ra vườn phong đỏ và thảm rêu xanh yên tĩnh.': 'A small temple whose window frames a red maple garden and a quiet carpet of moss.', 'Điểm nổi bật mùa lá đỏ': 'Autumn-leaf highlight', 'Chùa Tofuku-ji': 'Tofuku-ji Temple',
    'Rất nổi tiếng · Dễ đông giữa ngày': 'Very famous · Busy midday', 'Đầu giờ mở cửa': 'Right at opening time', 'Cầu gỗ Tsutenkyo nhìn xuống thung lũng lá phong đỏ rực.': 'The wooden Tsutenkyo bridge looks over a valley of blazing maples.',
    'MÙA ĐÔNG · THÁNG 12 — THÁNG 2': 'WINTER · DECEMBER — FEBRUARY', 'Tuyết nhẹ vùng núi phía Bắc & sắc hoa trà (Tsubaki)': 'Light snow in the northern hills & camellias (tsubaki)',
    'Mùa yên bình nhất năm tại Kyoto, rất dễ tận hưởng không gian tĩnh lặng của các khu vườn thiền.': "Kyoto's calmest season, perfect for enjoying the stillness of Zen gardens.", 'Nhìn chung nhẹ nhàng': 'Generally quiet', 'Đông nhẹ vào cuối tuần': 'A little busier at weekends',
    'Hoa trà đỏ (Tsubaki) trong các vườn chùa, hoa mơ sớm từ tháng 2 và tuyết nhẹ ở Kibune/Ohara.': 'Red camellias in temple gardens, early plum blossoms from February and light snow in Kibune/Ohara.',
    '1–10°C, gió lạnh. Cần áo giữ nhiệt (Heattech), áo phao, khăn choàng và giày chống trượt.': '1–10°C with cold wind. Thermal layers (Heattech), a down jacket, a scarf and non-slip shoes.', 'Lưu ý giờ đóng cửa của một số chùa thường sớm hơn vào mùa đông.': 'Some temples close earlier in winter.',
    'Góc yên tĩnh mùa đông': 'Quiet winter corner', 'Chùa Shisen-do (Sakyo-ku)': 'Shisen-do Temple (Sakyo-ku)', 'Yên tĩnh · Vườn thiền & hoa trà': 'Quiet · Zen garden & camellias', '09:30 — 11:30 sáng': '09:30 — 11:30 am',
    'Không gian nhỏ xinh trên sườn đồi, thích hợp ngồi ngắm vườn thiền giữa ngày đông.': 'A charming hillside spot to sit and gaze at a Zen garden on a winter day.', 'Điểm đặc trưng mùa đông': 'Winter signature', 'Đền Kifune (Kibune)': 'Kifune Shrine (Kibune)',
    'Cảnh đẹp · Lạnh hơn nội đô': 'Scenic · Colder than the city', 'Buổi sáng sớm': 'Early morning', 'Hàng đèn lồng dọc bậc đá lên đền tạo khung cảnh đặc trưng phía Bắc Kyoto.': 'Lanterns lining the stone steps up to the shrine: the classic north-Kyoto view.',
    'Gợi ý mùa': 'Seasonal tip',
    // calendar
    'Ngày nào ở Kyoto có gì?': "What's on in Kyoto, day by day?", 'Bật JavaScript để xem lịch sự kiện.': 'Enable JavaScript to see the event calendar.', 'Lễ hội Kyoto': 'Kyoto festivals', 'Mùa hoa, lá, trăng': 'Flowers, leaves, moon', 'Ngày lễ Nhật': 'Japanese holidays', 'Quốc tế & Việt': 'International & Vietnamese',
    'Chủ nhật': 'Sunday', 'Thứ Hai': 'Monday', 'Thứ Ba': 'Tuesday', 'Thứ Tư': 'Wednesday', 'Thứ Năm': 'Thursday', 'Thứ Sáu': 'Friday', 'Thứ Bảy': 'Saturday',
    'Ngày nghỉ lễ ở Nhật: tàu, điểm tham quan thường đông hơn; ngân hàng, cơ quan đóng cửa.': 'Public holiday in Japan: trains and sights are busier; banks and offices are closed.',
    'Mốc dự báo của Japan Meteorological Corporation, có thể thay đổi khi có dự báo mới.': 'Forecast milestone from Japan Meteorological Corporation; may change with new forecasts.',
    'Dự báo': 'Forecast', 'đang diễn ra': 'ongoing', 'ngày mai': 'tomorrow', 'Hôm nay': 'Today', 'Ngày mai': 'Tomorrow', 'Hôm qua': 'Yesterday', 'hôm nay': 'today',
    '📍 Kyoto · giờ Nhật Bản': '📍 Kyoto · Japan time', 'Vạch màu dưới ô = mùa kéo dài nhiều ngày · 祝 = ngày lễ Nhật · biểu tượng thời tiết = dự báo 7 ngày (giờ Nhật).': 'Coloured bar under a day = multi-day season · 祝 = Japanese holiday · weather icon = 7-day forecast (Japan time).',
    'Sắp diễn ra': 'Coming up', 'Chưa có sự kiện trong 90 ngày tới.': 'No events in the next 90 days.', 'Không có sự kiện đặc biệt trong ngày này.': 'Nothing special on this day.',
    // festival registry (config.js)
    'Kyoto lúc này': 'Kyoto right now', 'Tết Nhật (Oshōgatsu)': 'Japanese New Year (Oshōgatsu)', 'Ba ngày đầu năm: đi hatsumōde ở Fushimi Inari, Yasaka. Nhiều cửa hàng, bảo tàng nghỉ.': 'The first three days of the year: hatsumōde at Fushimi Inari or Yasaka. Many shops and museums close.',
    'Đêm giao thừa': "New Year's Eve", 'Đêm Ōmisoka: nghe chuông chùa Chion-in đánh 108 tiếng (joya no kane).': 'Ōmisoka night: hear the Chion-in temple bell rung 108 times (joya no kane).',
    'Setsubun (ném đậu đuổi quỷ)': 'Setsubun (bean-throwing)', 'Ném đậu đuổi quỷ, lễ ở đền Yoshida và Yasaka, ăn ehōmaki.': 'Throw beans to drive out demons, ceremonies at Yoshida and Yasaka shrines, eat ehōmaki.',
    'Tết Nguyên đán': 'Lunar New Year (Tết)', 'Tết của người Việt. Nhật không nghỉ Tết âm lịch.': 'Vietnamese New Year. Japan does not take a holiday for the lunar new year.', 'Ngày Valentine: ở Nhật thường là nữ tặng sô-cô-la.': "Valentine's Day: in Japan it's usually women who give chocolate.",
    'Mùa hoa anh đào Kyoto': 'Kyoto cherry blossom season', 'Từ khi hoa bắt đầu nở đến khoảng 1 tuần sau khi nở rộ, theo dự báo JMC.': 'From first bloom to about a week after full bloom, per the JMC forecast.',
    'Lễ Phục sinh': 'Easter', 'Lễ Phục sinh, ít không khí lễ hội ở Nhật.': 'Easter; little festive atmosphere in Japan.', 'Tuần lễ Vàng': 'Golden Week', 'Chuỗi ngày nghỉ dài nhất mùa xuân: tàu, khách sạn và điểm tham quan rất đông.': 'The longest holiday run of spring: trains, hotels and sights are very busy.',
    'Ngày Thiếu nhi Nhật (cờ cá chép)': "Japan's Children's Day (carp streamers)", 'Ngày Thiếu nhi: cờ cá chép koinobori treo khắp nơi.': "Children's Day: koinobori carp streamers fly everywhere.",
    'Tanabata (lễ Thất tịch)': 'Tanabata (Star Festival)', 'Lễ Thất tịch: viết điều ước lên giấy tanzaku treo trên cành tre.': 'Star Festival: write wishes on tanzaku strips and hang them on bamboo.',
    'Obon (lễ Vu Lan Nhật)': 'Obon', 'Mùa Vu Lan, nhiều người về quê. Đêm 16/8 có lễ đốt lửa Gozan no Okuribi trên núi.': 'Obon season, when many return to their hometowns. On the night of 16 August the Gozan no Okuribi fires are lit on the hills.',
    'Tsukimi (ngắm trăng)': 'Tsukimi (moon viewing)', 'Đêm ngắm trăng rằm tháng 8 âm lịch, nhiều chùa tổ chức lễ ngắm trăng.': 'Viewing the full moon of the 8th lunar month; many temples hold moon-viewing events.',
    'Tết Trung thu': 'Mid-Autumn Festival', 'Tết Trung thu của người Việt, cùng đêm với Tsukimi.': 'The Vietnamese Mid-Autumn Festival, on the same night as Tsukimi.', 'Halloween: không khí hoá trang, đông nhất ở Osaka và Tokyo.': 'Halloween: costumes everywhere, busiest in Osaka and Tokyo.',
    'Mùa lá đỏ Kyoto': 'Kyoto autumn-leaf season', 'Từ khi lá ngân hạnh vàng đến khoảng 12 ngày sau đỉnh lá phong, theo dự báo JMC.': 'From the ginkgo turning gold to about 12 days after the maple peak, per the JMC forecast.',
    'Mùa lễ hội ánh sáng': 'Illumination season', 'Mùa đèn trang trí mùa đông ở các phố, chùa và vườn.': 'Winter illuminations in streets, temples and gardens.', 'Giáng sinh': 'Christmas', 'Giáng sinh: không phải ngày nghỉ ở Nhật, phố xá trang trí rực rỡ.': 'Christmas: not a holiday in Japan, but the streets are brightly decorated.',
    'Tết Dương lịch': "New Year's Day", 'Ngày Thành nhân': 'Coming of Age Day', 'Ngày Quốc khánh': 'National Foundation Day', 'Sinh nhật Thiên hoàng': "Emperor's Birthday", 'Xuân phân': 'Vernal Equinox Day', 'Ngày Chiêu Hòa': 'Shōwa Day',
    'Ngày Hiến pháp': 'Constitution Day', 'Ngày Xanh': 'Greenery Day', 'Ngày Thiếu nhi': "Children's Day", 'Ngày của Biển': 'Marine Day', 'Ngày của Núi': 'Mountain Day', 'Ngày Kính lão': 'Respect for the Aged Day', 'Thu phân': 'Autumnal Equinox Day',
    'Ngày Thể thao': 'Sports Day', 'Ngày Văn hóa': 'Culture Day', 'Ngày Cảm tạ Lao động': 'Labour Thanksgiving Day', 'Ngày nghỉ quốc dân': "Citizens' Holiday", 'Nghỉ bù': 'Substitute holiday',
    'Tiểu hàn': 'Minor Cold', 'Đại hàn': 'Major Cold', 'Lập xuân': 'Start of Spring', 'Vũ thủy': 'Rain Water', 'Kinh trập': 'Awakening of Insects', 'Cốc vũ': 'Grain Rain', 'Lập hạ': 'Start of Summer', 'Tiểu mãn': 'Grain Buds',
    'Mang chủng': 'Grain in Ear', 'Hạ chí': 'Summer Solstice', 'Tiểu thử': 'Minor Heat', 'Đại thử': 'Major Heat', 'Lập thu': 'Start of Autumn', 'Xử thử': 'End of Heat', 'Bạch lộ': 'White Dew', 'Hàn lộ': 'Cold Dew', 'Sương giáng': 'Frost Descent',
    'Lập đông': 'Start of Winter', 'Tiểu tuyết': 'Minor Snow', 'Đại tuyết': 'Major Snow', 'Đông chí': 'Winter Solstice',
    // discovery panel
    'Khắp Nhật Bản': 'Across Japan', 'Hoa anh đào, lá đỏ, lễ hội, hái quả và thời tiết, cập nhật từ dữ liệu dự báo mới nhất.': 'Cherry blossoms, autumn leaves, festivals, fruit picking and weather, from the latest forecast data.',
    'Chủ đề': 'Topic', 'Kiểu xem': 'View', 'Tỉnh': 'Prefecture', 'Mọi tỉnh': 'All prefectures', 'Thành phố': 'City', 'Mọi thành phố': 'All cities', 'Ngày đi': 'Travel dates', 'Từ ngày': 'From', 'Đến ngày': 'To',
    'Loại cây': 'Tree', 'Tất cả': 'All', '🍁 Lá phong (momiji)': '🍁 Maple (momiji)', '💛 Ngân hạnh (ichō)': '💛 Ginkgo (ichō)', 'Loại hoa': 'Flower', 'Mơ (ume)': 'Plum (ume)', 'Cải dầu (nanohana)': 'Rapeseed (nanohana)',
    'Tử đằng (fuji)': 'Wisteria (fuji)', 'Diên vĩ (hanashōbu)': 'Iris (hanashōbu)', 'Cẩm tú cầu (ajisai)': 'Hydrangea (ajisai)', 'Oải hương': 'Lavender', 'Hướng dương': 'Sunflower', 'Cánh bướm (cosmos)': 'Cosmos',
    'Loại lễ hội': 'Festival type', '🎆 Pháo hoa': '🎆 Fireworks', '🏮 Lễ hội truyền thống': '🏮 Traditional festivals', '❄️ Lễ hội mùa đông': '❄️ Winter festivals', 'Xóa bộ lọc': 'Clear filters', 'Dữ liệu từ': 'Data from',
    'và Japan Meteorological Corporation; tên địa điểm giữ nguyên tiếng Nhật/Anh. Ngày nở hoa, lá đỏ là dự báo, hãy kiểm tra lại trước khi đi.': 'and Japan Meteorological Corporation; place names are kept in Japanese/English. Bloom and leaf dates are forecasts, so check again before you go.',
    'Hoa anh đào': 'Cherry blossoms', 'Theo thành phố': 'By city', 'Tình hình hiện tại': 'Right now', 'Hợp ngày đi': 'For your dates', 'Điểm ngắm theo tỉnh': 'Spots by prefecture', 'Kawazu nở sớm': 'Early Kawazu cherries',
    'Lá đỏ': 'Autumn leaves', 'Đang đẹp': 'Looking good now', 'Hoa theo mùa': 'Seasonal flowers', 'Điểm ngắm hoa': 'Flower spots', 'Lễ hội': 'Festivals', 'Lễ hội & pháo hoa': 'Festivals & fireworks', 'Hái quả': 'Fruit picking',
    'Quả đang mùa': 'Fruit in season', 'Nông trại': 'Farms', 'Thời tiết': 'Weather', 'Dự báo 3 ngày': '3-day forecast', 'Theo chuyến đi': 'By trip', 'Mọi thứ trong chuyến': 'Everything on your trip',
    'Chọn ngày đi (tối đa khoảng 2 tháng) để xem kết quả.': 'Pick travel dates (up to about 2 months) to see results.', 'Chọn một tỉnh để xem các điểm ngắm.': 'Pick a prefecture to see its viewing spots.', 'Chọn tỉnh hoặc thành phố để xem dự báo.': 'Pick a prefecture or city to see the forecast.',
    'Ngày bắt đầu phải trước ngày kết thúc.': 'The start date must be before the end date.', 'Không có dữ liệu cho lựa chọn này.': 'No data for this selection.', 'Thử lại': 'Try again', 'Đang tải': 'Loading',
    'Không có thành phố nào nở hoa trong khoảng ngày / nơi đã chọn. Mùa anh đào ở Nhật thường từ cuối tháng 3 đến đầu tháng 5.': 'No city blooms in the chosen dates / place. Cherry blossom season in Japan usually runs from late March to early May.',
    'Không có thành phố nào có lá đẹp trong khoảng ngày / nơi đã chọn. Mùa lá đỏ ở Nhật thường từ tháng 10 đến giữa tháng 12.': 'No city has good colour in the chosen dates / place. Autumn-leaf season in Japan usually runs from October to mid-December.',
    'Đã qua': 'Over', 'Nở rộ': 'Full bloom', 'Đang nở': 'Blooming', 'Sắp nở': 'Blooming soon', 'Chưa nở': 'Not yet', 'đúng như mọi năm': 'same as a normal year', 'Bắt đầu nở': 'First bloom', 'đã kết thúc': 'ended',
    'thành phố quan trắc · dự báo của Japan Meteorological Corporation': 'observation cities · forecast by Japan Meteorological Corporation', 'Theo vùng': 'By region', 'Theo ngày nở': 'By bloom date', 'Theo ngày đẹp': 'By best date',
    'bắt đầu nở → nở rộ': 'first bloom → full bloom', 'nở rộ (đẹp nhất ~1 tuần)': 'full bloom (best for ~1 week)', 'Đang đẹp nhất': 'At its best', 'Đang chuyển màu': 'Turning', 'Chưa tới mùa': 'Not in season yet',
    '🍁 Lá phong': '🍁 Maple', '💛 Ngân hạnh': '💛 Ginkgo', 'dự báo': 'forecast', 'đã quan sát': 'observed', '🍁 Bản đồ dự báo lá phong': '🍁 Maple forecast map', '💛 Bản đồ dự báo ngân hạnh': '💛 Ginkgo forecast map', 'ngân hạnh vàng': 'ginkgo gold',
    'Thời gian': 'When', 'Địa điểm': 'Location', 'Khách': 'Visitors', 'Ghi chú': 'Note', 'Địa chỉ': 'Address', 'Mùa': 'Season', 'Đẹp nhất': 'Peak months', 'Vùng nổi bật': 'Best regions', 'Cao điểm': 'Peak',
    'Thời điểm đẹp': 'Best time', 'Trang chính thức': 'Official site', 'Liên kết': 'Link', 'Loại quả': 'Fruits', 'Đặt chỗ': 'Booking', 'Đường đi': 'Access', 'Giờ mở cửa': 'Hours', 'Giá': 'Price', 'Trạng thái': 'Status', 'Tọa độ': 'GPS',
    'Bắt đầu đẹp': 'Colour begins', 'Kết thúc': 'Ends', 'Đã hết mùa': 'Season over', 'Đang rụng': 'Falling', 'Còn nụ': 'In bud', 'Bắt đầu đổi màu': 'Starting to turn', '📍 Bản đồ': '📍 Map', '(tiếng Nhật)': '(in Japanese)', '🍂 Hỗn hợp': '🍂 Mixed',
    'Nụ → nở': 'Bud → bloom', 'Độ nở rộ': 'Full bloom', 'Nhận định của cơ quan khí tượng': 'Weather agency commentary', 'Nhận định gốc của JMC': 'Original JMC commentary', 'Nhận định gốc': 'Original commentary',
    '🍁 Bản đồ lá phong': '🍁 Maple map', '💛 Bản đồ ngân hạnh': '💛 Ginkgo map', 'Lọc kết quả': 'Filter results', 'Sắp xếp': 'Sort',
    // date picker
    'Chọn ngày đi': 'Choose travel dates', 'Cuối tuần này': 'This weekend', '7 ngày tới': 'Next 7 days', '14 ngày tới': 'Next 14 days', 'Tháng này': 'This month', 'Tháng sau': 'Next month',
    '🌸 Mùa anh đào Kyoto': '🌸 Kyoto cherry season', '🍁 Mùa lá đỏ Kyoto': '🍁 Kyoto autumn-leaf season', 'chọn ngày về': 'pick the end date', 'Chọn ngày đến, rồi ngày về': 'Pick a start date, then an end date', 'Xóa': 'Clear', 'Áp dụng': 'Apply',
    'Tháng trước': 'Previous month',
    // popup card & effects (app.js)
    'Không khí Kyoto lúc này': 'Kyoto atmosphere right now', 'Đang tải thời tiết…': 'Loading weather…', 'Mở thông tin Kyoto lúc này': 'Open Kyoto right now', '📅 Xem lịch': '📅 Open calendar', '(không đổi dữ liệu thật)': '(real data unchanged)',
    'Trời quang': 'Clear', 'Có mây': 'Cloudy', 'Nhiều mây': 'Overcast', 'Sương mù': 'Fog', 'Mưa phùn': 'Drizzle', 'Có mưa': 'Rain', 'Mưa to': 'Heavy rain', 'Dông': 'Thunderstorm', 'Có tuyết': 'Snow', 'Tuyết dày': 'Heavy snow', 'Bão tuyết': 'Blizzard',
    'Trời nắng': 'Sunny', 'Ít mây': 'Partly cloudy', 'Mưa rào': 'Showers',
    'bình minh': 'dawn', 'ban ngày': 'daytime', 'hoàng hôn': 'sunset', 'buổi tối': 'evening', 'vừa kết thúc': 'just ended',
    'Ẩn hiệu ứng': 'Hide effects', 'Bật hiệu ứng': 'Show effects', 'Thu gọn': 'Collapse', 'Đóng': 'Close',
    'Trời có thể tạnh trong vài giờ tới.': 'The rain may stop in the next few hours.', 'Đang có dông, hạn chế ra ngoài và tránh khu vực trống trải.': 'Thunderstorms now: limit time outside and avoid open areas.',
    // maps & routes
    'Bản đồ & Tuyến đi gợi ý': 'Maps & suggested routes', 'Chọn khu vực để xem bản đồ & lộ trình tiện nhất': 'Pick an area for its map & easiest route', 'Mở Google Maps →': 'Open Google Maps →', 'Bản đồ khu vực Kyoto': 'Kyoto area map',
    'Phía Đông': 'East', 'Phía Tây': 'West', 'Phía Bắc': 'North', 'Phía Nam': 'South', 'Tuyến đi gợi ý': 'Suggested route', 'Di chuyển:': 'Getting there:', 'Mẹo nhỏ:': 'Tip:',
    'Xem chỉ đường trên Google Maps': 'See directions in Google Maps', 'Mở Google Maps xem độ đông & đường đi': 'Open Google Maps for crowds & directions',
    'Đông Kyoto — Higashiyama & Sakyo-ku': 'East Kyoto — Higashiyama & Sakyo-ku', 'Google Maps: Đông Kyoto (Higashiyama)': 'Google Maps: East Kyoto (Higashiyama)', '08:00 Chùa Enko-ji (né đông sáng sớm)': '08:00 Enko-ji Temple (beat the morning crowds)',
    '09:30 Shisen-do (đi bộ 5 phút)': '09:30 Shisen-do (5-minute walk)', '11:00 Dạo đường Triết Học & ăn trưa gần Nanzen-ji': "11:00 Stroll the Philosopher's Path & lunch near Nanzen-ji", 'Keihan Main Line hoặc xe buýt thành phố số 5, 17.': 'Keihan Main Line or city bus 5 or 17.',
    'Đi từ phía Bắc (Ichijoji) đi xuống trung tâm sẽ ngược dòng khách đông.': 'Starting in the north (Ichijoji) and heading to the centre keeps you against the flow of crowds.',
    'Tây Kyoto — Arashiyama & Saga': 'West Kyoto — Arashiyama & Saga', 'Google Maps: Tây Kyoto (Arashiyama)': 'Google Maps: West Kyoto (Arashiyama)', '08:00 Bờ sông Katsura & cầu Togetsukyo': '08:00 Katsura riverbank & Togetsukyo Bridge',
    '09:00 Rừng tre Sagano -> đi sâu lên Saga-Toriimoto': '09:00 Sagano bamboo grove -> on up to Saga-Toriimoto', '11:30 Nghỉ chân & café khu yên tĩnh phía Bắc': '11:30 Rest & coffee in the quiet northern area', 'JR Sagano Line (~17 phút từ ga Kyoto).': 'JR Sagano Line (~17 minutes from Kyoto Station).',
    'Trục đường chính đông từ 9h30; rẽ lên Saga-Toriimoto sẽ thoáng hơn hẳn.': 'The main street gets busy from 9:30; turning up to Saga-Toriimoto is much quieter.',
    'Bắc Kyoto — Kibune & Ohara': 'North Kyoto — Kibune & Ohara', 'Google Maps: Bắc Kyoto (Kibune)': 'Google Maps: North Kyoto (Kibune)', '08:30 Tàu Eizan đi ga Kibuneguchi': '08:30 Eizan train to Kibuneguchi Station',
    '09:15 Tham quan đền Kifune & chụp bậc đèn lồng': '09:15 Visit Kifune Shrine & photograph the lantern steps', '11:30 Quay về hoặc kết hợp làng cổ Ohara buổi chiều': '11:30 Head back, or add the old village of Ohara in the afternoon',
    'Tàu Eizan từ ga Demachiyanagi hoặc bus số 17 đi Ohara.': 'Eizan train from Demachiyanagi Station, or bus 17 to Ohara.', 'Nhiệt độ thấp hơn trung tâm 2–4°C; nhớ kiểm tra giờ chuyến bus về.': "2–4°C colder than the centre; check the last bus times back.",
    '08:30 Đền Fushimi Inari (đi sớm thoáng cổng Torii)': '08:30 Fushimi Inari Shrine (early = empty torii gates)', '10:30 Xuống tàu đến Uji (~20 phút)': '10:30 Train down to Uji (~20 minutes)',
    '11:00 Chùa Byodo-in & thưởng thức Matcha ven sông Uji': '11:00 Byodo-in Temple & matcha by the Uji River', 'JR Nara Line hoặc Keihan Main Line.': 'JR Nara Line or Keihan Main Line.', 'Lộ trình 1 tuyến tàu thẳng, rất dễ đi và không phải đổi xe nhiều.': 'One straight train line: very easy, with few changes.',
    // community
    'Cộng đồng Việt tại Kyoto': 'The Vietnamese community in Kyoto', 'Ghi nhận thực tế từ người đi trước': 'Real notes from people who went before you', 'Gửi nhanh trực tiếp trên trang hoặc gắn thẻ': 'Post right here or tag',
    'trên mạng xã hội — không bắt buộc điền Google Form.': 'on social media. No Google Form needed.', 'Chia sẻ nhanh': 'Quick share', 'Gửi kèm ảnh (tùy chọn)': 'Attach a photo (optional)', 'Địa điểm (vd: Enko-ji...)': 'Place (e.g. Enko-ji...)',
    'Khá vắng, dễ chụp ảnh': 'Fairly quiet, easy photos', 'Màu lá / hoa đang đẹp': 'Leaves / flowers looking great', 'Bắt đầu đông, nên đi sớm': 'Getting busy, go early', 'Rất đông khách tham quan': 'Very crowded', 'Tên bạn': 'Your name', 'Đăng': 'Post',
    'Khá vắng': 'Fairly quiet', 'Cảnh đẹp': 'Beautiful', 'Lưu ý đông': 'Crowd alert', '← Trước': '← Previous', 'Tiếp →': 'Next →', 'Xem chia sẻ trước': 'Previous post', 'Xem chia sẻ tiếp theo': 'Next post',
    'Chùa Enko-ji': 'Enko-ji Temple', 'Khu vườn nhìn từ phòng thiền rất yên tĩnh, đi sớm cực thích.': 'The garden seen from the meditation hall is so peaceful; going early is a treat.', 'Khu vực Arashiyama': 'Arashiyama area',
    'Tuyến chính đông từ giữa sáng, đi lên phía sau thoáng hơn hẳn.': 'The main route gets busy from mid-morning; the back streets are much quieter.', 'Đền Kifune': 'Kifune Shrine', 'Đường lên núi lạnh hơn trung tâm, bậc thang đèn lồng rất đẹp.': 'The mountain road is colder than the centre; the lantern steps are gorgeous.',
    'Làng cổ Ohara': 'Ohara old village', 'Không khí vùng núi phía Bắc nhẹ nhàng, rất hợp đi chậm.': 'The northern hills feel gentle, perfect for a slow day.', 'Thành viên': 'Member', 'Chia sẻ mới từ cộng đồng ThaHiKyo.': 'A new tip from the ThaHiKyo community.',
    'Chia sẻ cộng đồng': 'Community tip', '0 thẻ': '0 tags', 'chưa có': 'n/a',
    'Cuối tuần / ngày lễ: điểm nổi tiếng sẽ đông hơn, nên đi sớm.': 'Weekend / holiday: famous spots get busier, go early.', 'Ngày thường: tham quan thoáng hơn.': 'Weekday: sightseeing is calmer.',
    'Tiếng Việt': 'Tiếng Việt', 'Trang chính thức →': 'Official site →', 'Tắt hiệu ứng': 'Turn off effects', 'Bật hiệu ứng': 'Turn on effects', 'Tiết khí': 'Solar term',
    'Lọc loại sự kiện': 'Filter event types', 'Kiểu bản đồ': 'Map type', '🗺️ Theo khu vực': '🗺️ By area', '📍 Toàn cảnh sự kiện': '📍 All events', 'Loại địa điểm': 'Place type', 'Hoa theo mùa': 'Seasonal flowers',
    'Mọi thời điểm': 'Any time', '30 ngày tới': 'Next 30 days', 'Theo tháng': 'By month', 'Bản đồ toàn cảnh Kyoto': 'Kyoto overview map', 'Đang tải dữ liệu…': 'Loading data…', 'Đang diễn ra': 'Ongoing',
    'Không có địa điểm nào trong khoảng thời gian / loại đã chọn.': 'No places in the chosen time / type.', 'trong 30 ngày tới': 'within 30 days', 'sau đó': 'later', 'đã qua': 'over', 'đang diễn ra': 'ongoing',
    'Google Maps ↗': 'Google Maps ↗', 'Dữ liệu: Japan in Seasons': 'Data: Japan in Seasons', 'Trang chính thức ↗': 'Official site ↗', '☔ Khả năng mưa': '☔ Chance of rain', 'Tết Nhật': 'Japanese New Year', 'Đang trong mùa': 'In season now', 'Không tải được renderer.js': 'Could not load renderer.js', 'Đang hiển thị': 'Showing',
    '07:30 — 09:30 sáng': '07:30 — 09:30 am', '08:30 — 10:30 sáng': '08:30 — 10:30 am', '08:00 — 09:30 sáng': '08:00 — 09:30 am', '09:30 — 11:30 sáng': '09:30 — 11:30 am',
};

// ─── strings with numbers / dates ─────────────────────────────────────────
const plural = (n, w) => `${n} ${w}${+n === 1 ? '' : 's'}`;
const WXV = { 'có dông': 'thunderstorms', 'có tuyết': 'snow', 'có mưa': 'rain', 'nắng đẹp': 'sunny', 'nhiều mây': 'cloudy' };
/** @type {Array<[RegExp, string | ((...a: string[]) => string)]>} */
const PAT = [
    [/^(Chủ nhật|Thứ Hai|Thứ Ba|Thứ Tư|Thứ Năm|Thứ Sáu|Thứ Bảy) (\d{1,2}\/\d{1,2})(, ngày lễ)?(?:, (\d+) sự kiện)?$/, (m, d, dt, h, n) => `${EN[d]} ${dt}${h ? ', holiday' : ''}${n ? ', ' + plural(n, 'event') : ''}`],
    [/^🌸 Nở rộ (.+)$/, '🌸 Full bloom $1'], [/^Bắt đầu nở (\S+)$/, 'First bloom $1'], [/^Bắt đầu nở (\S+) → nở rộ (\S+)$/, 'First bloom $1 → full bloom $2'],
    [/^Nở rộ, đẹp nhất: (.+)$/, 'Full bloom, at its best: $1'], [/^Lá phong đẹp nhất: (.+)$/, 'Maple at its best: $1'], [/^Ngân hạnh vàng đẹp nhất: (.+)$/, 'Ginkgo at its best: $1'],
    [/^(\d+) địa điểm$/, (m, n) => plural(n, 'place')], [/^Chưa tải được: (.+)$/, 'Could not load: $1'], [/^Không tải được bản đồ: (.+)$/, 'Could not load the map: $1'],
    [/^📅 (.+?)( · (đẹp nhất|nở rộ) (\S+))?$/, (m, d, x, w, p) => `📅 ${d}${x ? ` · ${w === 'nở rộ' ? 'full bloom' : 'peak'} ${p}` : ''}`],
    [/^(Lễ hội|Hoa anh đào|Lá đỏ|Hoa theo mùa|Hái quả) · (.+)$/, (m, k, x) => `${EN[k]} · ${x}`],
    [/^· Ngày hoa, lá là dự báo; ngày lễ hội và mùa hái quả lấy theo năm gần nhất\.$/, '· Flower and leaf dates are forecasts; festival and fruit-season dates are for the nearest year.'],
    [/^Khả năng mưa theo khung giờ: (.+)$/, 'Chance of rain by time slot: $1'],
    [/^Độ nổi tiếng (\d)\/3$/, 'Popularity $1/3'], [/^Độ nổi tiếng (\d) trên 3$/, 'Popularity $1 out of 3'], [/^\(trung bình (.+)\)$/, '(avg $1)'],
    [/^(.+), (-?\d+)°C$/, (m, w, c) => `${EN[w] || w}, ${c}°C`],
    [/^Tháng (\d{1,2})\/(\d{4})$/, (m, mo, y) => `${MONTH[+mo]} ${y}`],
    [/^Gợi ý nổi bật · Tháng (\d{1,2})\/(\d{4})$/, (m, mo, y) => `Highlights · ${MONTH[+mo]} ${y}`],
    [/^Bắt đầu nở: (.+) · Nở rộ: (.+)$/, (m, a, b) => `First bloom: ${a.replace('chưa có', 'n/a')} · Full bloom: ${b.replace('chưa có', 'n/a')}`],
    [/^(·\s*)?còn (\d+) ngày$/, (m, p, n) => `${p || ''}in ${plural(n, 'day')}`], [/^Còn (\d+) ngày$/, (m, n) => `In ${plural(n, 'day')}`], [/^(\d+) ngày trước$/, (m, n) => `${plural(n, 'day')} ago`],
    [/^(·\s*)?(\d+) ngày$/, (m, p, n) => `${p || ''}${plural(n, 'day')}`], [/^(·\s*)?đến (.+)$/, (m, p, d) => `${p || ''}until ${d}`],
    [/^sớm (\d+) ngày so với TB$/, (m, n) => `${plural(n, 'day')} earlier than average`], [/^muộn (\d+) ngày so với TB$/, (m, n) => `${plural(n, 'day')} later than average`],
    [/^thành phố · dự báo JMC phát hành (.*)$/, 'cities · JMC forecast issued $1'], [/^lá phong đẹp \(~(\d+) ngày\)$/, 'maple at its best (~$1 days)'],
    [/^Xem thêm (\d+)$/, 'Show $1 more'], [/^Lọc trong (\d+) kết quả…$/, 'Filter $1 results…'], [/^Gợi ý mùa \((.+)\)$/, 'Seasonal tip ($1)'], [/^Kyoto lúc này · (.+)$/, 'Kyoto right now · $1'],
    [/^Không tải được: (.*)$/, 'Could not load: $1'], [/^Chưa tìm thấy kết quả cho "(.*)$/, 'No results for "$1'], [/^(\d+) thẻ$/, (m, n) => plural(n, 'tag')],
    [/^Gió rất mạnh \((\d+) km\/h\)\.$/, 'Very strong wind ($1 km/h).'], [/^Gió mạnh \((\d+) km\/h\), cẩn thận ô dù\.$/, 'Strong wind ($1 km/h); careful with umbrellas.'],
    [/^Mưa rất to \(([\d.]+) mm\/giờ\)\.$/, 'Very heavy rain ($1 mm/h).'], [/^Mưa to \(([\d.]+) mm\/giờ\)\.$/, 'Heavy rain ($1 mm/h).'],
    [/^Nắng nóng (\S+)°C, uống đủ nước và tránh nắng trưa\.$/, 'Hot: $1°C. Drink plenty and avoid the midday sun.'], [/^Rét đậm (\S+)°C, đường có thể đóng băng\.$/, 'Very cold: $1°C. Roads may be icy.'],
    [/^(.+?) có thể bắt đầu trong khoảng (\d+) giờ tới \((\d+)%\)\.$/i, (m, w, h, p) => { const e = WXV[w.toLowerCase()] || w; return `${e[0].toUpperCase() + e.slice(1)} may start within about ${plural(h, 'hour')} (${p}%).`; }],
    [/^Ngày mai (.+?), (\S+)–(\S+)°C, khả năng mưa (\d+)%\.$/, (m, w, a, b, p) => `Tomorrow: ${WXV[w] || w}, ${a}–${b}°C, ${p}% chance of rain.`],
];
// ─── phrase replacements for composed strings (applied only when a node still has Vietnamese) ─
/** @type {Array<[RegExp, string | ((...a: string[]) => string)]>} */
const PART = [
    [/Dự báo (-?\d+)–(-?\d+)°C · mưa (\d+)%/g, 'Forecast $1–$2°C · rain $3%'], [/Ngày mai có (mưa|tuyết|dông), /g, (m, w) => `Tomorrow: ${{ mưa: 'rain', tuyết: 'snow', dông: 'thunderstorms' }[w]}, `], [/khả năng mưa (\d+)%/g, '$1% chance of rain'],
    [/Mùa hoa, lá, trăng/g, 'Flowers, leaves, moon'], [/Quốc tế & Việt/g, 'International & Vietnamese'], [/Lễ hội Kyoto/g, 'Kyoto festivals'], [/Ngày lễ Nhật/g, 'Japanese holidays'], [/· trang này/g, '· this site'],
    [/lá phong đẹp từ /g, 'maple best from '], [/ngân hạnh đẹp từ /g, 'ginkgo best from '], [/Trời có thể tạnh/g, 'Rain may stop'],
    [/Anh đào (\S+) bắt đầu nở/g, '$1 cherries: first bloom'], [/Anh đào (\S+) nở rộ/g, '$1 cherries: full bloom'], [/Ngân hạnh (\S+) vàng đẹp nhất/g, '$1 ginkgo at its best'], [/Lá phong (\S+) đỏ đẹp nhất/g, '$1 maples at their best'],
    [/\(dự báo\)/g, '(forecast)'], [/đang diễn ra, đến /g, 'ongoing, until '], [/còn (\d+) ngày/g, (m, n) => `in ${plural(n, 'day')}`], [/(\d+) ngày trước/g, (m, n) => `${plural(n, 'day')} ago`], [/đã kết thúc /g, 'ended '],
    [/· theo dự báo JMC/g, '· per JMC forecast'], [/theo dự báo JMC/g, 'per JMC forecast'], [/Đang hiển thị: /g, 'Showing: '], [/ \(mây báo trước, chưa phải mưa thật\)/g, ' (clouds ahead of the rain, not rain yet)'],
    [/Nguồn: /g, 'Source: '], [/đang tải…/g, 'loading…'], [/CHẾ ĐỘ XEM THỬ/g, 'PREVIEW MODE'], [/(^|\s)đến (\d)/g, '$1until $2'], [/(^|\s)từ (\d)/g, '$1from $2'],
    [/bắt đầu nở/g, 'first bloom'], [/nở rộ/g, 'full bloom'], [/lá phong/g, 'maple'], [/ngân hạnh/g, 'ginkgo'], [/ đẹp từ /g, ' best from '], [/đã qua/g, 'over'], [/đang đẹp nhất/g, 'at its best'], [/đang chuyển màu/g, 'turning'], [/chưa tới mùa/g, 'not in season yet'],
    [/cánh anh đào/g, 'cherry petals'], [/cánh hoa xuân/g, 'spring petals'], [/lá đỏ/g, 'red leaves'], [/lá xanh/g, 'green leaves'], [/bông tuyết trang trí/g, 'decorative snowflakes'], [/đèn lồng đỏ/g, 'red lanterns'], [/đèn lồng/g, 'lanterns'],
    [/đèn trang trí/g, 'string lights'], [/ánh lấp lánh/g, 'sparkles'], [/pháo hoa/g, 'fireworks'], [/cờ cá chép/g, 'carp streamers'], [/giấy màu/g, 'confetti'], [/đậu ném/g, 'thrown beans'], [/mặt quỷ oni/g, 'oni masks'], [/trái tim/g, 'hearts'],
    [/giấy ước tanzaku/g, 'tanzaku wishes'], [/sao lấp lánh/g, 'twinkling stars'], [/cỏ susuki/g, 'susuki grass'], [/trứng màu/g, 'painted eggs'], [/tàn lửa/g, 'embers'], [/đom đóm/g, 'fireflies'], [/\bdơi\b/g, 'bats'],
    [/\bmưa\b/g, 'rain'], [/\btuyết\b/g, 'snow'], [/\bmây\b/g, 'clouds'], [/\bsương\b/g, 'mist'], [/\bchớp\b/g, 'lightning'], [/\bnắng\b/g, 'sun'], [/\btrăng\b/g, 'moon'], [/\bgió\b/g, 'wind'],
    [/hôm nay/g, 'today'], [/ngày mai/g, 'tomorrow'], [/vừa kết thúc/g, 'just ended'], [/đang diễn ra/g, 'ongoing'], [/ngày (\d+)/g, 'day $1'],
    [/Chủ nhật, /g, 'Sunday, '], [/Thứ Hai, /g, 'Monday, '], [/Thứ Ba, /g, 'Tuesday, '], [/Thứ Tư, /g, 'Wednesday, '], [/Thứ Năm, /g, 'Thursday, '], [/Thứ Sáu, /g, 'Friday, '], [/Thứ Bảy, /g, 'Saturday, '],
    [/, ngày lễ/g, ', holiday'],     [/ · ngày dự kiến/g, ' · expected date'], [/Dự báo (-?\d+)–(-?\d+)°C · mưa (\d+)%/g, 'Forecast $1–$2°C · rain $3%'],
    [/Japan in Seasons MCP \(lễ hội, dự báo hoa & lá JMC\)/g, 'Japan in Seasons MCP (festivals, JMC bloom & leaf forecasts)'], [/lịch ngày lễ Nhật/g, 'Japanese holiday calendar'],
    [/Ngày lễ hội có thể thay đổi, hãy kiểm tra trang chính thức trước khi đi\./g, 'Festival dates can change; check the official site before you go.'],
    [/\((CN|T[2-7])\)/g, (m, d) => `(${WDAY[d]})`],
];
/** Vietnamese letters only (not the macrons of romanised Japanese like ichō) */
const VI_CHARS = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;

const norm = s => s.replace(/\s+/g, ' ').trim();
const apply = (s, [re, to]) => s.replace(re, /** @type {any} */ (to));
/** Vietnamese → English for one string; null when nothing matches. */
function t(raw) {
    const s = norm(raw); if (!s) return null;
    const e = core(s);
    return e == null ? null : raw.match(/^\s*/)[0] + e + raw.match(/\s*$/)[0];
}
function core(s) {
    if (EN[s] != null) return EN[s];
    let m;
    if ((m = s.match(/^([^\p{L}\p{N}"“(]+)\s*(.+)$/u))) { const r = core(m[2]); if (r != null) return m[1].trimEnd() + ' ' + r; }  // "🧧 ", "● ", "↗ ", "⏰ ", "· "
    for (const p of PAT) if (p[0].test(s)) return apply(s, p);
    if (/^(CN|T[2-7])$/.test(s)) return WDAY[s];
    if ((m = s.match(/^(["“'])(.+)(["”'])$/))) { const r = core(m[2]); return r == null ? null : m[1] + r + m[3]; }              // quoted community notes
    if ((m = s.match(/^(.+?)(\s*\([^()]*[\u3040-\u9fff][^()]*\))$/))) { const r = core(m[1]); if (r != null) return r + m[2]; }      // "Tết Dương lịch (元日)"
    if ((m = s.match(/^(.+?) \(ước tính\)$/))) { const r = core(m[1]); if (r != null) return r + ' (estimated)'; }
    if ((m = s.match(/^(.+?):$/))) { const r = core(m[1]); if (r != null) return r + ':'; }
    if (VI_CHARS.test(s)) {   // composed strings: only when every Vietnamese word was covered
        const r = PART.reduce(apply, s);
        if (r !== s && !VI_CHARS.test(r)) return r;
    }
    return null;
}

// ─── DOM swapping ──────────────────────────────────────────────────────────
const textOrig = new WeakMap(), textSet = new WeakMap();
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
const attrOrig = new WeakMap();
const skip = el => !!el.closest?.('script, style, noscript, [data-i18n-skip], [lang="ja"], textarea');

function doText(node) {
    const p = node.parentElement; if (!p || skip(p)) return;
    if (lang === 'en') {
        if (textSet.get(node) === node.data) return;               // already ours
        textOrig.set(node, node.data);
        const e = t(node.data);
        if (e != null && e !== node.data) { node.data = e; textSet.set(node, e); } else textSet.delete(node);
    } else if (textOrig.has(node)) {
        if (textSet.get(node) === node.data) node.data = textOrig.get(node);
        textOrig.delete(node); textSet.delete(node);
    }
}
function doAttrs(el) {
    if (skip(el)) return;
    let saved = attrOrig.get(el);
    for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue;
        const v = el.getAttribute(a);
        if (lang === 'en') {
            if (saved?.[a]?.en === v) continue;
            const e = t(v);
            if (e != null && e !== v) { saved ||= {}; saved[a] = { vi: v, en: e }; attrOrig.set(el, saved); el.setAttribute(a, e); }
        } else if (saved?.[a]) { if (saved[a].en === v) el.setAttribute(a, saved[a].vi); delete saved[a]; }
    }
}
function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || skip(root)) return;
    doAttrs(root);
    root.querySelectorAll('*').forEach(el => { if (ATTRS.some(a => el.hasAttribute(a))) doAttrs(el); });
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) doText(/** @type {Text} */ (n));
}
const mo = new MutationObserver(list => {
    if (lang !== 'en') return;
    for (const m of list) {
        if (m.type === 'characterData') doText(/** @type {Text} */ (m.target));
        else if (m.type === 'attributes') doAttrs(/** @type {Element} */ (m.target));
        else m.addedNodes.forEach(walk);
    }
});

// ─── document title / meta, switch buttons ─────────────────────────────────
const head = { title: document.title, desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '' };
function syncHead() {
    document.documentElement.lang = lang;
    document.title = lang === 'en' ? (EN[head.title] || head.title) : head.title;
    const md = document.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', lang === 'en' ? (EN[head.desc] || head.desc) : head.desc);
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang)));
}
function set(next) {
    next = next === 'en' ? 'en' : 'vi';
    if (next === lang && document.readyState !== 'loading' && started) return;
    lang = next;
    try { localStorage.setItem(KEY, lang); } catch { /* private mode */ }
        // a ?lang= link must not undo this choice on refresh
        const u = new URL(location.href);
        if (u.searchParams.has('lang')) { u.searchParams.set('lang', lang); history.replaceState(history.state, '', u); }
    syncHead();
    walk(document.body);
    if (lang === 'en') mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); else mo.disconnect();
    window.dispatchEvent(new CustomEvent('thk-lang', { detail: lang }));
}
let started = false;
function start() {
    started = true;
    document.addEventListener('click', e => { const b = /** @type {HTMLElement} */ (e.target).closest?.('[data-lang]'); if (b) set(b.getAttribute('data-lang')); });
    syncHead();
    if (lang === 'en') { walk(document.body); mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); window.dispatchEvent(new CustomEvent('thk-lang', { detail: lang })); }
}
window.THK_I18N = { get lang() { return lang; }, set, t: s => (lang === 'en' ? t(s) ?? s : s) };
document.documentElement.lang = lang;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
