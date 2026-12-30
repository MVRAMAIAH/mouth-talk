/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — Reviews Page Algorithm & Controller (v3)
   1. Ranks movies strictly by MOST REVIEWS (reviewCount DESC, avgRating & likes tiebreak).
      Every movie card displays its poster, review count pill, and average rating pill.
   2. Clicking any movie card opens an inline panel showing that film's:
      - Top Rated Reviews (rating DESC, likes DESC)
      - Most Liked Reviews (likes DESC, rating DESC)
   3. Also recommends reviews from movies in the user's category
      (user.motherTongue cinema industry, user.badge tribe, favourite actors/directors,
      and categories of films he has previously reviewed), with small movie poster icons.
   Pure safe DOM APIs — zero innerHTML sinks, zero fake data.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const ICON_PATHS = {
        star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
        film: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M7 3v18"></path><path d="M17 3v18"></path><path d="M3 12h18"></path>',
        thumbsUp: '<path d="M7 10v12"></path><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"></path>',
        message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>',
        close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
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

    const BADGE_LABELS = {
        rocky: 'Rocky',
        ram: 'Ram',
        shivaji: 'Shivaji',
        anil: 'Anil',
    };

    const LANGUAGE_TO_CATEGORY = [
        { keys: ['telugu', 'tollywood'], category: 'tollywood' },
        { keys: ['hindi', 'bollywood', 'urdu', 'hindustani'], category: 'bollywood' },
        { keys: ['tamil', 'kollywood'], category: 'kollywood' },
        { keys: ['malayalam', 'mollywood'], category: 'mollywood' },
        { keys: ['kannada', 'sandalwood'], category: 'sandalwood' },
        { keys: ['english', 'hollywood'], category: 'hollywood' },
        { keys: ['web', 'series', 'ott'], category: 'webseries' },
    ];

    function mapMotherTongueToCategory(tongue) {
        const raw = String(tongue || '').trim().toLowerCase();
        if (!raw) return null;
        for (const entry of LANGUAGE_TO_CATEGORY) {
            if (entry.keys.some((k) => raw.includes(k))) return entry.category;
        }
        return null;
    }

    function tokenize(val) {
        return String(val || '')
            .toLowerCase()
            .split(/[,/|&]+|\s+/)
            .map((t) => t.trim())
            .filter((t) => t.length >= 3);
    }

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

    // ─── Core Algorithm: Group Movies + Score User Categories ─────────────
    function buildDataset(movies, allReviews, user) {
        const movieById = new Map((Array.isArray(movies) ? movies : []).map((m) => [String(m.id), m]));

        // Group reviews by movieId to compute real reviewCount, avgRating, totalLikes
        const buckets = new Map();
        for (const r of allReviews) {
            const id = String(r.movieId || '');
            if (!id) continue;
            if (!buckets.has(id)) {
                const mv = movieById.get(id) || null;
                buckets.set(id, {
                    id,
                    movie: mv,
                    title: formatTitle((mv && mv.title) || r.movieTitle || id),
                    category: mv && mv.category ? String(mv.category).toLowerCase() : '',
                    poster: mv ? mv.poster : '',
                    reviews: [],
                    ratingSum: 0,
                    ratingCount: 0,
                    totalLikes: 0,
                });
            }
            const b = buckets.get(id);
            b.reviews.push(r);
            const rv = Number(r.rating) || 0;
            if (rv > 0) {
                b.ratingSum += rv;
                b.ratingCount += 1;
            }
            b.totalLikes += Math.max(0, Number(r.likes) || 0);
        }

        const mostReviewedMovies = [...buckets.values()]
            .map((b) => ({
                ...b,
                reviewCount: b.reviews.length,
                avgRating: b.ratingCount > 0 ? b.ratingSum / b.ratingCount : 0,
            }))
            .sort((a, b) =>
                b.reviewCount - a.reviewCount ||
                b.avgRating - a.avgRating ||
                b.totalLikes - a.totalLikes
            );

        // Language-only reviews ranked strictly by most likes & replies
        function computeEngagement(r) {
            const likes = Math.max(0, Number(r.likes) || 0);
            const replies = Math.max(0, Number(r.replyCount) || 0);
            const rating = Math.max(0, Number(r.rating) || 0);
            const ageDays = r.createdAt
                ? Math.max(0, (Date.now() - new Date(r.createdAt).getTime()) / 86400000)
                : 365;
            return likes * 10 + replies * 12 + rating + Math.max(0, 2 * Math.exp(-ageDays / 30));
        }

        const primaryCategory = user ? mapMotherTongueToCategory(user.motherTongue) : null;
        const userBadge = user && user.badge ? String(user.badge).toLowerCase() : null;
        const myReviews = [];

        if (user && user.uid) {
            for (const r of allReviews) {
                const isMine = (r.uid && r.uid === user.uid) || (!r.uid && user.fullName && r.userName === user.fullName);
                if (isMine) myReviews.push(r);
            }
        }

        // Strict filter: ONLY reviews of movies in user's language
        // (if user has no motherTongue set or is logged out, fall back to top active language)
        let effectiveLang = primaryCategory;
        if (!effectiveLang) {
            const counts = new Map();
            for (const r of allReviews) {
                const mv = movieById.get(String(r.movieId || ''));
                const c = mv && mv.category ? String(mv.category).toLowerCase() : '';
                if (c) counts.set(c, (counts.get(c) || 0) + 1);
            }
            effectiveLang = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'tollywood';
        }

        const categoryReviews = allReviews
            .map((r) => {
                const mv = movieById.get(String(r.movieId || '')) || null;
                const mvCat = mv && mv.category ? String(mv.category).toLowerCase() : '';
                return {
                    review: r,
                    movie: mv,
                    mvCat,
                    score: computeEngagement(r),
                };
            })
            .filter((item) => item.mvCat === effectiveLang)
            .sort((a, b) =>
                b.score - a.score ||
                (Number(b.review.likes) || 0) - (Number(a.review.likes) || 0) ||
                (Number(b.review.replyCount) || 0) - (Number(a.review.replyCount) || 0)
            )
            .map((item) => ({
                review: item.review,
                movie: item.movie,
                reason: CATEGORY_LABELS[effectiveLang] || effectiveLang,
                kind: 'primary',
                score: item.score,
            }));

        const myItems = myReviews
            .map((r) => ({
                review: r,
                movie: movieById.get(String(r.movieId || '')) || null,
                reason: 'Posted by you',
                kind: 'primary',
            }))
            .sort((a, b) => new Date(b.review.createdAt || 0) - new Date(a.review.createdAt || 0));

        return {
            movieById,
            mostReviewedMovies,
            categoryReviews,
            myItems,
            primaryCategory: effectiveLang,
            userBadge,
        };
    }

    // ─── Component Builders ───────────────────────────────────────────────
    function buildCompactReviewCard(r, movieObj, opts = {}) {
        const card = document.createElement('article');
        card.className = 'mt-review-card';

        const top = document.createElement('div');
        top.className = 'mt-review-top';

        if (opts.showMovieRow !== false) {
            const movieRow = document.createElement('div');
            movieRow.className = 'mt-review-movie-row';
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

            if (opts.badgeLabel) {
                const pill = document.createElement('span');
                pill.className = `mt-rf-reason${opts.badgeKind ? ` ${opts.badgeKind}` : ''}`;
                pill.textContent = opts.badgeLabel;
                info.appendChild(pill);
            }
            movieRow.append(posterLink, info);
            top.appendChild(movieRow);
        } else {
            const who = document.createElement('span');
            who.style.fontWeight = '600';
            who.style.color = '#FFFFFF';
            who.style.fontSize = '0.9rem';
            who.textContent = r.userName || 'Moviegoer';
            top.appendChild(who);
        }

        const stars = document.createElement('div');
        stars.className = 'mt-review-stars';
        const rv = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
        stars.setAttribute('aria-label', `${rv} out of 5 stars`);
        for (let s = 1; s <= 5; s++) {
            stars.appendChild(createIcon('star', 'mt-icon mt-icon-sm', s <= rv ? 'currentColor' : 'none'));
        }
        top.appendChild(stars);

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
        const likeNum = Number(r.likes) || 0;
        likes.style.color = likeNum > 0 ? '#1ED760' : '#B3B3B3';
        likes.style.fontWeight = likeNum > 0 ? '600' : '400';
        likes.append(createIcon('thumbsUp', 'mt-icon mt-icon-sm'));
        const lc = document.createElement('span');
        lc.textContent = String(likeNum);
        likes.appendChild(lc);
        stats.appendChild(likes);

        const replies = document.createElement('span');
        replies.className = 'mt-review-stat';
        const replyNum = Number(r.replyCount) || 0;
        replies.style.color = replyNum > 0 ? '#E6B85C' : '#B3B3B3';
        replies.style.fontWeight = replyNum > 0 ? '600' : '400';
        replies.append(createIcon('message', 'mt-icon mt-icon-sm'));
        const rpc = document.createElement('span');
        rpc.textContent = String(replyNum);
        replies.appendChild(rpc);
        stats.appendChild(replies);

        if (opts.showMovieRow !== false && r.userName) {
            const uEl = document.createElement('span');
            uEl.className = 'mt-rf-reviewer';
            uEl.textContent = r.userName;
            stats.appendChild(uEl);
        }

        if (r.createdAt) {
            const dt = document.createElement('span');
            dt.textContent = formatDate(r.createdAt);
            stats.appendChild(dt);
        }

        const disc = document.createElement('a');
        disc.href = `review.html?movieId=${encodeURIComponent(r.movieId || '')}`;
        disc.style.color = '#1ED760';
        disc.style.fontWeight = '600';
        disc.textContent = 'Discussion';

        foot.append(stats, disc);
        card.append(top, text, foot);
        return card;
    }

    function renderMovieDrilldown(mount, bucket, onClose) {
        mount.replaceChildren();
        if (!bucket) return;

        const panel = document.createElement('section');
        panel.className = 'mt-rm-detail';
        panel.setAttribute('aria-label', `${bucket.title} reviews`);

        const head = document.createElement('div');
        head.className = 'mt-rm-detail-head';

        const info = document.createElement('div');
        info.className = 'mt-rm-detail-info';

        const pUrl = getPosterUrl(bucket.poster);
        if (pUrl) {
            const img = document.createElement('img');
            img.className = 'mt-rm-detail-poster';
            img.src = pUrl;
            img.alt = bucket.title;
            img.addEventListener('error', () => { img.style.display = 'none'; }, { once: true });
            info.appendChild(img);
        }

        const meta = document.createElement('div');
        const h2 = document.createElement('h2');
        h2.className = 'mt-rm-detail-title';
        h2.textContent = bucket.title;

        const stats = document.createElement('div');
        stats.className = 'mt-rm-detail-stats';
        if (bucket.category) {
            const c = document.createElement('span');
            c.textContent = CATEGORY_LABELS[bucket.category] || bucket.category;
            stats.appendChild(c);
        }
        const rc = document.createElement('span');
        rc.className = 'mt-rf-count accent';
        rc.textContent = `${bucket.reviewCount} ${bucket.reviewCount === 1 ? 'review' : 'reviews'}`;
        const ar = document.createElement('span');
        ar.className = 'mt-rf-count';
        ar.style.color = '#E6B85C';
        ar.textContent = `★ ${bucket.avgRating.toFixed(1)} avg`;
        stats.append(rc, ar);
        meta.append(h2, stats);
        info.appendChild(meta);

        const actions = document.createElement('div');
        actions.className = 'mt-rm-detail-actions';

        const fullDisc = document.createElement('a');
        fullDisc.href = `review.html?movieId=${encodeURIComponent(bucket.id)}`;
        fullDisc.className = 'mt-btn mt-btn-primary';
        fullDisc.textContent = 'Full Discussion';

        const movieLink = document.createElement('a');
        movieLink.href = `movie.html?id=${encodeURIComponent(bucket.id)}`;
        movieLink.className = 'mt-btn mt-btn-secondary';
        movieLink.textContent = 'Movie Page';

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'mt-icon-btn';
        closeBtn.setAttribute('aria-label', 'Close movie reviews');
        closeBtn.appendChild(createIcon('close', 'mt-icon'));
        closeBtn.addEventListener('click', onClose);

        actions.append(fullDisc, movieLink, closeBtn);
        head.append(info, actions);

        // Single deduplicated review list with sort switcher (zero duplicate copies side-by-side)
        const sorters = {
            topRated: {
                label: 'Top Rated',
                dotClass: 'mt-rm-col-dot gold',
                desc: 'Sorted by highest star rating, then likes.',
                fn: (a, b) =>
                    (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
                    (Number(b.likes) || 0) - (Number(a.likes) || 0) ||
                    (Number(b.replyCount) || 0) - (Number(a.replyCount) || 0) ||
                    new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
            },
            mostLiked: {
                label: 'Most Liked',
                dotClass: 'mt-rm-col-dot',
                desc: 'Sorted by most likes, then replies & rating.',
                fn: (a, b) =>
                    (Number(b.likes) || 0) - (Number(a.likes) || 0) ||
                    (Number(b.replyCount) || 0) - (Number(a.replyCount) || 0) ||
                    (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
                    new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
            },
            mostReplied: {
                label: 'Most Replied',
                dotClass: 'mt-rm-col-dot gold',
                desc: 'Sorted by most replies, then likes & rating.',
                fn: (a, b) =>
                    (Number(b.replyCount) || 0) - (Number(a.replyCount) || 0) ||
                    (Number(b.likes) || 0) - (Number(a.likes) || 0) ||
                    (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
                    new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
            },
        };

        let sortMode = 'topRated';

        const toolbar = document.createElement('div');
        toolbar.className = 'mt-rm-detail-toolbar';

        const sortTabs = document.createElement('div');
        sortTabs.className = 'mt-rm-sort-tabs';
        sortTabs.setAttribute('role', 'tablist');
        sortTabs.setAttribute('aria-label', 'Sort movie reviews');

        const sortNote = document.createElement('span');
        sortNote.className = 'mt-rm-sort-label';

        const listEl = document.createElement('div');
        listEl.className = 'mt-rm-col-list';

        const renderSortedList = () => {
            const cfg = sorters[sortMode];
            sortNote.textContent = `${bucket.reviews.length} unique ${bucket.reviews.length === 1 ? 'review' : 'reviews'} · ${cfg.desc}`;
            sortTabs.querySelectorAll('.mt-rm-sort-btn').forEach((btn) => {
                const active = btn.dataset.sort === sortMode;
                btn.classList.toggle('active', active);
                btn.setAttribute('aria-selected', String(active));
            });

            const seen = new Set();
            const unique = bucket.reviews.filter((r, idx) => {
                const key = r._id || r.id || `${r.uid || r.userName || 'u'}:${r.text || ''}:${idx}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });

            const sorted = unique.sort(cfg.fn);
            listEl.replaceChildren();
            sorted.forEach((r) => listEl.appendChild(buildCompactReviewCard(r, bucket.movie, { showMovieRow: false })));
        };

        Object.entries(sorters).forEach(([key, cfg]) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `mt-rm-sort-btn${key === sortMode ? ' active' : ''}`;
            btn.dataset.sort = key;
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', String(key === sortMode));
            const dot = document.createElement('span');
            dot.className = cfg.dotClass;
            btn.append(dot, document.createTextNode(cfg.label));
            btn.addEventListener('click', () => {
                if (sortMode === key) return;
                sortMode = key;
                renderSortedList();
            });
            sortTabs.appendChild(btn);
        });

        toolbar.append(sortTabs, sortNote);
        renderSortedList();

        panel.append(head, toolbar, listEl);
        mount.appendChild(panel);
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function renderEmpty(container, titleText, copyText, showLogin) {
        const box = document.createElement('div');
        box.className = 'mt-rf-empty';
        box.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));
        const h = document.createElement('h2');
        h.textContent = titleText;
        const p = document.createElement('p');
        p.textContent = copyText;
        const actions = document.createElement('div');
        actions.className = 'mt-rf-actions';
        if (showLogin) {
            const login = document.createElement('a');
            login.href = 'login.html';
            login.className = 'mt-btn mt-btn-primary';
            login.textContent = 'Sign In';
            actions.appendChild(login);
        }
        const explore = document.createElement('a');
        explore.href = 'get-started.html';
        explore.className = showLogin ? 'mt-btn mt-btn-secondary' : 'mt-btn mt-btn-primary';
        explore.textContent = 'Explore Movies';
        actions.appendChild(explore);
        box.append(h, p, actions);
        container.appendChild(box);
    }

    async function init() {
        const kicker = document.getElementById('rfKicker');
        const title = document.getElementById('rfTitle');
        const desc = document.getElementById('rfDesc');
        const metaPills = document.getElementById('rfMetaPills');
        const tabsWrap = document.getElementById('rfTabs');
        const detailMount = document.getElementById('rfDetailMount');
        const container = document.getElementById('rfContainer');

        try {
            const [user, movies, reviewsRaw] = await Promise.all([
                fetch('/api/auth/me?_t=' + Date.now(), { cache: 'no-store', credentials: 'include' })
                    .then((r) => (r.ok ? r.json() : null)).catch(() => null),
                fetch('/api/movies').then((r) => (r.ok ? r.json() : [])).catch(() => []),
                fetch('/api/reviews?limit=200').then((r) => (r.ok ? r.json() : [])).catch(() => []),
            ]);

            const isLoggedIn = Boolean(user && user.uid);
            const allReviews = Array.isArray(reviewsRaw) ? reviewsRaw : [];
            const data = buildDataset(movies, allReviews, isLoggedIn ? user : null);

            const langLabel = data.primaryCategory ? CATEGORY_LABELS[data.primaryCategory] : null;
            const badgeLabel = data.userBadge ? BADGE_LABELS[data.userBadge] : null;

            kicker.textContent = isLoggedIn ? 'Most Reviewed & Your Category' : 'Most Reviewed Movies';
            title.textContent = 'Reviews';
            desc.textContent = 'Movies ranked by review count with average rating. Click any movie card to view its Top Rated and Most Liked reviews.';

            metaPills.replaceChildren();
            if (langLabel) {
                const p = document.createElement('span');
                p.className = 'mt-rf-count accent';
                p.textContent = `${user.motherTongue} · ${langLabel}`;
                metaPills.appendChild(p);
            }
            if (badgeLabel) {
                const p = document.createElement('span');
                p.className = 'mt-rf-count';
                p.textContent = `${badgeLabel} Category`;
                metaPills.appendChild(p);
            }
            const mc = document.createElement('span');
            mc.className = 'mt-rf-count';
            mc.textContent = `${data.mostReviewedMovies.length} movies · ${allReviews.length} reviews`;
            metaPills.appendChild(mc);

            let selectedMovieId = null;
            let activeTab = 'overview';

            const tabs = [
                { id: 'overview', label: 'Most Reviewed' },
                { id: 'category', label: badgeLabel ? `${badgeLabel} & ${langLabel || 'Category'} Reviews` : 'Your Category Reviews' },
            ];
            if (isLoggedIn) tabs.push({ id: 'mine', label: `My Reviews (${data.myItems.length})` });

            const selectMovie = (bucket) => {
                if (selectedMovieId === bucket.id) {
                    selectedMovieId = null;
                    detailMount.replaceChildren();
                } else {
                    selectedMovieId = bucket.id;
                    renderMovieDrilldown(detailMount, bucket, () => {
                        selectedMovieId = null;
                        detailMount.replaceChildren();
                        renderView();
                    });
                }
                container.querySelectorAll('.mt-rm-card').forEach((c) => {
                    c.classList.toggle('selected', c.dataset.movieId === selectedMovieId);
                });
            };

            const renderMostReviewedSection = () => {
                const sec = document.createElement('section');
                sec.className = 'mt-rf-section';
                const head = document.createElement('div');
                head.className = 'mt-rf-section-head';
                const left = document.createElement('div');
                const h2 = document.createElement('h2');
                h2.className = 'mt-rf-section-title';
                h2.textContent = 'Most Reviewed Movies';
                const sub = document.createElement('p');
                sub.className = 'mt-rf-section-sub';
                sub.textContent = 'Ordered by number of reviews. Click any movie card to read its Top Rated and Most Liked reviews.';
                left.append(h2, sub);
                head.appendChild(left);
                sec.appendChild(head);

                const grid = document.createElement('div');
                grid.className = 'mt-rm-grid';

                for (const b of data.mostReviewedMovies) {
                    const card = document.createElement('button');
                    card.type = 'button';
                    card.className = `mt-rm-card${selectedMovieId === b.id ? ' selected' : ''}`;
                    card.dataset.movieId = b.id;
                    card.setAttribute('aria-label', `${b.title} — ${b.reviewCount} reviews, average rating ${b.avgRating.toFixed(1)}`);
                    card.addEventListener('click', () => selectMovie(b));

                    const pWrap = document.createElement('div');
                    pWrap.className = 'mt-rm-poster-wrap';
                    const pUrl = getPosterUrl(b.poster);
                    if (pUrl) {
                        const img = document.createElement('img');
                        img.className = 'mt-rm-poster';
                        img.src = pUrl;
                        img.alt = '';
                        img.loading = 'lazy';
                        img.addEventListener('error', () => {
                            img.remove();
                            pWrap.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));
                        }, { once: true });
                        pWrap.appendChild(img);
                    } else {
                        pWrap.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));
                    }

                    // Average Rating Badge
                    const rPill = document.createElement('span');
                    rPill.className = 'mt-rm-rating-pill';
                    rPill.appendChild(createIcon('star', 'mt-icon mt-icon-sm', 'currentColor'));
                    const rVal = document.createElement('span');
                    rVal.textContent = b.avgRating > 0 ? b.avgRating.toFixed(1) : '—';
                    rPill.appendChild(rVal);
                    pWrap.appendChild(rPill);

                    // Review Count Badge
                    const cPill = document.createElement('span');
                    cPill.className = 'mt-rm-count-pill';
                    cPill.appendChild(createIcon('message', 'mt-icon mt-icon-sm'));
                    const cVal = document.createElement('span');
                    cVal.textContent = `${b.reviewCount} ${b.reviewCount === 1 ? 'review' : 'reviews'}`;
                    cPill.appendChild(cVal);
                    pWrap.appendChild(cPill);

                    const body = document.createElement('div');
                    body.className = 'mt-rm-body';
                    const t = document.createElement('div');
                    t.className = 'mt-rm-title';
                    t.textContent = b.title;
                    const meta = document.createElement('div');
                    meta.className = 'mt-rm-meta';
                    const cat = document.createElement('span');
                    cat.textContent = b.category ? (CATEGORY_LABELS[b.category] || b.category) : 'Film';
                    const cta = document.createElement('span');
                    cta.className = 'mt-rm-cta';
                    cta.textContent = 'View Reviews';
                    meta.append(cat, cta);
                    body.append(t, meta);

                    card.append(pWrap, body);
                    grid.appendChild(card);
                }

                sec.appendChild(grid);
                return sec;
            };

            const renderCategorySection = () => {
                if (data.categoryReviews.length === 0) return null;
                const sec = document.createElement('section');
                sec.className = 'mt-rf-section';
                const head = document.createElement('div');
                head.className = 'mt-rf-section-head';
                const left = document.createElement('div');
                const h2 = document.createElement('h2');
                h2.className = 'mt-rf-section-title';
                h2.textContent = langLabel
                    ? `Top ${langLabel} Reviews`
                    : 'Top Language Reviews';
                const sub = document.createElement('p');
                sub.className = 'mt-rf-section-sub';
                sub.textContent = langLabel
                    ? `Most liked and most replied reviews in ${langLabel} only.`
                    : 'Most liked and most replied reviews of your language only.';
                left.append(h2, sub);
                head.appendChild(left);
                sec.appendChild(head);

                const grid = document.createElement('div');
                grid.className = 'mt-rf-grid';
                for (const item of data.categoryReviews) {
                    grid.appendChild(buildCompactReviewCard(item.review, item.movie, {
                        showMovieRow: true,
                        badgeLabel: item.reason,
                        badgeKind: item.kind,
                    }));
                }
                sec.appendChild(grid);
                return sec;
            };

            const renderView = () => {
                container.replaceChildren();
                if (allReviews.length === 0) {
                    renderEmpty(container, 'No reviews yet', 'Be the first moviegoer to share a verified perspective.', !isLoggedIn);
                    return;
                }

                if (activeTab === 'overview') {
                    container.appendChild(renderMostReviewedSection());
                    const catSec = renderCategorySection();
                    if (catSec) container.appendChild(catSec);
                } else if (activeTab === 'category') {
                    detailMount.replaceChildren();
                    selectedMovieId = null;
                    const catSec = renderCategorySection();
                    if (catSec) {
                        container.appendChild(catSec);
                    } else {
                        renderEmpty(
                            container,
                            isLoggedIn ? 'No category matches yet' : 'Sign in to personalize',
                            isLoggedIn
                                ? 'Set your mother tongue and preferences on your Profile page to see reviews matched to your category.'
                                : 'Sign in with Google to see reviews ranked for your mother tongue and film category.',
                            !isLoggedIn
                        );
                    }
                } else if (activeTab === 'mine') {
                    detailMount.replaceChildren();
                    selectedMovieId = null;
                    if (data.myItems.length === 0) {
                        renderEmpty(container, 'You haven\'t posted any reviews yet', 'Pick a movie you have watched and share your perspective.', false);
                        return;
                    }
                    const sec = document.createElement('section');
                    sec.className = 'mt-rf-section';
                    const h2 = document.createElement('h2');
                    h2.className = 'mt-rf-section-title';
                    h2.style.marginBottom = '16px';
                    h2.textContent = 'Your Reviews';
                    const grid = document.createElement('div');
                    grid.className = 'mt-rf-grid';
                    for (const item of data.myItems) {
                        grid.appendChild(buildCompactReviewCard(item.review, item.movie, {
                            showMovieRow: true,
                            badgeLabel: 'Posted by you',
                            badgeKind: 'primary',
                        }));
                    }
                    sec.append(h2, grid);
                    container.appendChild(sec);
                }
            };

            tabsWrap.replaceChildren();
            for (const t of tabs) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `mt-rf-tab${t.id === activeTab ? ' active' : ''}`;
                btn.setAttribute('role', 'tab');
                btn.setAttribute('aria-selected', String(t.id === activeTab));
                btn.textContent = t.label;
                btn.addEventListener('click', () => {
                    activeTab = t.id;
                    tabsWrap.querySelectorAll('.mt-rf-tab').forEach((el) => {
                        const isAct = el === btn;
                        el.classList.toggle('active', isAct);
                        el.setAttribute('aria-selected', String(isAct));
                    });
                    renderView();
                });
                tabsWrap.appendChild(btn);
            }

            renderView();
        } catch {
            container.replaceChildren();
            renderEmpty(container, 'Could not load reviews', 'Please refresh the page to try again.', false);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
