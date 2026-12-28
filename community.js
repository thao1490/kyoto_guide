// Cộng đồng: đọc bài từ data/community-posts.json (muốn thêm bài chỉ cần sửa file đó)
(() => {
    const feed = document.getElementById('ugc-feed');
    const left = document.getElementById('ugc-left-arrow'), right = document.getElementById('ugc-right-arrow');
    let posts = [], start = 0;
    const perPage = () => innerWidth >= 1024 ? 3 : innerWidth >= 640 ? 2 : 1;
    const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
    const card = p => {
        const c = el('article', 'rounded-2xl border overflow-hidden shadow-2xs');
        c.style.cssText = 'background-color: var(--bg-main); border-color: var(--border-soft)';
        const img = el('img', 'block w-full aspect-[3/2] object-cover');
        img.src = p.image; img.alt = p.place; img.loading = 'lazy'; img.onerror = () => img.remove();
        const body = el('div', 'p-4 space-y-1.5');
        const review = el('p', 'text-sm text-inkMuted leading-relaxed line-clamp-5', p.review);
        const more = el('button', 'text-xs font-semibold underline cursor-pointer', 'Xem thêm');
        more.type = 'button'; more.style.color = 'var(--accent-primary)';
        more.onclick = () => { more.textContent = review.classList.toggle('line-clamp-5') ? 'Xem thêm' : 'Thu gọn'; };
        body.append(el('p', 'text-xs font-semibold text-inkMuted', `📍 ${p.place} · ${p.area}`),
            el('h3', 'font-bold text-base text-inkMain leading-snug', p.title), review, more,
            el('p', 'text-xs text-inkMuted pt-1', `${p.author} · ${String(p.date).split('-').reverse().join('/')}`));
        c.append(img, body);
        return c;
    };
    function render() {
        const n = perPage(), max = Math.max(0, posts.length - n);
        start = Math.min(max, Math.max(0, start));
        feed.replaceChildren(...posts.slice(start, start + n).map(card));
        if (!posts.length) feed.append(el('p', 'col-span-full text-center text-sm text-inkMuted py-8', 'Chưa có bài chia sẻ nào. Hãy là người đầu tiên kể về chuyến đi của bạn!'));
        [[left, start <= 0], [right, start >= max]].forEach(([b, off]) => { b.style.display = posts.length <= n ? 'none' : ''; b.disabled = off; b.classList.toggle('opacity-40', off); });
    }
    window.slideUgcCards = step => { start += step; render(); };
    let last = perPage();
    addEventListener('resize', () => { if (perPage() !== last) { last = perPage(); render(); } });
    fetch('data/community-posts.json', { cache: 'no-cache' })
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(list => {
            // newest first; same date: higher ID first
            posts = list.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
            ugcPosts = posts.map(p => ({ location: p.place, note: `${p.title} ${p.review}`, status: '' }));
            render();
        })
        .catch(() => { feed.replaceChildren(el('p', 'col-span-full text-center text-sm text-inkMuted py-8', 'Chưa tải được bài chia sẻ. Bạn thử tải lại trang nhé.')); left.style.display = right.style.display = 'none'; });
})();
