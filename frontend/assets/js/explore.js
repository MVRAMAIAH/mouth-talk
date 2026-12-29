/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — Explore Movies Controller
   Reuses existing backend APIs (/api/auth/me, /api/auth/logout, /api/movies,
   /api/reviews, /api/users/search, /api/notifications*) and admin modal.
   Pure DOM construction — zero XSS sinks, zero emojis.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    // Strictly existing categories and artwork from frontend/assets/images/
    const CATEGORIES = [
        { key: 'tollywood',  name: 'Telugu Cinema', sub: 'Tollywood',     href: 'tolly.html',      img: '../assets/images/get_started_tolly.jpg',  featured: true  },
        { key: 'bollywood',  name: 'Bollywood',     sub: 'Hindi Cinema',  href: 'hindi.html',      img: '../assets/images/get_started_bolly.jpg',  featured: false },
        { key: 'kollywood',  name: 'Kollywood',     sub: 'Tamil Cinema',  href: 'kollywood.html',  img: '../assets/images/ps.jpg',                 featured: false },
        { key: 'mollywood',  name: 'Mollywood',     sub: 'Malayalam',     href: 'mollywood.html',  img: '../assets/images/get_started_molly.jpg',  featured: false },
        { key: 'sandalwood', name: 'Sandalwood',    sub: 'Kannada',       href: 'sandalwood.html', img: '../assets/images/get_started_sandal.jpg', featured: false },
        { key: 'hollywood',  name: 'Hollywood',     sub: 'International', href: 'hollywood.html',  img: '../assets/images/hollywood.jpg',          featured: false },
        { key: 'webseries',  name: 'Web Series',    sub: 'Episodic',      href: 'webseries.html',  img: '../assets/images/webseries.jpg',          featured: false },
    ];

    const CATEGORY_LABELS = {
        tollywood: 'Telugu',
        bollywood: 'Bollywood',
        kollywood: 'Kollywood',
        mollywood: 'Mollywood',
        sandalwood: 'Sandalwood',
        hollywood: 'Hollywood',
        webseries: 'Web Series',
    };

    const BADGE_LABELS = {
        rocky: 'Mass & Action',
        ram: 'Storyteller',
        shivaji: 'Emotion & Craft',
        anil: 'Entertainer',
    };

    const INFO_COPY = {
        privacy: {
            title: 'Privacy Policy',
            body: 'MouthTalk uses your sign-in details strictly to verify your identity, personalize your profile, and link reviews to your account. We do not sell personal data or display private contact information publicly.',
        },
        terms: {
            title: 'Terms & Conditions',
            body: 'Community reviews must reflect genuine viewing experiences submitted with valid booking codes. Abusive, misleading, or automated content may be removed to protect the integrity of word-of-mouth ratings.',
        },
        contact: {
            title: 'Contact MouthTalk',
            body: 'Have feedback, partnerships, or a film listing request? Reach out directly to the MouthTalk creator community via Instagram (@mr_ramaiah) or visit the About page to meet the team.',
        },
    };

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const ICON_PATHS = {
        arrowRight: '<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>',
        star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
        film: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M7 3v18"></path><path d="M3 7.5h4"></path><path d="M3 12h18"></path><path d="M3 16.5h4"></path><path d="M17 3v18"></path><path d="M17 7.5h4"></path><path d="M17 16.5h4"></path>',
        menu: '<line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line>',
        close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
        search: '<circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path>',
    };

    let currentUser = null;
    let isLoggedIn = false;
    let allMovies = [];
    let uniqueMovies = [];
    let movieRatings = new Map();
    let activeCategory = 'all';
    let filterQuery = '';
    let activeSort = 'recent';
    let searchTimer = null;

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ─── Helpers ──────────────────────────────────────────────────────────
    function createIcon(name, className = 'mt-icon', fill = 'none') {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', fill);
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', className);
        svg.innerHTML = ICON_PATHS[name] || '';
        return svg;
    }

    function safeUrl(value, fallback = '') {
        if (!value || typeof value !== 'string') return fallback;
        try {
            const u = new URL(value, window.location.origin);
            return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : fallback;
        } catch {
            return fallback;
        }
    }

    function getPosterUrl(poster) {
        if (!poster || typeof poster !== 'string') return '';
        if (poster.startsWith('http://') || poster.startsWith('https://')) {
            return safeUrl(poster, '');
        }
        const filename = poster.includes('.') ? poster : `${poster}.jpg`;
        return `/assets/images/${encodeURIComponent(filename)}`;
    }

    function extractReleaseYear(movie) {
        if (movie && movie.year) return String(movie.year);
        if (movie && typeof movie.synopsis === 'string') {
            const match = movie.synopsis.match(/\((19|20)\d{2}\)/);
            if (match) return match[0].slice(1, 5);
        }
        return '';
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

    function formatRelativeTime(dateStr) {
        if (!dateStr) return '';
        const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
        if (diff < 60) return 'just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
        return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }

    function deduplicateMovies(list) {
        const seen = new Set();
        const out = [];
        for (const m of list) {
            if (!m || !m.id) continue;
            const key = `${String(m.title || '').trim().toLowerCase()}|${String(m.poster || '').trim().toLowerCase()}`;
            if (seen.has(key)) continue;
            seen.add(key);
            out.push(m);
        }
        return out;
    }

    function buildRatingsMap(reviews) {
        const map = new Map();
        for (const r of reviews) {
            if (!r || !r.movieId) continue;
            const rating = Number(r.rating);
            if (!Number.isFinite(rating) || rating < 1 || rating > 5) continue;
            const entry = map.get(r.movieId) || { sum: 0, count: 0, avg: 0 };
            entry.sum += rating;
            entry.count += 1;
            entry.avg = entry.sum / entry.count;
            map.set(r.movieId, entry);
        }
        return map;
    }

    function attachPosterWithFallback(container, movie, className, lazy = true) {
        const src = getPosterUrl(movie.poster);
        const makeFallback = () => {
            const fb = document.createElement('div');
            fb.className = 'mt-poster-fallback';
            fb.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));
            const title = document.createElement('span');
            title.className = 'mt-poster-fallback-title';
            title.textContent = formatTitle(movie.title);
            fb.appendChild(title);
            return fb;
        };

        if (!src) {
            container.appendChild(makeFallback());
            return;
        }

        const img = document.createElement('img');
        img.src = src;
        img.alt = formatTitle(movie.title);
        img.className = className;
        img.decoding = 'async';
        if (lazy) img.loading = 'lazy';
        img.addEventListener('error', () => img.replaceWith(makeFallback()), { once: true });
        container.appendChild(img);
    }

    // ─── Auth UI Sync ─────────────────────────────────────────────────────
    function updateAuthUI(user) {
        const loginLink = document.getElementById('navLoginLink');
        const profileAnchor = document.getElementById('navProfileAnchor');
        const profileAvatar = document.getElementById('navProfileAvatar');
        const profileName = document.getElementById('navProfileName');
        const adminBtn = document.getElementById('navAdminAddBtn');
        const menuAdminBtn = document.getElementById('menuAdminAddBtn');
        const mobileAuthLink = document.getElementById('mobileAuthLink');

        if (!user) {
            if (loginLink) loginLink.style.display = 'inline-flex';
            if (profileAnchor) profileAnchor.style.display = 'none';
            if (adminBtn) adminBtn.style.display = 'none';
            if (menuAdminBtn) menuAdminBtn.style.display = 'none';
            return;
        }

        currentUser = user;
        isLoggedIn = true;
        window.__USER__ = user;

        if (loginLink) loginLink.style.display = 'none';
        if (profileAnchor) profileAnchor.style.display = 'block';

        const firstName = (user.fullName || 'Member').split(' ')[0];
        if (profileName) profileName.textContent = firstName;

        if (profileAvatar) {
            profileAvatar.replaceChildren();
            const pic = safeUrl(user.picture, '');
            if (pic) {
                const img = document.createElement('img');
                img.src = pic;
                img.alt = '';
                img.className = 'mt-profile-avatar';
                img.addEventListener('error', () => {
                    img.remove();
                    profileAvatar.textContent = firstName.charAt(0).toUpperCase();
                }, { once: true });
                profileAvatar.appendChild(img);
            } else {
                profileAvatar.textContent = firstName.charAt(0).toUpperCase();
            }
        }

        if (mobileAuthLink) {
            mobileAuthLink.textContent = `${firstName}'s Profile`;
            mobileAuthLink.setAttribute('href', 'profile.html');
        }

        if (user.isAdmin) {
            if (adminBtn) adminBtn.style.display = 'inline-flex';
            if (menuAdminBtn) menuAdminBtn.style.display = 'flex';
            if (typeof injectAdminModal === 'function') injectAdminModal();
            if (allMovies.length > 0) renderCatalogue();
        }

        fetchUnreadCount();
    }

    // ─── Popovers ─────────────────────────────────────────────────────────
    function closeAllPopovers(exceptId = null) {
        document.querySelectorAll('.mt-popover.open').forEach((pop) => {
            if (pop.id !== exceptId) {
                pop.classList.remove('open');
                const btn = pop.parentElement && pop.parentElement.querySelector('[aria-expanded]');
                if (btn) btn.setAttribute('aria-expanded', 'false');
            }
        });
    }

    function bindPopover(btnId, popId, onOpen) {
        const btn = document.getElementById(btnId);
        const pop = document.getElementById(popId);
        if (!btn || !pop) return;

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = pop.classList.contains('open');
            closeAllPopovers(popId);
            pop.classList.toggle('open', !isOpen);
            btn.setAttribute('aria-expanded', String(!isOpen));
            if (!isOpen && typeof onOpen === 'function') onOpen();
        });
    }

    // ─── Global Header Search (Films + Members) ───────────────────────────
    function setupHeaderSearch() {
        const input = document.getElementById('exploreHeaderSearchInput');
        const resultsEl = document.getElementById('exploreHeaderSearchResults');
        if (!input || !resultsEl) return;

        const renderIdle = () => {
            resultsEl.replaceChildren();
            const empty = document.createElement('div');
            empty.className = 'mt-popover-empty';
            empty.textContent = 'Search films in catalogue or type 2+ characters to find members.';
            resultsEl.appendChild(empty);
        };
        renderIdle();

        input.addEventListener('input', () => {
            const q = input.value.trim();
            clearTimeout(searchTimer);
            if (!q) {
                renderIdle();
                return;
            }

            const qLower = q.toLowerCase();
            const matchedMovies = allMovies
                .filter((m) =>
                    String(m.title || '').toLowerCase().includes(qLower) ||
                    String(m.category || '').toLowerCase().includes(qLower) ||
                    String(m.actor || '').toLowerCase().includes(qLower) ||
                    String(m.director || '').toLowerCase().includes(qLower)
                )
                .slice(0, 4);

            searchTimer = setTimeout(async () => {
                let matchedUsers = [];
                if (q.length >= 2) {
                    try {
                        const res = await fetch(`/api/users/search?query=${encodeURIComponent(q)}`);
                        if (res.ok) matchedUsers = await res.json();
                    } catch { /* ignore */ }
                }

                resultsEl.replaceChildren();
                if (matchedMovies.length === 0 && matchedUsers.length === 0) {
                    const empty = document.createElement('div');
                    empty.className = 'mt-popover-empty';
                    empty.textContent = `No films or members matched "${q}".`;
                    resultsEl.appendChild(empty);
                    return;
                }

                if (matchedMovies.length > 0) {
                    const lbl = document.createElement('div');
                    lbl.className = 'mt-popover-label';
                    lbl.textContent = 'Films';
                    resultsEl.appendChild(lbl);

                    for (const m of matchedMovies) {
                        const item = document.createElement('button');
                        item.type = 'button';
                        item.className = 'mt-popover-item';
                        item.addEventListener('click', () => {
                            window.location.href = `movie.html?id=${encodeURIComponent(m.id)}`;
                        });

                        const thumbWrap = document.createElement('div');
                        thumbWrap.className = 'mt-popover-thumb';
                        thumbWrap.style.overflow = 'hidden';
                        attachPosterWithFallback(thumbWrap, m, 'mt-popover-thumb', false);

                        const meta = document.createElement('div');
                        meta.className = 'mt-popover-item-meta';
                        const title = document.createElement('div');
                        title.className = 'mt-popover-item-title';
                        title.textContent = formatTitle(m.title);
                        const sub = document.createElement('div');
                        sub.className = 'mt-popover-item-sub';
                        sub.textContent = CATEGORY_LABELS[String(m.category || '').toLowerCase()] || m.category || '';
                        meta.append(title, sub);
                        item.append(thumbWrap, meta);
                        resultsEl.appendChild(item);
                    }
                }

                if (matchedUsers.length > 0) {
                    const lbl = document.createElement('div');
                    lbl.className = 'mt-popover-label';
                    lbl.textContent = 'Members';
                    resultsEl.appendChild(lbl);

                    for (const u of matchedUsers.slice(0, 5)) {
                        const item = document.createElement('button');
                        item.type = 'button';
                        item.className = 'mt-popover-item';
                        item.addEventListener('click', () => {
                            window.location.href = `user-details.html?id=${encodeURIComponent(u.uid)}`;
                        });

                        const pic = safeUrl(u.picture, '');
                        if (pic) {
                            const img = document.createElement('img');
                            img.src = pic;
                            img.alt = '';
                            img.className = 'mt-popover-avatar';
                            img.addEventListener('error', () => {
                                const fb = document.createElement('div');
                                fb.className = 'mt-popover-avatar';
                                fb.textContent = String(u.username || 'M').charAt(0).toUpperCase();
                                img.replaceWith(fb);
                            }, { once: true });
                            item.appendChild(img);
                        } else {
                            const av = document.createElement('div');
                            av.className = 'mt-popover-avatar';
                            av.textContent = String(u.username || 'M').charAt(0).toUpperCase();
                            item.appendChild(av);
                        }

                        const meta = document.createElement('div');
                        meta.className = 'mt-popover-item-meta';
                        const name = document.createElement('div');
                        name.className = 'mt-popover-item-title';
                        name.textContent = u.username || 'Member';
                        const sub = document.createElement('div');
                        sub.className = 'mt-popover-item-sub';
                        sub.textContent = BADGE_LABELS[u.badge] || 'Community Member';
                        meta.append(name, sub);
                        item.appendChild(meta);
                        resultsEl.appendChild(item);
                    }
                }
            }, 220);
        });
    }

    // ─── Notifications ────────────────────────────────────────────────────
    async function fetchUnreadCount() {
        if (!isLoggedIn) return;
        const badge = document.getElementById('notifCountBadge');
        if (!badge) return;
        try {
            const res = await fetch('/api/notifications/unread-count', { credentials: 'include' });
            if (!res.ok) return;
            const data = await res.json();
            const count = Number(data.count) || 0;
            if (count > 0) {
                badge.textContent = count > 99 ? '99+' : String(count);
                badge.classList.add('active');
            } else {
                badge.classList.remove('active');
            }
        } catch { /* ignore */ }
    }

    async function loadNotifications() {
        const body = document.getElementById('notifPopoverBody');
        const markBtn = document.getElementById('notifMarkAllBtn');
        if (!body) return;
        body.replaceChildren();

        if (!isLoggedIn) {
            if (markBtn) markBtn.style.display = 'none';
            const empty = document.createElement('div');
            empty.className = 'mt-popover-empty';
            empty.textContent = 'Sign in to view notifications.';
            body.appendChild(empty);
            return;
        }

        if (markBtn) markBtn.style.display = 'inline-block';
        try {
            const res = await fetch('/api/notifications', { credentials: 'include' });
            if (!res.ok) throw new Error('Failed');
            const items = await res.json();
            if (!Array.isArray(items) || items.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'mt-popover-empty';
                empty.textContent = 'You are all caught up.';
                body.appendChild(empty);
                return;
            }

            for (const n of items.slice(0, 15)) {
                const row = document.createElement('button');
                row.type = 'button';
                row.className = `mt-popover-item${n.isRead ? '' : ' unread'}`;
                row.addEventListener('click', async () => {
                    try {
                        await fetch('/api/notifications/mark-read', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify({ id: n._id }),
                        });
                    } catch { /* ignore */ }
                    fetchUnreadCount();
                    if (n.type === 'follow' && n.referenceId) {
                        window.location.href = `user-details.html?id=${encodeURIComponent(n.referenceId)}`;
                    } else if (n.senderUid) {
                        window.location.href = `user-details.html?id=${encodeURIComponent(n.senderUid)}`;
                    }
                });

                const pic = safeUrl(n.senderAvatar, '');
                if (pic) {
                    const img = document.createElement('img');
                    img.src = pic;
                    img.alt = '';
                    img.className = 'mt-popover-avatar';
                    img.addEventListener('error', () => {
                        const fb = document.createElement('div');
                        fb.className = 'mt-popover-avatar';
                        fb.textContent = String(n.senderName || 'M').charAt(0).toUpperCase();
                        img.replaceWith(fb);
                    }, { once: true });
                    row.appendChild(img);
                } else {
                    const av = document.createElement('div');
                    av.className = 'mt-popover-avatar';
                    av.textContent = String(n.senderName || 'M').charAt(0).toUpperCase();
                    row.appendChild(av);
                }

                const meta = document.createElement('div');
                meta.className = 'mt-popover-item-meta';
                const title = document.createElement('div');
                title.className = 'mt-popover-item-title';
                title.textContent = `${n.senderName || 'Someone'} ${n.text || ''}`;
                const sub = document.createElement('div');
                sub.className = 'mt-popover-item-sub';
                sub.textContent = formatRelativeTime(n.createdAt);
                meta.append(title, sub);
                row.appendChild(meta);
                body.appendChild(row);
            }
        } catch {
            const empty = document.createElement('div');
            empty.className = 'mt-popover-empty';
            empty.textContent = 'Could not load notifications.';
            body.appendChild(empty);
        }
    }

    // ─── Browse By Cinema Cards ───────────────────────────────────────────
    function renderCinemaCards(movies) {
        const grid = document.getElementById('cinemaGrid');
        if (!grid) return;
        grid.replaceChildren();

        const counts = new Map();
        for (const m of movies) {
            const c = String(m.category || '').toLowerCase();
            counts.set(c, (counts.get(c) || 0) + 1);
        }

        for (const cat of CATEGORIES) {
            const card = document.createElement('a');
            card.href = cat.href;
            card.className = `mt-cinema-card${cat.featured ? ' featured' : ''}`;
            card.setAttribute('aria-label', `${cat.name} (${cat.sub})`);

            const img = document.createElement('img');
            img.src = cat.img;
            img.alt = `${cat.name} movies`;
            img.className = 'mt-cinema-img';
            img.loading = cat.featured ? 'eager' : 'lazy';
            img.decoding = 'async';

            const scrim = document.createElement('div');
            scrim.className = 'mt-cinema-scrim';
            scrim.setAttribute('aria-hidden', 'true');

            const count = counts.get(cat.key) || 0;
            const pill = document.createElement('span');
            pill.className = 'mt-cinema-count';
            pill.textContent = count > 0
                ? `${count} ${count === 1 ? 'film' : 'films'}`
                : 'Coming soon';

            const content = document.createElement('div');
            content.className = 'mt-cinema-content';

            const text = document.createElement('div');
            const name = document.createElement('h3');
            name.className = 'mt-cinema-name';
            name.textContent = cat.name;
            const sub = document.createElement('p');
            sub.className = 'mt-cinema-sub';
            sub.textContent = cat.sub;
            text.append(name, sub);

            const arrow = document.createElement('span');
            arrow.className = 'mt-cinema-arrow';
            arrow.appendChild(createIcon('arrowRight', 'mt-icon mt-icon-sm'));

            content.append(text, arrow);
            card.append(img, scrim, pill, content);
            grid.appendChild(card);
        }
    }

    // ─── Filter Chips ─────────────────────────────────────────────────────
    function renderFilterChips(movies) {
        const wrap = document.getElementById('filterChips');
        if (!wrap) return;
        wrap.replaceChildren();

        const counts = new Map();
        for (const m of movies) {
            const c = String(m.category || '').toLowerCase();
            counts.set(c, (counts.get(c) || 0) + 1);
        }

        const items = [
            { key: 'all', label: 'All', count: movies.length },
            ...CATEGORIES.map((c) => ({
                key: c.key,
                label: CATEGORY_LABELS[c.key] || c.name,
                count: counts.get(c.key) || 0,
            })),
        ];

        for (const item of items) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `mt-chip${activeCategory === item.key ? ' active' : ''}`;
            btn.setAttribute('aria-pressed', String(activeCategory === item.key));

            const lbl = document.createElement('span');
            lbl.textContent = item.label;
            const cnt = document.createElement('span');
            cnt.className = 'mt-chip-count';
            cnt.textContent = String(item.count);

            btn.append(lbl, cnt);
            btn.addEventListener('click', () => {
                activeCategory = item.key;
                wrap.querySelectorAll('.mt-chip').forEach((chip) => {
                    chip.classList.remove('active');
                    chip.setAttribute('aria-pressed', 'false');
                });
                btn.classList.add('active');
                btn.setAttribute('aria-pressed', 'true');
                renderCatalogue();
            });
            wrap.appendChild(btn);
        }
    }

    // ─── Full Catalogue Grid ──────────────────────────────────────────────
    function renderCatalogue() {
        const grid = document.getElementById('catalogueGrid');
        const statusEl = document.getElementById('catalogueStatusText');
        const resetBtn = document.getElementById('catalogueResetBtn');
        if (!grid) return;
        grid.replaceChildren();

        const source = activeCategory === 'all'
            ? uniqueMovies
            : allMovies.filter((m) => String(m.category || '').toLowerCase() === activeCategory);

        const q = filterQuery.trim().toLowerCase();
        let filtered = q
            ? source.filter((m) =>
                String(m.title || '').toLowerCase().includes(q) ||
                String(m.actor || '').toLowerCase().includes(q) ||
                String(m.actress || '').toLowerCase().includes(q) ||
                String(m.director || '').toLowerCase().includes(q) ||
                String(m.music || '').toLowerCase().includes(q)
            )
            : [...source];

        filtered.sort((a, b) => {
            if (activeSort === 'rating') {
                const ra = movieRatings.get(a.id)?.avg || 0;
                const rb = movieRatings.get(b.id)?.avg || 0;
                if (rb !== ra) return rb - ra;
            } else if (activeSort === 'title') {
                return formatTitle(a.title).localeCompare(formatTitle(b.title));
            }
            return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
        });

        const hasFilters = activeCategory !== 'all' || q.length > 0 || activeSort !== 'recent';
        if (statusEl) {
            const label = activeCategory === 'all' ? 'all categories' : (CATEGORY_LABELS[activeCategory] || activeCategory);
            statusEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'film' : 'films'} in ${label}${q ? ` matching "${filterQuery.trim()}"` : ''}.`;
        }
        if (resetBtn) {
            resetBtn.style.display = hasFilters ? 'inline-block' : 'none';
        }

        if (filtered.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'mt-explore-empty';
            empty.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));
            const h = document.createElement('h3');
            h.textContent = 'No films match your current view';
            const p = document.createElement('p');
            p.textContent = 'Try switching categories or clearing your search query.';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mt-btn mt-btn-secondary';
            btn.textContent = 'Reset Filters';
            btn.addEventListener('click', resetFilters);
            empty.append(h, p, btn);
            grid.appendChild(empty);
            return;
        }

        const frag = document.createDocumentFragment();
        for (const m of filtered) {
            const wrap = document.createElement('div');
            wrap.className = 'mt-movie-card-wrap';

            const card = document.createElement('a');
            card.className = 'mt-movie-card';
            card.href = `movie.html?id=${encodeURIComponent(m.id)}`;

            const posterWrap = document.createElement('div');
            posterWrap.className = 'mt-movie-poster-wrap';
            attachPosterWithFallback(posterWrap, m, 'mt-movie-poster', true);

            const ratingInfo = movieRatings.get(m.id);
            if (ratingInfo && ratingInfo.count > 0) {
                const pill = document.createElement('span');
                pill.className = 'mt-movie-rating-pill';
                pill.appendChild(createIcon('star', 'mt-icon mt-icon-sm', 'currentColor'));
                const val = document.createElement('span');
                val.textContent = ratingInfo.avg.toFixed(1);
                pill.appendChild(val);
                posterWrap.appendChild(pill);
            }

            const body = document.createElement('div');
            body.className = 'mt-movie-body';
            const title = document.createElement('h3');
            title.className = 'mt-movie-title';
            title.textContent = formatTitle(m.title);

            const meta = document.createElement('div');
            meta.className = 'mt-movie-meta';
            const cat = document.createElement('span');
            cat.className = 'mt-movie-cat';
            cat.textContent = CATEGORY_LABELS[String(m.category || '').toLowerCase()] || m.category || 'Film';
            meta.appendChild(cat);

            const yearStr = extractReleaseYear(m);
            if (yearStr) {
                const yr = document.createElement('span');
                yr.className = 'mt-movie-year';
                yr.textContent = yearStr;
                meta.appendChild(yr);
            }

            body.append(title, meta);
            card.append(posterWrap, body);
            wrap.appendChild(card);

            if (currentUser && currentUser.isAdmin) {
                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'mt-card-edit-btn';
                editBtn.textContent = 'Edit';
                editBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (typeof openModal === 'function') openModal(m);
                });
                wrap.appendChild(editBtn);
            }

            frag.appendChild(wrap);
        }

        grid.appendChild(frag);
    }

    function resetFilters() {
        activeCategory = 'all';
        filterQuery = '';
        activeSort = 'recent';
        const input = document.getElementById('catalogueSearchInput');
        const sort = document.getElementById('catalogueSortSelect');
        if (input) input.value = '';
        if (sort) sort.value = 'recent';
        renderFilterChips(allMovies);
        renderCatalogue();
    }

    // ─── Footer Info Modal ────────────────────────────────────────────────
    function setupInfoModal() {
        const backdrop = document.getElementById('infoModalBackdrop');
        const titleEl = document.getElementById('infoModalTitle');
        const bodyEl = document.getElementById('infoModalBody');
        const closeBtn = document.getElementById('infoModalClose');
        if (!backdrop || !titleEl || !bodyEl) return;

        document.querySelectorAll('[data-info-modal]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const copy = INFO_COPY[btn.getAttribute('data-info-modal')];
                if (!copy) return;
                titleEl.textContent = copy.title;
                bodyEl.textContent = copy.body;
                backdrop.classList.add('open');
            });
        });

        const close = () => backdrop.classList.remove('open');
        if (closeBtn) closeBtn.addEventListener('click', close);
        backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                close();
                closeAllPopovers();
            }
        });
    }

    function setupRevealAnimations() {
        const targets = document.querySelectorAll('.mt-reveal');
        if (prefersReducedMotion || !('IntersectionObserver' in window)) {
            targets.forEach((el) => el.classList.add('is-visible'));
            return;
        }
        const obs = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    obs.unobserve(entry.target);
                }
            }
        }, { threshold: 0.08 });
        targets.forEach((el) => obs.observe(el));
    }

    // ─── Bootstrap ────────────────────────────────────────────────────────
    async function init() {
        // Sticky header shadow border
        const header = document.getElementById('siteHeader');
        if (header) {
            window.addEventListener('scroll', () => {
                header.classList.toggle('scrolled', window.scrollY > 12);
            }, { passive: true });
        }

        // Mobile drawer
        const mobileBtn = document.getElementById('mobileMenuBtn');
        const mobileDrawer = document.getElementById('mobileDrawer');
        if (mobileBtn && mobileDrawer) {
            mobileBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const open = mobileDrawer.classList.toggle('open');
                mobileBtn.setAttribute('aria-expanded', String(open));
                mobileBtn.replaceChildren(createIcon(open ? 'close' : 'menu', 'mt-icon'));
            });
            mobileDrawer.querySelectorAll('a').forEach((a) => {
                a.addEventListener('click', () => {
                    mobileDrawer.classList.remove('open');
                    mobileBtn.setAttribute('aria-expanded', 'false');
                    mobileBtn.replaceChildren(createIcon('menu', 'mt-icon'));
                });
            });
        }

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.mt-popover-anchor')) closeAllPopovers();
            if (mobileDrawer && mobileDrawer.classList.contains('open') &&
                !e.target.closest('#mobileDrawer') && !e.target.closest('#mobileMenuBtn')) {
                mobileDrawer.classList.remove('open');
                if (mobileBtn) {
                    mobileBtn.setAttribute('aria-expanded', 'false');
                    mobileBtn.replaceChildren(createIcon('menu', 'mt-icon'));
                }
            }
        });

        // Popovers
        bindPopover('searchToggleBtn', 'searchPopover', () => {
            const input = document.getElementById('exploreHeaderSearchInput');
            if (input) setTimeout(() => input.focus(), 60);
        });
        bindPopover('notifToggleBtn', 'notifPopover', loadNotifications);
        bindPopover('profileToggleBtn', 'profilePopover');

        // Mark all read
        const markAllBtn = document.getElementById('notifMarkAllBtn');
        if (markAllBtn) {
            markAllBtn.addEventListener('click', async () => {
                if (!isLoggedIn) return;
                try {
                    await fetch('/api/notifications/mark-read', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                    });
                    fetchUnreadCount();
                    loadNotifications();
                } catch { /* ignore */ }
            });
        }

        // Logout
        const logoutBtn = document.getElementById('menuLogoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                try {
                    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
                } catch { /* ignore */ }
                sessionStorage.removeItem('mt_user');
                window.location.href = 'login.html';
            });
        }

        // Admin Add Movie
        const adminBtn = document.getElementById('navAdminAddBtn');
        const menuAdminBtn = document.getElementById('menuAdminAddBtn');
        if (adminBtn) adminBtn.addEventListener('click', () => { if (typeof openModal === 'function') openModal(); });
        if (menuAdminBtn) menuAdminBtn.addEventListener('click', () => {
            closeAllPopovers();
            if (typeof openModal === 'function') openModal();
        });

        // Catalogue controls
        const catSearch = document.getElementById('catalogueSearchInput');
        if (catSearch) {
            catSearch.addEventListener('input', () => {
                filterQuery = catSearch.value;
                renderCatalogue();
            });
        }
        const catSort = document.getElementById('catalogueSortSelect');
        if (catSort) {
            catSort.addEventListener('change', () => {
                activeSort = catSort.value;
                renderCatalogue();
            });
        }
        const resetBtn = document.getElementById('catalogueResetBtn');
        if (resetBtn) resetBtn.addEventListener('click', resetFilters);

        setupHeaderSearch();
        setupInfoModal();
        setupRevealAnimations();

        // Sync auth immediately from auth-guard cache when present
        if (window.__USER__) {
            updateAuthUI(window.__USER__);
        } else {
            window.addEventListener('authReady', (e) => updateAuthUI(e.detail), { once: true });
        }

        // Render category cards immediately with existing artwork while API loads
        renderCinemaCards([]);

        // Fetch live movies & reviews concurrently
        const [moviesData, reviewsData] = await Promise.all([
            fetch('/api/movies').then((r) => (r.ok ? r.json() : [])).catch(() => []),
            fetch('/api/reviews?limit=100').then((r) => (r.ok ? r.json() : [])).catch(() => []),
        ]);

        allMovies = Array.isArray(moviesData) ? moviesData : [];
        uniqueMovies = deduplicateMovies(allMovies);
        const reviews = Array.isArray(reviewsData) ? reviewsData : [];
        movieRatings = buildRatingsMap(reviews);

        renderCinemaCards(allMovies);
        renderFilterChips(allMovies);
        renderCatalogue();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
