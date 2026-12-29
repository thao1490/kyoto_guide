// "Xem chi tiết" for the 14 destinations + the About tab. Text: [Vietnamese, English]
(() => {
const PLACES = [
 {
  "key": "Amanohashidate",
  "stop": "天橋立駅前 (Amanohashidate Ekimae)",
  "hi": [
   "Một trong Ba danh thắng đẹp nhất Nhật Bản (Nihon Sankei); dải cát phủ thông dài 3,6 km bắc qua vịnh Miyazu, đẹp nhất khi ngắm theo tư thế cúi người nhìn ngược (\"matanozoki\").",
   "One of Japan's Three Scenic Views (Nihon Sankei); a 3.6 km pine-covered sandbar crossing Miyazu Bay, best viewed upside-down (\"matanozoki\")."
  ],
  "acc": [
   "Đường sắt Kyoto Tango ga Amanohashidate (đi bộ thẳng hoặc đi cáp treo).",
   "Kyoto Tango Railway Amanohashidate Station (direct walk/cable car access)."
  ]
 },
 {
  "key": "Ine no Funaya",
  "stop": "伊根湾めぐり・日出 (Ine-wan Meguri / Hinode)",
  "hi": [
   "Làng chài ven biển nổi tiếng với khoảng 230 ngôi nhà thuyền bằng gỗ xây dựng ngay trên mặt vịnh Ine, phản ánh đời sống hàng hải truyền thống.",
   "Iconic coastal village of ~230 wooden boathouses built directly over Ine Bay, reflecting traditional maritime life."
  ],
  "acc": [
   "Xe buýt Tankai (tuyến Kamae/Ine) từ ga Amanohashidate (khoảng 60 phút đi xe).",
   "Tankai Bus (Kamae/Ine line) from Amanohashidate Station (approx. 60 min ride)."
  ]
 },
 {
  "key": "Miyama",
  "stop": "北 (かやぶきの里) (Kita / Kayabuki no Sato)",
  "hi": [
   "Ngôi làng miền núi được bảo tồn với hàng chục ngôi nhà nông thôn mái tranh cổ kính nằm tựa lưng vào những ngọn đồi rợp bóng rừng.",
   "Preserved mountain hamlet with dozens of historic thatched-roof farmhouses set against forested hills."
  ],
  "acc": [
   "Xe buýt TP Nantan / Xe buýt Keihan Kyoto Kotsu từ ga JR Sonobe hoặc Hiyoshi (Cần xác minh / 要確認 - kiểm tra lịch chạy theo mùa).",
   "Nantan City Bus / Keihan Kyoto Kotsu Bus from JR Sonobe or Hiyoshi Station (要確認 - check seasonal timetable)."
  ]
 },
 {
  "key": "Byodo-in",
  "stop": "京阪宇治 (Keihan Uji)",
  "hi": [
   "Di sản Thế giới UNESCO với Phượng Hoàng Đường (in trên đồng xu 10 yên) cùng văn hóa trà xanh matcha hàng đầu Nhật Bản.",
   "UNESCO World Heritage Phoenix Hall (featured on the 10-yen coin) alongside Japan's premier matcha tea culture."
  ],
  "acc": [
   "Ga JR Uji hoặc ga Keihan Uji (đi bộ khoảng 10 phút).",
   "JR Uji Station or Keihan Uji Station (approx. 10 min walk)."
  ],
  "v": {
   "price": [
    "Vườn và bảo tàng Hoshokan: người lớn 700 yên. Vào trong Phượng Hoàng Đường thêm 300 yên.",
    "Garden and Hoshokan museum: adults ¥700. Phoenix Hall interior is ¥300 extra."
   ],
   "hours": [
    "8:45–17:30, mở cả năm (giờ từng khu có thể khác).",
    "8:45–17:30, all year (individual areas may differ)."
   ],
   "access": [
    "Cách ga JR Uji hoặc ga Keihan Uji khoảng 10 phút đi bộ.",
    "About 10 minutes on foot from JR Uji or Keihan Uji Station."
   ],
   "src": "https://www.pref.kyoto.jp/kyotoyamashirokanko/treasure_1.html",
   "web": "https://www.byodoin.or.jp/"
  }
 },
 {
  "key": "Maizuru",
  "stop": "赤れんがパーク (Akarenga Park)",
  "hi": [
   "Quần thể nhà kho hải quân bằng gạch đỏ thời Minh Trị/Đại Chính được phục dựng, hiện là nơi tổ chức bảo tàng, quán cà phê và du thuyền vịnh.",
   "Collection of restored Meiji/Taisho-era red-brick naval warehouses hosting museums, cafes, and harbor cruises."
  ],
  "acc": [
   "Ga JR Higashi-Maizuru (đi bộ khoảng 15 phút) hoặc xe buýt Kyoto Kotsu (khoảng 5 phút).",
   "JR Higashi-Maizuru Station (approx. 15 min walk) or Kyoto Kotsu Bus (approx. 5 min)."
  ]
 },
 {
  "key": "Wazuka",
  "stop": "和束山の家 (Wazuka Yama-no-Ie)",
  "hi": [
   "Những đồi chè xanh bậc thang trải dài bát ngát, nơi sản xuất phần lớn lượng trà Uji trứ danh của Kyoto.",
   "Sweeping terraced green tea fields producing a large share of Kyoto's famous Uji tea."
  ],
  "acc": [
   "Xe buýt Nara Kotsu tuyến #66 từ ga JR Kamo (khoảng 20 phút đi xe).",
   "Nara Kotsu Bus #66 from JR Kamo Station (approx. 20 min ride)."
  ]
 },
 {
  "key": "Genko-an",
  "stop": "鷹峯源光庵前 (Takagamine Genko-an-mae)",
  "hi": [
   "Nổi tiếng với \"Cửa sổ Giác ngộ\" hình tròn (悟りの窓) và \"Cửa sổ Mê lầm\" hình vuông (迷いの窓) hướng ra rừng phong mùa thu, cùng trần nhà ván gỗ mang dấu tích lịch sử từ thành Fushimi.",
   "Known for its iconic round \"Window of Enlightenment\" (悟りの窓) and square \"Window of Confusion\" (迷いの窓) framing autumn maples, plus historic bloodstained ceiling panels from Fushimi Castle."
  ],
  "acc": [
   "Xe buýt TP Kyoto tuyến #6 (đi bộ khoảng 1 phút từ trạm Takagamine Genko-an-mae).",
   "Kyoto City Bus #6 (approx. 1 min walk from Takagamine Genko-an-mae)."
  ],
  "v": {
   "hours": [
    "9:00–17:00, vào cửa đến 16:30. Có thể tạm ngừng khi chùa làm lễ.",
    "9:00–17:00, last entry 16:30. May close during temple services."
   ],
   "access": [
    "Xe buýt thành phố số 北1 hoặc 6, xuống 鷹峰源光庵前 (Takagamine Genko-an-mae), đi bộ khoảng 1 phút.",
    "City bus 北1 or 6 to Takagamine Genko-an-mae, about 1 minute on foot."
   ],
   "src": "https://ja.kyoto.travel/flower/momiji/single.php?flower_id=1182",
   "web": "https://genkouan.or.jp/"
  }
 },
 {
  "key": "Shoden-ji",
  "stop": "神光院前 (Jinko-in-mae)",
  "hi": [
   "Ngôi chùa Thiền tông yên tĩnh nổi tiếng với khu vườn khô \"shakkei\" (mượn cảnh) lấy núi Hiei làm nền phía sau hàng rào đỗ quyên được cắt tỉa gọn gàng.",
   "Quiet Zen temple known for its \"shakkei\" (borrowed scenery) dry garden framing Mount Hiei over a clipped azalea hedge."
  ],
  "acc": [
   "Xe buýt TP Kyoto tuyến #9, #37 (đi bộ lên dốc khoảng 15 phút).",
   "Kyoto City Bus #9, #37 (approx. 15 min walk uphill)."
  ]
 },
 {
  "key": "Shosei-en",
  "stop": "烏丸七条 (Karasuma Shichijo)",
  "hi": [
   "Khu vườn biệt thự tách biệt của chùa Higashi Hongan-ji với những cây cầu thơ mộng, trà thất và tháp Kyoto thấp thoáng sau hàng cây.",
   "Detached villa garden of Higashi Hongan-ji with picturesque bridges, teahouses, and Kyoto Tower peeking beyond the trees."
  ],
  "acc": [
   "Xe buýt TP Kyoto tuyến #4, #17, #205 hoặc đi bộ 10 phút từ ga Kyoto.",
   "Kyoto City Bus #4, #17, #205 or 10 min walk from Kyoto Station."
  ]
 },
 {
  "key": "Jizo-in",
  "stop": "苔寺・すず虫寺 (Kokedera / Suzumushidera)",
  "hi": [
   "Ngôi chùa Thiền tông yên tĩnh được bao bọc bởi những rặng tre dày.",
   "Quiet Zen temple surrounded by thick bamboo groves, offering a serene alternative to the crowded Arashiyama Bamboo Grove."
  ],
  "acc": [
   "Xe buýt Kyoto tuyến #63, #73 (đi bộ khoảng 3 phút).",
   "Kyoto Bus #63, #73 (approx. 3 min walk)."
  ]
 },
 {
  "key": "Ruriko-in",
  "stop": "八瀬駅前 (Yase Ekimae)",
  "hi": [
   "Ngôi chùa mở cửa theo mùa nổi tiếng với hình ảnh lá phong phản chiếu như gương trên mặt bàn sơn mài. Chỉ mở cửa trong các đợt tham quan đặc biệt vào mùa xuân/thu.",
   "Seasonal temple famous for mirror-like reflections of maple foliage on a lacquered table. Open only during special spring/autumn viewing periods."
  ],
  "acc": [
   "Xe buýt Kyoto tuyến #17 hoặc tàu điện Eizan đến ga Yase-Hieizanguchi (đi bộ khoảng 12 phút).",
   "Kyoto Bus #17 or Eizan Railway to Yase-Hieizanguchi (approx. 12 min walk)."
  ],
  "v": {
   "price": [
    "Đợt đặc biệt mùa hè 2026: người lớn 2.000 yên, học sinh 1.000 yên. Giá đợt sau cần kiểm tra lại.",
    "Summer 2026 opening: adults ¥2,000, students ¥1,000. Check the price for the next opening."
   ],
   "hours": [
    "Chỉ mở theo đợt đặc biệt (xuân, hè, thu), khoảng 10:00–17:00. Một số đợt cần đặt trước.",
    "Open only for special spring, summer and autumn periods, about 10:00–17:00. Some periods need booking."
   ],
   "access": [
    "Tàu Eizan đến ga 八瀬比叡山口 (Yase-Hieizanguchi), đi bộ khoảng 13 phút.",
    "Eizan Railway to Yase-Hieizanguchi, about 13 minutes on foot."
   ],
   "src": "https://ja.kyoto.travel/flower/momiji/single.php?flower_id=1172",
   "src2": "https://ja.kyoto.travel/event/single.php?event_id=8361",
   "web": "https://rurikoin.komyoji.com/"
  }
 },
 {
  "key": "Daigo-ji",
  "stop": "醍醐寺 (Daigo-ji)",
  "hi": [
   "Quần thể chùa Di sản Thế giới UNESCO nổi bật với vườn Sanbo-in và ngôi chùa tháp gỗ cổ nhất Kyoto (năm 951).",
   "UNESCO World Heritage temple complex featuring Sanbo-in garden and Kyoto's oldest wooden pagoda (951), yet much quieter than central wards."
  ],
  "acc": [
   "Xe buýt Keihan tuyến #22, #86 hoặc ga tàu điện ngầm Daigo (đi bộ khoảng 10 phút).",
   "Keihan Bus #22, #86 or Subway Daigo Station (approx. 10 min walk)."
  ],
  "v": {
   "price": [
    "Bảo tàng Reihokan (đợt thu 2026): người lớn 600 yên. Sanboin và khu chùa tính vé riêng.",
    "Reihokan museum (autumn 2026): adults ¥600. Sanboin and the temple precinct are charged separately."
   ],
   "access": [
    "Tàu điện ngầm tuyến Tozai đến ga 醍醐 (Daigo), đi bộ khoảng 12 phút.",
    "Tozai subway line to Daigo Station, about 12 minutes on foot."
   ],
   "src": "https://ja.kyoto.travel/event/single.php?event_id=2137",
   "web": "https://www.daigoji.or.jp"
  }
 },
 {
  "key": "Shogunzuka",
  "stop": "将軍塚青龍殿 (Shogunzuka Seiryuden - xe buýt theo mùa)",
  "hi": [
   "Đài quan sát bằng gỗ trên cao thuộc núi Higashiyama, mang đến tầm nhìn toàn cảnh thành phố và có quán trà bằng kính yên tĩnh.",
   "Elevated wooden viewing platform on Mt. Higashiyama offering panoramic city views and a tranquil glass teahouse."
  ],
  "acc": [
   "Xe buýt Keihan theo mùa (Cần xác minh / 要確認 - kiểm tra lịch chạy theo mùa) hoặc taxi từ Sanjo/Higashiyama.",
   "Seasonal Keihan Bus (要確認 - check seasonal schedule) or taxi from Sanjo/Higashiyama."
  ]
 },
 {
  "key": "Taizo-in",
  "stop": "妙心寺前 (Myoshin-ji-mae)",
  "hi": [
   "Tiểu viện nằm trong quần thể Thiền tông lớn nhất Nhật Bản, sở hữu khu vườn cổ điển \"Motonobu-no-Niwa\" và vườn dạo bộ hiện đại \"Yoko-en\".",
   "Sub-temple inside Japan's largest Zen complex, home to the classic \"Motonobu-no-Niwa\" garden and modern \"Yoko-en\" stroll garden."
  ],
  "acc": [
   "Xe buýt TP Kyoto tuyến #91, #93 hoặc ga JR Hanazono (đi bộ khoảng 7 phút).",
   "Kyoto City Bus #91, #93 or JR Hanazono Station (approx. 7 min walk)."
  ]
 }
];
const LOC = {"Amanohashidate": ["Miyazu, Kyoto", "Miyazu City, Kyoto Prefecture"], "Ine no Funaya": ["Ine, Kyoto", "Ine, Kyoto Prefecture"], "Miyama": ["Nantan, Kyoto", "Nantan City, Kyoto Prefecture"], "Byodo-in": ["Uji, Kyoto", "Uji City, Kyoto Prefecture"], "Maizuru": ["Maizuru, Kyoto", "Maizuru City, Kyoto Prefecture"], "Wazuka": ["Wazuka, Kyoto", "Wazuka, Kyoto Prefecture"], "Genko-an": ["Kita, Kyoto", "Kita Ward, Kyoto"], "Shoden-ji": ["Kita, Kyoto", "Kita Ward, Kyoto"], "Shosei-en": ["Shimogyo, Kyoto", "Shimogyo Ward, Kyoto"], "Jizo-in": ["Nishikyo, Kyoto", "Nishikyo Ward, Kyoto"], "Ruriko-in": ["Sakyo, Kyoto", "Sakyo Ward, Kyoto"], "Daigo-ji": ["Fushimi, Kyoto", "Fushimi Ward, Kyoto"], "Shogunzuka": ["Yamashina, Kyoto", "Yamashina Ward, Kyoto"], "Taizo-in": ["Ukyo, Kyoto", "Ukyo Ward, Kyoto"]};   // [Vietnamese, English]
const CHECKED = '28/12/2026';
const L = () => (window.THK_I18N?.lang === 'en' ? 1 : 0);
const t = (vi, en) => [vi, en][L()];
const el = (tag, cls = '', text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
const link = (url, text) => { const a = el('a', 'underline break-all', text); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.color = 'var(--accent-primary)'; return a; };
const dlg = el('dialog', 'rounded-2xl p-0 w-[94vw] max-w-xl max-h-[88vh] backdrop:bg-black/50 text-inkMain');
dlg.id = 'place-modal'; dlg.style.cssText = 'margin:auto;background-color:var(--bg-surface)';
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
document.body.append(dlg);

function open(card, d) {
    const v = d.v || {}, box = el('div', 'p-5 space-y-3 text-sm');
    const ask = t('Vui lòng kiểm tra website chính thức trước khi đi.', 'Please check the official website before visiting.');
    const row = (label, text, note) => { const s = el('div'); s.append(el('h4', 'text-xs font-bold uppercase', label), el('p', 'text-inkMuted leading-relaxed', text)); if (note) s.append(note); box.append(s); };
    const source = url => { const p = el('p', 'text-[11px] text-inkMuted', t('Nguồn: ', 'Source: ')); p.append(link(url, new URL(url).hostname), ` · ${t('Kiểm tra ngày', 'Last checked')} ${CHECKED}`); return p; };
    const close = el('button', 'float-right text-xs font-semibold border rounded-full px-3 py-1 cursor-pointer', t('Đóng ✕', 'Close ✕'));
    close.type = 'button'; close.onclick = () => dlg.close();
    const meta = [...card.querySelectorAll('h3 ~ p')];   // card text is already in the chosen language: area, season, description
    const [, season, intro] = [meta[0], meta[1], meta[2]].map(p => p?.textContent.replace('⏰', '').trim() || '');
    box.append(close, el('h3', 'font-bold text-lg pr-20', card.querySelector('h3').textContent));
    row(t('Vị trí', 'Location'), LOC[d.key][L()]);
    row(t('Giới thiệu & điểm nổi bật', 'Introduction & highlights'), `${intro} ${d.hi[L()]}`);
    row(t('Mùa gợi ý', 'Recommended season'), season);
    row(t('Ga / trạm gần nhất', 'Nearest station or stop'), `${d.stop} — ${t('theo ghi chép của nhóm, chưa xác minh', 'from team notes, not verified')}`);
    row(t('Cách đi', 'Access'), v.access ? v.access[L()] : `${d.acc[L()]} (${t('chưa xác minh', 'not verified')})`, v.access && source(v.src));
    row(t('Vé vào cửa', 'Admission'), v.price ? v.price[L()] : ask, v.price && source(v.src2 || v.src));
    row(t('Giờ mở cửa', 'Opening hours'), v.hours ? v.hours[L()] : ask, v.hours && source(v.src));
    row(t('Lưu ý', 'Visitor notes'), t('Giờ mở cửa, giá vé và giao thông có thể thay đổi. Phí các khu hoặc dịch vụ riêng (vườn, triển lãm, thuyền, cáp treo) có thể tính thêm.', 'Hours, prices and transport can change. Separate areas or services (gardens, exhibitions, boats, cable cars) may cost extra.'));
    const web = el('p', 'text-inkMuted', v.web ? '' : t('Chưa xác minh được link chính thức.', 'No official link has been verified yet.'));
    if (v.web) web.append(link(v.web, v.web));
    const w = el('div'); w.append(el('h4', 'text-xs font-bold uppercase', t('Website chính thức', 'Official website')), web); box.append(w);
    dlg.replaceChildren(box); dlg.showModal(); dlg.scrollTop = 0;
}

function addButtons() {
    document.querySelectorAll('#now-in-kyoto article, #hidden-spots-grid article, #popular-spots-grid article').forEach(card => {
        const d = PLACES.find(p => card.querySelector('h3')?.textContent.includes(p.key));
        const maps = card.querySelector('a[href*="google.com/maps"]');
        if (!d || !maps) return;
        let b = card.querySelector('.place-more');
        if (!b) {
            b = el('button', 'place-more block text-xs font-semibold mb-2 px-3 py-1.5 rounded-lg border cursor-pointer');
            b.type = 'button'; b.style.color = 'var(--accent-primary)'; b.onclick = () => open(card, d);
            maps.before(b);
        }
        const label = t('Xem chi tiết', 'View details');
        if (b.textContent !== label) b.textContent = label;
    });
}

const ABOUT = [
['Về ThaHiKyo', 'About ThaHiKyo', ['ThaHiKyo là một dự án nhỏ được thực hiện bởi nhóm học viên MBA tại Đại học Doshisha trong khuôn khổ môn học eMarketing.', 'ThaHiKyo is a small project by a team of MBA students at Doshisha University, made for an eMarketing course.']],
['Dự án của chúng mình', 'Our Project', ['Chúng mình tạo ra ThaHiKyo với mong muốn chia sẻ vẻ đẹp Kyoto qua các mùa, giới thiệu những địa điểm thú vị và gợi ý những trải nghiệm để mọi người có thể khám phá thành phố theo cách riêng của mình.', 'We created ThaHiKyo to share the beauty of Kyoto through the seasons, introduce interesting places and suggest experiences so that everyone can explore the city in their own way.']],
['Nguồn thông tin', 'Information Sources', ['Nội dung trên website được nhóm tổng hợp và biên tập từ các nguồn thông tin công khai, bao gồm website chính thức của các điểm tham quan, cơ quan du lịch, chính quyền địa phương và các nguồn tham khảo liên quan.', 'Our content is compiled and edited from public sources, including official destination websites, tourism bodies, local governments and related references.'], ['Google Maps được sử dụng để hỗ trợ tìm kiếm địa điểm và điều hướng.', 'Google Maps is used to help find places and navigate.']],
['Ghi công hình ảnh và bản quyền', 'Image Credits and Copyright', ['Hình ảnh trên ThaHiKyo bao gồm ảnh do nhóm tự chụp và hình ảnh từ các nguồn cho phép sử dụng theo điều kiện giấy phép tương ứng.', 'Images on ThaHiKyo include photos taken by our team and images from sources that permit use under their license terms.'], ['Chúng mình cố gắng ghi nhận tác giả và nguồn ảnh khi cần thiết. Nếu bạn phát hiện hình ảnh có vấn đề về quyền sử dụng, vui lòng liên hệ với nhóm để được kiểm tra.', 'We try to credit authors and sources where required. If you find an image with a usage-rights problem, please contact us so we can check it.']],
['Độ chính xác của thông tin', 'Information Accuracy', ['Chúng mình luôn cố gắng cung cấp thông tin hữu ích và chính xác. Tuy nhiên, giá vé, giờ mở cửa, lịch sự kiện, phương tiện di chuyển và điều kiện tham quan có thể thay đổi mà không được thông báo trước.', 'We try to provide useful and accurate information. However, prices, opening hours, event dates, transport and visiting conditions can change without notice.'], ['Vì vậy, bạn nên kiểm tra lại thông tin trên website chính thức của địa điểm hoặc đơn vị vận hành trước khi khởi hành.', 'Please check the official website of the destination or operator before you set out.']],
['Tuyên bố miễn trừ và giới hạn trách nhiệm', 'Disclaimer and Limitation of Responsibility', ['ThaHiKyo là một dự án học tập, không phải website chính thức của các điểm tham quan, cơ quan du lịch hoặc chính quyền địa phương.', 'ThaHiKyo is a study project, not an official website of any destination, tourism body or local government.'], ['Website không đại diện, không liên kết và không được bảo trợ bởi các đơn vị này, trừ khi có thông báo rõ ràng khác.', 'It does not represent, is not affiliated with and is not endorsed by them unless clearly stated otherwise.'], ['Thông tin được cung cấp nhằm mục đích tham khảo và hỗ trợ lập kế hoạch. Nhóm không bảo đảm mọi thông tin luôn đầy đủ hoặc được cập nhật theo thời gian thực.', 'Information is for reference and trip planning. We do not guarantee that it is always complete or updated in real time.'], ['Người dùng cần tự xác nhận các thông tin quan trọng trước chuyến đi và tự đưa ra quyết định phù hợp.', 'Please confirm important details before your trip and make your own decisions.']],
['Liên hệ và đóng góp cộng đồng', 'Contact and Community Contributions', ['Bạn có thể chia sẻ trải nghiệm hoặc góp ý với nhóm qua biểu mẫu "Chia sẻ trải nghiệm" ở tab Cộng đồng.', 'Share your experience or feedback through the "Share your experience" form on the Community tab.']],
];
function renderAbout() {
    const box = document.getElementById('about-section');
    const grid = el('div', 'grid grid-cols-1 md:grid-cols-2 gap-4');
    const sections = ABOUT.map(([vi, en, ...paras], i) => {
        const s = el('div', i ? 'rounded-2xl border p-4 sm:p-5 space-y-2' : 'text-center max-w-2xl mx-auto space-y-2 pb-1');
        if (i) s.style.cssText = 'background-color: var(--bg-main); border-color: var(--border-soft)';
        s.append(el(i ? 'h3' : 'h2', `font-bold text-inkMain ${i ? 'text-base' : 'text-xl'}`, t(vi, en)), ...paras.map(p => el('p', 'text-sm text-inkMuted leading-relaxed', p[L()])));
        return s;
    });
    grid.append(...sections.slice(1));
    box.replaceChildren(sections[0], grid, el('p', 'text-center text-sm font-semibold text-inkMain', t('Cảm ơn bạn đã ghé thăm ThaHiKyo!', 'Thank you for visiting ThaHiKyo!')));
}

renderAbout(); addButtons();
['#hidden-spots-grid', '#popular-spots-grid'].forEach(q => new MutationObserver(addButtons).observe(document.querySelector(q), { childList: true }));
addEventListener('thk-lang', () => { dlg.close(); renderAbout(); setTimeout(addButtons, 50); });
})();
