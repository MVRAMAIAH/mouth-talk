/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — Dedicated Reviews Page Controller
   Shows ONLY the signed-in user's reviews (when logged in) or honest community
   reviews (when logged out), each paired with a small movie poster icon.
   Pure DOM APIs — zero innerHTML sinks, zero fake data.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const ICON_PATHS = {
        star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
        film: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M7 3v18"></path><path d="M17 3v18"></path><path d="M3 12h18"></path>',
        thumbsUp: '<path d="M7 10v12"></path><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"></path>',
    };

    const CATEGORY_LABELS = {
        tollywood: 'Tollywood',
        bollywood: 'Bollywood',
        kollywood: 'Kollywood',
        mollywood: 'Mollywood',
        sandalwood: 'Sandalwood',
        hollywood: 'Hollywood',
        webseries: 'Web Series',
    };

    function createIcon(name, cls = 'mt-icon mt-icon-sm', fill = 'none') {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', fill);
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', cls);
        svg.innerHTML = ICON_PATHS[name] || '';
        return svg;
    }

    function safeUrl(val) {
        if (!val || typeof val !== 'string') return '';
        try {
            const u = new URL(val, window.location.origin);
            return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
        } catch {
            return '';
        }
    }

    function getPosterUrl(poster) {
        if (!poster || typeof poster !== 'string') return '';
        if (poster.startsWith('http://') || poster.startsWith('https://')) return safeUrl(poster);
        const filename = poster.includes('.') ? poster : `${poster}.jpg`;
        return `/assets/images/${encodeURIComponent(filename)}`;
    }

    function formatTitle(raw) {
        const str = String(raw || '').trim();
        if (!str) return 'Untitled';
        const isAllCaps = str === str.toUpperCase() && /[A-Z]/.test(str);
        const isAllLower = str === str.toLowerCase() && /[a-z]/.test(str);
        if (isAllCaps || isAllLower) {
            return str.toLowerCase().replace(/\b([a-z])/g, (ch) => ch.toUpperCase());
        }
        return str;
    }

    function formatDate(dateStr) {
        if (!dateStr) return '';
        return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    function renderEmpty(container, isLoggedIn) {
        const box = document.createElement('div');
        box.className = 'mt-rf-empty';
        box.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));

        const h = document.createElement('h2');
        h.textContent = isLoggedIn ? 'You haven\'t posted any reviews yet' : 'No reviews to display yet';
        const p = document.createElement('p');
        p.textContent = isLoggedIn
            ? 'Every review you share on a film will appear right here with its movie poster icon.'
            : 'Sign in with Google to see your personal reviews, or explore films to read community discussions.';

        const actions = document.createElement('div');
        actions.className = 'mt-rf-actions';
        if (!isLoggedIn) {
            const login = document.createElement('a');
            login.href = 'login.html';
            login.className = 'mt-btn mt-btn-primary';
            login.textContent = 'Sign In';
            actions.appendChild(login);
        }
        const explore = document.createElement('a');
        explore.href = 'get-started.html';
        explore.className = isLoggedIn ? 'mt-btn mt-btn-primary' : 'mt-btn mt-btn-secondary';
        explore.textContent = 'Explore Movies';
        actions.appendChild(explore);

        box.append(h, p, actions);
        container.appendChild(box);
    }

    async function init() {
        const kicker = document.getElementById('rfKicker');
        const title = document.getElementById('rfTitle');
        const desc = document.getElementById('rfDesc');
        const countEl = document.getElementById('rfCount');
        const container = document.getElementById('rfContainer');

        try {
            const [me, movies] = await Promise.all([
                fetch('/api/auth/me?lite=true&_t=' + Date.now(), { cache: 'no-store', credentials: 'include' })
                    .then((r) => (r.ok ? r.json() : null)).catch(() => null),
                fetch('/api/movies').then((r) => (r.ok ? r.json() : [])).catch(() => []),
            ]);

            const isLoggedIn = Boolean(me && me.uid);
            const movieById = new Map((Array.isArray(movies) ? movies : []).map((m) => [String(m.id), m]));

            let reviews = [];
            if (isLoggedIn) {
                kicker.textContent = 'Your Activity';
                title.textContent = 'Your Reviews';
                desc.textContent = 'Only reviews posted by you, with each film\'s poster.';
                const r = await fetch(`/api/users/${encodeURIComponent(me.uid)}/reviews`, { credentials: 'include' });
                if (r.ok) {
                    const data = await r.json();
                    reviews = Array.isArray(data)
                        ? data.filter((rev) => !rev.uid || rev.uid === me.uid)
                        : [];
                }
            } else {
                kicker.textContent = 'Community Voices';
                title.textContent = 'Audience Reviews';
                desc.textContent = 'Sign in to filter strictly to reviews posted by you.';
                const r = await fetch('/api/reviews?limit=50');
                if (r.ok) {
                    const data = await r.json();
                    reviews = Array.isArray(data) ? data : [];
                }
            }

            container.replaceChildren();
            countEl.textContent = `${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}`;
            countEl.style.display = 'inline-flex';

            if (reviews.length === 0) {
                renderEmpty(container, isLoggedIn);
                return;
            }

            const grid = document.createElement('div');
            grid.className = 'mt-rf-grid';

            for (const r of reviews) {
                const card = document.createElement('article');
                card.className = 'mt-review-card';

                const top = document.createElement('div');
                top.className = 'mt-review-top';

                const movieRow = document.createElement('div');
                movieRow.className = 'mt-review-movie-row';
                const movieObj = movieById.get(String(r.movieId || ''));
                const href = `movie.html?id=${encodeURIComponent(r.movieId || '')}`;

                const posterLink = document.createElement('a');
                posterLink.className = 'mt-review-poster-link';
                posterLink.href = href;
                posterLink.setAttribute('aria-label', formatTitle(r.movieTitle || r.movieId));
                const pUrl = movieObj ? getPosterUrl(movieObj.poster) : '';
                if (pUrl) {
                    const img = document.createElement('img');
                    img.className = 'mt-review-poster-thumb';
                    img.src = pUrl;
                    img.alt = '';
                    img.loading = 'lazy';
                    img.addEventListener('error', () => {
                        img.remove();
                        posterLink.appendChild(createIcon('film', 'mt-icon mt-icon-sm'));
                    }, { once: true });
                    posterLink.appendChild(img);
                } else {
                    posterLink.appendChild(createIcon('film', 'mt-icon mt-icon-sm'));
                }

                const info = document.createElement('div');
                info.className = 'mt-review-movie-info';
                const mLink = document.createElement('a');
                mLink.className = 'mt-review-movie';
                mLink.href = href;
                mLink.textContent = formatTitle(r.movieTitle || (movieObj && movieObj.title) || r.movieId);
                info.appendChild(mLink);

                const subParts = [];
                if (!isLoggedIn && r.userName) subParts.push(r.userName);
                if (movieObj && movieObj.category) {
                    subParts.push(CATEGORY_LABELS[String(movieObj.category).toLowerCase()] || movieObj.category);
                }
                if (subParts.length > 0) {
                    const sub = document.createElement('span');
                    sub.style.fontSize = '0.73rem';
                    sub.style.color = '#B3B3B3';
                    sub.textContent = subParts.join(' · ');
                    info.appendChild(sub);
                }
                movieRow.append(posterLink, info);

                const stars = document.createElement('div');
                stars.className = 'mt-review-stars';
                const rv = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
                stars.setAttribute('aria-label', `${rv} out of 5 stars`);
                for (let s = 1; s <= 5; s++) {
                    stars.appendChild(createIcon('star', 'mt-icon mt-icon-sm', s <= rv ? 'currentColor' : 'none'));
                }
                top.append(movieRow, stars);

                const text = document.createElement('p');
                text.className = 'mt-review-excerpt';
                text.style.webkitLineClamp = 'unset';
                text.textContent = r.text || '';

                const foot = document.createElement('div');
                foot.className = 'mt-review-foot';

                const stats = document.createElement('div');
                stats.className = 'mt-review-stats';
                const likes = document.createElement('span');
                likes.className = 'mt-review-stat';
                likes.append(createIcon('thumbsUp', 'mt-icon mt-icon-sm'));
                const lc = document.createElement('span');
                lc.textContent = String(Number(r.likes) || 0);
                likes.appendChild(lc);
                stats.appendChild(likes);

                if (r.createdAt) {
                    const dt = document.createElement('span');
                    dt.textContent = formatDate(r.createdAt);
                    stats.appendChild(dt);
                }

                const disc = document.createElement('a');
                disc.href = `review.html?movieId=${encodeURIComponent(r.movieId || '')}`;
                disc.style.color = '#1ED760';
                disc.style.fontWeight = '600';
                disc.textContent = 'View Discussion';

                foot.append(stats, disc);
                card.append(top, text, foot);
                grid.appendChild(card);
            }

            container.appendChild(grid);
        } catch {
            container.replaceChildren();
            renderEmpty(container, false);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
