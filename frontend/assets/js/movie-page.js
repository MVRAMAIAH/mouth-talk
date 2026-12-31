/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — Movie Detail Page · Editorial Cinema Controller
   Features:
   - Mathematically matched Poster (6fr, 2:3) + Trailer (16fr, 16:9) diptych
   - Theater / Dim Lights mode + Share link button
   - Editorial 2-column details band with Swiss Credits ledger
   - Real audience rating distribution bars (computed from live /api/reviews)
   - Audience review cards + "More From This Cinema" related films strip
   - Pure DOM construction (no XSS sinks, no emojis, strict YouTube sandbox)
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    const CATEGORY_META = {
        tollywood:  { label: 'Telugu Cinema', pill: 'Telugu',     href: 'tolly.html' },
        bollywood:  { label: 'Bollywood',     pill: 'Bollywood',  href: 'hindi.html' },
        kollywood:  { label: 'Kollywood',     pill: 'Kollywood',  href: 'kollywood.html' },
        mollywood:  { label: 'Mollywood',     pill: 'Mollywood',  href: 'mollywood.html' },
        sandalwood: { label: 'Sandalwood',    pill: 'Sandalwood', href: 'sandalwood.html' },
        hollywood:  { label: 'Hollywood',     pill: 'Hollywood',  href: 'hollywood.html' },
        webseries:  { label: 'Web Series',    pill: 'Web Series', href: 'webseries.html' },
    };

    const BADGE_LABELS = {
        rocky: 'Action',
        ram: 'Love',
        shivaji: 'Period',
        anil: 'Family',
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
        star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
        film: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M7 3v18"></path><path d="M3 7.5h4"></path><path d="M3 12h18"></path><path d="M3 16.5h4"></path><path d="M17 3v18"></path><path d="M17 7.5h4"></path><path d="M17 16.5h4"></path>',
        arrowLeft: '<path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path>',
        arrowRight: '<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>',
        thumbsUp: '<path d="M7 10v12"></path><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"></path>',
        menu: '<line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line>',
        close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
        chevronLeft: '<path d="m15 18-6-6 6-6"></path>',
        share: '<circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"></line><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"></line>',
        moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>',
        play: '<polygon points="6 3 20 12 6 21 6 3"></polygon>',
        check: '<path d="M20 6 9 17l-5-5"></path>',
        edit: '<path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path>',
    };

    let currentUser = null;
    let isLoggedIn = false;
    let allMovies = [];
    let searchTimer = null;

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

    function safeYouTubeEmbedUrl(raw) {
        if (!raw || typeof raw !== 'string') return '';
        let candidate = raw.trim();
        if (candidate.includes('<iframe')) {
            const m = candidate.match(/src=["']([^"']+)["']/i);
            candidate = m ? m[1] : '';
        }
        if (!candidate) return '';
        try {
            const u = new URL(candidate);
            const host = u.hostname.toLowerCase();
            const isAllowedHost = host === 'www.youtube.com' || host === 'youtube.com' || host === 'www.youtube-nocookie.com';
            if (u.protocol === 'https:' && isAllowedHost && u.pathname.startsWith('/embed/')) {
                return u.href;
            }
            if (u.protocol === 'https:' && (host === 'www.youtube.com' || host === 'youtube.com') && u.pathname === '/watch') {
                const v = u.searchParams.get('v');
                if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
                    return `https://www.youtube-nocookie.com/embed/${v}`;
                }
            }
            return '';
        } catch {
            return '';
        }
    }

    function getPosterUrl(poster) {
        if (!poster || typeof poster !== 'string') return '';
        if (poster.startsWith('http://') || poster.startsWith('https://')) return safeUrl(poster, '');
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

    function isMeaningfulCredit(val) {
        const s = String(val || '').trim().toLowerCase();
        return s.length > 0 && s !== 'none' && s !== 'no one' && s !== 'n/a' && s !== '-';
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

    function attachPosterWithFallback(container, movie, className, lazy = false) {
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
        img.alt = `${formatTitle(movie.title)} poster`;
        img.className = className;
        img.decoding = 'async';
        if (lazy) img.loading = 'lazy';
        img.addEventListener('error', () => img.replaceWith(makeFallback()), { once: true });
        container.appendChild(img);
    }

    function toggleTheaterMode(forceState) {
        const next = typeof forceState === 'boolean'
            ? forceState
            : !document.body.classList.contains('theater-mode');
        document.body.classList.toggle('theater-mode', next);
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
            const editBtn = document.getElementById('movieAdminEditBtn');
            if (editBtn) editBtn.style.display = 'inline-flex';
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

    // ─── Header Search ────────────────────────────────────────────────────
    function setupHeaderSearch() {
        const input = document.getElementById('movieHeaderSearchInput');
        const resultsEl = document.getElementById('movieHeaderSearchResults');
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
            if (!q) { renderIdle(); return; }

            const qLower = q.toLowerCase();
            const matchedMovies = allMovies
                .filter((m) =>
                    String(m.title || '').toLowerCase().includes(qLower) ||
                    String(m.category || '').toLowerCase().includes(qLower) ||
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
                        const cm = CATEGORY_META[String(m.category || '').toLowerCase()];
                        sub.textContent = cm ? cm.pill : (m.category || '');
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

                const av = document.createElement('div');
                av.className = 'mt-popover-avatar';
                av.textContent = String(n.senderName || 'M').charAt(0).toUpperCase();
                row.appendChild(av);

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

    // ─── Not Found State ──────────────────────────────────────────────────
    function renderNotFound() {
        const main = document.getElementById('main-content');
        if (!main) return;
        main.replaceChildren();

        const wrap = document.createElement('div');
        wrap.className = 'mt-container';

        const card = document.createElement('div');
        card.className = 'mt-notfound-card';

        const iconBox = document.createElement('div');
        iconBox.className = 'mt-notfound-icon';
        iconBox.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));

        const h = document.createElement('h1');
        h.textContent = 'Film not found';

        const p = document.createElement('p');
        p.textContent = 'The film you are looking for does not exist or may have been removed from the catalogue.';

        const btn = document.createElement('a');
        btn.href = 'get-started.html';
        btn.className = 'mt-btn mt-btn-primary';
        btn.textContent = 'Return to Explore';

        card.append(iconBox, h, p, btn);
        wrap.appendChild(card);
        main.appendChild(wrap);
    }

    // ─── Main Editorial Renderer ──────────────────────────────────────────
    function renderMovie(movie, reviews, globalRatings) {
        const main = document.getElementById('main-content');
        if (!main) return;
        main.replaceChildren();

        const prettyTitle = formatTitle(movie.title);
        document.title = `${prettyTitle} — MouthTalk`;

        const catKey = String(movie.category || '').toLowerCase();
        const catMeta = CATEGORY_META[catKey] || { label: movie.category || 'Cinema', pill: movie.category || 'Film', href: 'get-started.html' };
        const yearStr = extractReleaseYear(movie);
        const embedUrl = safeYouTubeEmbedUrl(movie.trailer);

        // Compute real star distribution strictly from fetched reviews
        const counts = [0, 0, 0, 0, 0, 0]; // index 1..5
        const validRatings = [];
        for (const r of reviews) {
            const n = Math.round(Number(r.rating));
            if (Number.isFinite(n) && n >= 1 && n <= 5) {
                counts[n] += 1;
                validRatings.push(n);
            }
        }
        const totalReviews = validRatings.length;
        const avgRating = totalReviews > 0
            ? validRatings.reduce((a, b) => a + b, 0) / totalReviews
            : 0;

        // Theater scrim + exit pill
        let scrim = document.getElementById('theaterScrim');
        if (!scrim) {
            scrim = document.createElement('div');
            scrim.id = 'theaterScrim';
            scrim.className = 'mt-theater-scrim';
            scrim.addEventListener('click', () => toggleTheaterMode(false));
            document.body.appendChild(scrim);
        }
        let exitBtn = document.getElementById('theaterExitBtn');
        if (!exitBtn) {
            exitBtn = document.createElement('button');
            exitBtn.id = 'theaterExitBtn';
            exitBtn.type = 'button';
            exitBtn.className = 'mt-theater-exit';
            exitBtn.append(createIcon('close', 'mt-icon mt-icon-sm'), document.createTextNode('Exit Theater'));
            exitBtn.addEventListener('click', () => toggleTheaterMode(false));
            document.body.appendChild(exitBtn);
        }

        // ═════════════════════════════════════════════════════════════════
        // 1. HERO MEDIA STAGE — Exact 6:16 Poster + Trailer Diptych
        // ═════════════════════════════════════════════════════════════════
        const hero = document.createElement('section');
        hero.className = 'mt-movie-hero';

        const bg = document.createElement('div');
        bg.className = 'mt-movie-hero-bg';
        bg.setAttribute('aria-hidden', 'true');
        const bgUrl = getPosterUrl(movie.poster);
        if (bgUrl) bg.style.backgroundImage = `url("${bgUrl}")`;

        const inner = document.createElement('div');
        inner.className = 'mt-container mt-movie-hero-inner mt-stage-enter';

        // Top utility bar: Breadcrumb left + Dim/Share right
        const topbar = document.createElement('div');
        topbar.className = 'mt-hero-topbar';

        const crumb = document.createElement('nav');
        crumb.className = 'mt-breadcrumb';
        crumb.setAttribute('aria-label', 'Breadcrumb');

        const expLink = document.createElement('a');
        expLink.href = 'get-started.html';
        expLink.append(createIcon('chevronLeft', 'mt-icon mt-icon-sm'), document.createTextNode('Explore'));

        const sep1 = document.createElement('span');
        sep1.setAttribute('aria-hidden', 'true');
        sep1.textContent = '/';

        const catLink = document.createElement('a');
        catLink.href = catMeta.href;
        catLink.textContent = catMeta.label;

        const sep2 = document.createElement('span');
        sep2.setAttribute('aria-hidden', 'true');
        sep2.textContent = '/';

        const cur = document.createElement('span');
        cur.className = 'mt-breadcrumb-current';
        cur.textContent = prettyTitle;

        crumb.append(expLink, sep1, catLink, sep2, cur);

        const utils = document.createElement('div');
        utils.className = 'mt-hero-utils';

        if (embedUrl) {
            const dimBtn = document.createElement('button');
            dimBtn.type = 'button';
            dimBtn.className = 'mt-util-btn';
            dimBtn.setAttribute('aria-label', 'Dim lights for trailer');
            const dimLbl = document.createElement('span');
            dimLbl.className = 'mt-util-label';
            dimLbl.textContent = 'Theater Mode';
            dimBtn.append(createIcon('moon', 'mt-icon mt-icon-sm'), dimLbl);
            dimBtn.addEventListener('click', () => toggleTheaterMode());
            utils.appendChild(dimBtn);
        }

        const shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'mt-util-btn';
        shareBtn.setAttribute('aria-label', 'Copy link to this film');
        const shareLbl = document.createElement('span');
        shareLbl.className = 'mt-util-label';
        shareLbl.textContent = 'Share';
        shareBtn.append(createIcon('share', 'mt-icon mt-icon-sm'), shareLbl);
        shareBtn.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(window.location.href);
                shareLbl.textContent = 'Copied';
                if (typeof mtToast === 'function') mtToast('Film link copied to clipboard.', 'success');
                setTimeout(() => { shareLbl.textContent = 'Share'; }, 2000);
            } catch {
                if (typeof mtToast === 'function') mtToast('Could not copy link automatically.', 'info');
            }
        });
        utils.appendChild(shareBtn);

        topbar.append(crumb, utils);

        // Matched Poster (6fr, 2:3) + Trailer (16fr, 16:9)
        const mediaStage = document.createElement('div');
        mediaStage.className = 'mt-media-stage';

        const posterWrap = document.createElement('div');
        posterWrap.className = 'mt-spotlight-poster-wrap';
        attachPosterWithFallback(posterWrap, movie, 'mt-spotlight-poster', false);
        mediaStage.appendChild(posterWrap);

        if (embedUrl) {
            const frame = document.createElement('div');
            frame.className = 'mt-trailer-frame';

            const iframe = document.createElement('iframe');
            iframe.className = 'mt-trailer-iframe';
            iframe.src = embedUrl;
            iframe.title = `${prettyTitle} Official Trailer`;
            iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
            iframe.setAttribute('allowfullscreen', '');
            iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups');
            iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');

            const label = document.createElement('span');
            label.className = 'mt-trailer-label';
            label.append(createIcon('play', 'mt-icon mt-icon-sm', 'currentColor'), document.createTextNode('Official Trailer'));

            frame.append(iframe, label);
            mediaStage.appendChild(frame);
        } else {
            const emptyTrailer = document.createElement('div');
            emptyTrailer.className = 'mt-trailer-empty';
            const tIcon = document.createElement('div');
            tIcon.className = 'mt-trailer-empty-icon';
            tIcon.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));
            const tTitle = document.createElement('strong');
            tTitle.textContent = 'Official trailer unavailable';
            const tSub = document.createElement('span');
            tSub.textContent = `Explore cast, synopsis, and audience opinions for ${prettyTitle} below.`;
            emptyTrailer.append(tIcon, tTitle, tSub);
            mediaStage.appendChild(emptyTrailer);
        }

        inner.append(topbar, mediaStage);
        hero.append(bg, inner);
        main.appendChild(hero);

        // ═════════════════════════════════════════════════════════════════
        // 2. EDITORIAL DETAILS BAND (2-Column Magazine Spread)
        // ═════════════════════════════════════════════════════════════════
        const detailsSec = document.createElement('section');
        detailsSec.className = 'mt-details-section';
        detailsSec.setAttribute('aria-labelledby', 'movieTitleHeading');

        const dContainer = document.createElement('div');
        dContainer.className = 'mt-container';

        const edGrid = document.createElement('div');
        edGrid.className = 'mt-editorial-grid';

        // Left Column: Primary Editorial Content
        const edMain = document.createElement('div');
        edMain.className = 'mt-editorial-main';

        const tags = document.createElement('div');
        tags.className = 'mt-meta-tags';
        const catTag = document.createElement('span');
        catTag.className = 'mt-meta-pill';
        catTag.textContent = catMeta.label;
        tags.appendChild(catTag);

        if (yearStr) {
            const yrTag = document.createElement('span');
            yrTag.className = 'mt-meta-pill neutral';
            yrTag.textContent = yearStr;
            tags.appendChild(yrTag);
        }

        if (Array.isArray(movie.genres) && movie.genres.length > 0) {
            for (const g of movie.genres) {
                const label = String(g || '').trim();
                if (!label) continue;
                const gTag = document.createElement('span');
                gTag.className = 'mt-meta-pill neutral';
                gTag.textContent = label;
                tags.appendChild(gTag);
            }
        }

        const titleEl = document.createElement('h1');
        titleEl.id = 'movieTitleHeading';
        titleEl.className = 'mt-spotlight-title';
        titleEl.textContent = prettyTitle;

        const ratingStrip = document.createElement('div');
        ratingStrip.className = 'mt-rating-strip';
        if (totalReviews > 0) {
            const stars = document.createElement('span');
            stars.className = 'mt-rating-stars';
            stars.setAttribute('aria-label', `${avgRating.toFixed(1)} out of 5 stars`);
            const rounded = Math.round(avgRating);
            for (let s = 1; s <= 5; s++) {
                stars.appendChild(createIcon('star', 'mt-icon mt-icon-sm', s <= rounded ? 'currentColor' : 'none'));
            }
            const score = document.createElement('span');
            score.className = 'mt-rating-score';
            score.textContent = `${avgRating.toFixed(1)} / 5`;
            const sep = document.createElement('span');
            sep.className = 'mt-rating-sep';
            const cnt = document.createElement('span');
            cnt.className = 'mt-rating-count';
            cnt.textContent = `${totalReviews} verified ${totalReviews === 1 ? 'review' : 'reviews'}`;
            ratingStrip.append(stars, score, sep, cnt);
        } else {
            const noRate = document.createElement('span');
            noRate.className = 'mt-rating-count';
            noRate.textContent = 'Awaiting first ticket-verified review.';
            ratingStrip.appendChild(noRate);
        }

        const synBlock = document.createElement('div');
        synBlock.className = 'mt-synopsis-block';
        const synLbl = document.createElement('div');
        synLbl.className = 'mt-block-label';
        synLbl.textContent = 'Synopsis';
        const synopsis = document.createElement('p');
        synopsis.className = 'mt-spotlight-synopsis';
        synopsis.textContent = String(movie.synopsis || '').trim() || 'Synopsis coming soon.';
        synBlock.append(synLbl, synopsis);

        const actions = document.createElement('div');
        actions.className = 'mt-spotlight-actions';

        const revBtn = document.createElement('a');
        revBtn.href = `review.html?movieId=${encodeURIComponent(movie.id)}`;
        revBtn.className = 'mt-btn mt-btn-primary';
        revBtn.appendChild(document.createTextNode(totalReviews > 0 ? 'Explore Reviews' : 'Write First Review'));
        if (totalReviews > 0) {
            const b = document.createElement('span');
            b.className = 'mt-btn-badge';
            b.textContent = String(totalReviews);
            revBtn.appendChild(b);
        }
        revBtn.appendChild(createIcon('arrowRight', 'mt-icon mt-icon-sm'));

        const backBtn = document.createElement('button');
        backBtn.type = 'button';
        backBtn.className = 'mt-btn mt-btn-secondary';
        backBtn.append(createIcon('arrowLeft', 'mt-icon mt-icon-sm'), document.createTextNode('Back'));
        backBtn.addEventListener('click', () => {
            if (window.history.length > 1) window.history.back();
            else window.location.href = catMeta.href;
        });

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.id = 'movieAdminEditBtn';
        editBtn.className = 'mt-btn mt-btn-secondary';
        editBtn.append(createIcon('edit', 'mt-icon mt-icon-sm'), document.createTextNode('Edit'));
        editBtn.style.display = (currentUser && currentUser.isAdmin) ? 'inline-flex' : 'none';
        editBtn.addEventListener('click', () => {
            if (typeof openModal === 'function') openModal(movie);
        });

        actions.append(revBtn, backBtn, editBtn);
        edMain.append(tags, titleEl, ratingStrip, synBlock, actions);

        // Right Column: Swiss Credits Ledger + Rating Breakdown Card
        const edRail = document.createElement('aside');
        edRail.className = 'mt-editorial-rail';

        const castParts = [movie.actor, movie.actress].filter(isMeaningfulCredit).map(formatTitle);
        const ledgerRows = [];
        if (isMeaningfulCredit(movie.director)) ledgerRows.push({ key: 'Director', val: formatTitle(movie.director) });
        if (castParts.length > 0)                ledgerRows.push({ key: 'Starring', val: castParts.join(', ') });
        if (isMeaningfulCredit(movie.music))    ledgerRows.push({ key: 'Music',    val: formatTitle(movie.music) });
        if (isMeaningfulCredit(movie.producer)) ledgerRows.push({ key: 'Producer', val: formatTitle(movie.producer) });
        ledgerRows.push({ key: 'Industry', val: catMeta.label });
        if (yearStr) ledgerRows.push({ key: 'Release', val: yearStr });

        const creditsCard = document.createElement('div');
        creditsCard.className = 'mt-rail-card';
        const cTitle = document.createElement('h2');
        cTitle.className = 'mt-rail-title';
        cTitle.textContent = 'Cast & Crew';
        const ledger = document.createElement('div');
        ledger.className = 'mt-ledger';
        for (const row of ledgerRows) {
            const r = document.createElement('div');
            r.className = 'mt-ledger-row';
            const k = document.createElement('div');
            k.className = 'mt-ledger-key';
            k.textContent = row.key;
            const v = document.createElement('div');
            v.className = 'mt-ledger-val';
            v.textContent = row.val;
            r.append(k, v);
            ledger.appendChild(r);
        }
        creditsCard.append(cTitle, ledger);
        edRail.appendChild(creditsCard);

        // Real Audience Rating Breakdown Card
        const breakdownCard = document.createElement('div');
        breakdownCard.className = 'mt-rail-card';
        const bTitle = document.createElement('h2');
        bTitle.className = 'mt-rail-title';
        bTitle.textContent = 'Audience Consensus';
        breakdownCard.appendChild(bTitle);

        if (totalReviews > 0) {
            const bHead = document.createElement('div');
            bHead.className = 'mt-breakdown-head';
            const big = document.createElement('div');
            big.className = 'mt-breakdown-big';
            const num = document.createElement('span');
            num.className = 'mt-breakdown-num';
            num.textContent = avgRating.toFixed(1);
            const outOf = document.createElement('span');
            outOf.className = 'mt-breakdown-outof';
            outOf.textContent = '/ 5.0';
            big.append(num, outOf);
            const tot = document.createElement('span');
            tot.className = 'mt-rating-count';
            tot.textContent = `${totalReviews} ${totalReviews === 1 ? 'rating' : 'ratings'}`;
            bHead.append(big, tot);
            breakdownCard.appendChild(bHead);

            const bars = document.createElement('div');
            bars.className = 'mt-breakdown-bars';
            for (let star = 5; star >= 1; star--) {
                const row = document.createElement('div');
                row.className = 'mt-bar-row';
                const lbl = document.createElement('span');
                lbl.className = 'mt-bar-label';
                lbl.append(document.createTextNode(String(star)), createIcon('star', 'mt-icon mt-icon-sm', 'currentColor'));
                const track = document.createElement('div');
                track.className = 'mt-bar-track';
                const fill = document.createElement('div');
                fill.className = 'mt-bar-fill';
                fill.style.width = `${Math.round((counts[star] / totalReviews) * 100)}%`;
                track.appendChild(fill);
                const cnt = document.createElement('span');
                cnt.className = 'mt-bar-count';
                cnt.textContent = String(counts[star]);
                row.append(lbl, track, cnt);
                bars.appendChild(row);
            }
            breakdownCard.appendChild(bars);
        } else {
            const emptyMsg = document.createElement('p');
            emptyMsg.className = 'mt-breakdown-empty';
            emptyMsg.textContent = 'Ratings appear here only after ticket-verified viewers share their perspective. No scores are seeded or estimated.';
            breakdownCard.appendChild(emptyMsg);
        }
        edRail.appendChild(breakdownCard);

        edGrid.append(edMain, edRail);
        dContainer.appendChild(edGrid);
        detailsSec.appendChild(dContainer);
        main.appendChild(detailsSec);

        // ═════════════════════════════════════════════════════════════════
        // 3. AUDIENCE REVIEWS PREVIEW
        // ═════════════════════════════════════════════════════════════════
        const revSec = document.createElement('section');
        revSec.className = 'mt-section mt-section-alt';
        revSec.setAttribute('aria-labelledby', 'movieReviewsHeading');

        const rContainer = document.createElement('div');
        rContainer.className = 'mt-container';

        const rHead = document.createElement('div');
        rHead.className = 'mt-section-head';
        const rHeadText = document.createElement('div');
        const rk = document.createElement('div');
        rk.className = 'mt-section-kicker';
        rk.textContent = 'Word of Mouth';
        const rh = document.createElement('h2');
        rh.className = 'mt-section-title';
        rh.id = 'movieReviewsHeading';
        rh.textContent = 'Audience Reviews';
        const rd = document.createElement('p');
        rd.className = 'mt-section-desc';
        rd.textContent = 'Verified opinions from ticketed viewers.';
        rHeadText.append(rk, rh, rd);

        const viewAll = document.createElement('a');
        viewAll.href = `review.html?movieId=${encodeURIComponent(movie.id)}`;
        viewAll.className = 'mt-view-all';
        viewAll.append(document.createTextNode(reviews.length > 0 ? 'All Reviews' : 'Write a Review'), createIcon('arrowRight', 'mt-icon mt-icon-sm'));
        rHead.append(rHeadText, viewAll);
        rContainer.appendChild(rHead);

        if (reviews.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'mt-movie-rev-empty';
            const left = document.createElement('div');
            const eh = document.createElement('h3');
            eh.textContent = 'Be the first voice on this film';
            const ep = document.createElement('p');
            ep.textContent = `Watched ${prettyTitle}? Verify your ticket booking code to start the conversation.`;
            left.append(eh, ep);
            const eBtn = document.createElement('a');
            eBtn.href = `review.html?movieId=${encodeURIComponent(movie.id)}`;
            eBtn.className = 'mt-btn mt-btn-primary';
            eBtn.textContent = 'Open Reviews Page';
            empty.append(left, eBtn);
            rContainer.appendChild(empty);
        } else {
            const rGrid = document.createElement('div');
            rGrid.className = 'mt-reviews-grid';

            for (const r of reviews.slice(0, 3)) {
                const card = document.createElement('article');
                card.className = 'mt-review-card';

                const top = document.createElement('div');
                top.className = 'mt-review-top';
                const author = document.createElement('div');
                author.className = 'mt-review-author';
                const av = document.createElement('div');
                av.className = 'mt-review-avatar';
                av.textContent = String(r.userName || 'V').trim().charAt(0).toUpperCase();
                const aMeta = document.createElement('div');
                aMeta.className = 'mt-review-author-meta';
                const uname = document.createElement('div');
                uname.className = 'mt-review-username';
                uname.textContent = r.userName || 'Viewer';
                aMeta.appendChild(uname);
                if (r.userBadge && BADGE_LABELS[r.userBadge]) {
                    const badge = document.createElement('div');
                    badge.className = 'mt-review-badge';
                    badge.textContent = BADGE_LABELS[r.userBadge];
                    aMeta.appendChild(badge);
                }
                author.append(av, aMeta);

                const stars = document.createElement('div');
                stars.className = 'mt-review-stars';
                const rv = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
                stars.setAttribute('aria-label', `${rv} out of 5 stars`);
                for (let s = 1; s <= 5; s++) {
                    stars.appendChild(createIcon('star', 'mt-icon mt-icon-sm', s <= rv ? 'currentColor' : 'none'));
                }
                top.append(author, stars);

                const text = document.createElement('p');
                text.className = 'mt-review-excerpt';
                text.textContent = r.text || '';

                const foot = document.createElement('div');
                foot.className = 'mt-review-foot';
                const stats = document.createElement('div');
                stats.className = 'mt-review-stats';
                const likes = document.createElement('span');
                likes.className = 'mt-review-stat';
                likes.append(createIcon('thumbsUp', 'mt-icon mt-icon-sm'), document.createTextNode(String(Number(r.likes) || 0)));
                stats.appendChild(likes);
                if (r.createdAt) {
                    const dt = document.createElement('span');
                    dt.textContent = formatRelativeTime(r.createdAt);
                    stats.appendChild(dt);
                }
                const readLink = document.createElement('a');
                readLink.href = `review.html?movieId=${encodeURIComponent(movie.id)}`;
                readLink.style.color = 'var(--accent)';
                readLink.style.fontWeight = '500';
                readLink.textContent = 'Join Discussion';
                foot.append(stats, readLink);

                card.append(top, text, foot);
                rGrid.appendChild(card);
            }
            rContainer.appendChild(rGrid);
        }

        revSec.appendChild(rContainer);
        main.appendChild(revSec);

        // ═════════════════════════════════════════════════════════════════
        // 4. MORE TO EXPLORE (Real Sibling Films From Catalogue)
        // ═════════════════════════════════════════════════════════════════
        const uniqueAll = deduplicateMovies(allMovies).filter(
            (m) => m.id !== movie.id && String(m.title || '').toLowerCase() !== String(movie.title || '').toLowerCase()
        );
        const sameCat = uniqueAll.filter((m) => String(m.category || '').toLowerCase() === catKey);
        const others = uniqueAll.filter((m) => String(m.category || '').toLowerCase() !== catKey);
        const related = [...sameCat, ...others].slice(0, 5);

        if (related.length > 0) {
            const relSec = document.createElement('section');
            relSec.className = 'mt-section';
            relSec.setAttribute('aria-labelledby', 'relatedHeading');

            const relCont = document.createElement('div');
            relCont.className = 'mt-container';

            const relHead = document.createElement('div');
            relHead.className = 'mt-section-head';
            const relText = document.createElement('div');
            const relK = document.createElement('div');
            relK.className = 'mt-section-kicker';
            relK.textContent = 'Keep Discovering';
            const relH = document.createElement('h2');
            relH.className = 'mt-section-title';
            relH.id = 'relatedHeading';
            relH.textContent = sameCat.length >= 2 ? `More in ${catMeta.label}` : 'More on MouthTalk';
            relText.append(relK, relH);

            const relAll = document.createElement('a');
            relAll.href = sameCat.length >= 2 ? catMeta.href : 'get-started.html';
            relAll.className = 'mt-view-all';
            relAll.append(document.createTextNode('View All'), createIcon('arrowRight', 'mt-icon mt-icon-sm'));
            relHead.append(relText, relAll);

            const relGrid = document.createElement('div');
            relGrid.className = 'mt-movie-grid';
            for (const rm of related) {
                const card = document.createElement('a');
                card.className = 'mt-movie-card';
                card.href = `movie.html?id=${encodeURIComponent(rm.id)}`;

                const pw = document.createElement('div');
                pw.className = 'mt-movie-poster-wrap';
                attachPosterWithFallback(pw, rm, 'mt-movie-poster', true);

                const gr = globalRatings.get(rm.id);
                if (gr && gr.count > 0) {
                    const pill = document.createElement('span');
                    pill.className = 'mt-movie-rating-pill';
                    pill.append(createIcon('star', 'mt-icon mt-icon-sm', 'currentColor'), document.createTextNode(gr.avg.toFixed(1)));
                    pw.appendChild(pill);
                }

                const body = document.createElement('div');
                body.className = 'mt-movie-body';
                const t = document.createElement('h3');
                t.className = 'mt-movie-title';
                t.textContent = formatTitle(rm.title);
                const meta = document.createElement('div');
                meta.className = 'mt-movie-meta';
                const mc = document.createElement('span');
                mc.className = 'mt-movie-cat';
                mc.textContent = CATEGORY_META[String(rm.category || '').toLowerCase()]?.pill || 'Film';
                meta.appendChild(mc);
                const yr = extractReleaseYear(rm);
                if (yr) {
                    const yEl = document.createElement('span');
                    yEl.className = 'mt-movie-year';
                    yEl.textContent = yr;
                    meta.appendChild(yEl);
                }
                body.append(t, meta);
                card.append(pw, body);
                relGrid.appendChild(card);
            }

            relCont.append(relHead, relGrid);
            relSec.appendChild(relCont);
            main.appendChild(relSec);
        }
    }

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
                toggleTheaterMode(false);
            }
        });
    }

    async function init() {
        const header = document.getElementById('siteHeader');
        if (header) {
            window.addEventListener('scroll', () => {
                header.classList.toggle('scrolled', window.scrollY > 12);
            }, { passive: true });
        }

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

        bindPopover('searchToggleBtn', 'searchPopover', () => {
            const input = document.getElementById('movieHeaderSearchInput');
            if (input) setTimeout(() => input.focus(), 60);
        });
        bindPopover('notifToggleBtn', 'notifPopover', loadNotifications);
        bindPopover('profileToggleBtn', 'profilePopover');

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

        const adminBtn = document.getElementById('navAdminAddBtn');
        const menuAdminBtn = document.getElementById('menuAdminAddBtn');
        if (adminBtn) adminBtn.addEventListener('click', () => { if (typeof openModal === 'function') openModal(); });
        if (menuAdminBtn) menuAdminBtn.addEventListener('click', () => {
            closeAllPopovers();
            if (typeof openModal === 'function') openModal();
        });

        setupHeaderSearch();
        setupInfoModal();

        if (window.__USER__) {
            updateAuthUI(window.__USER__);
        } else {
            window.addEventListener('authReady', (e) => updateAuthUI(e.detail), { once: true });
        }

        const params = new URLSearchParams(window.location.search);
        const movieId = params.get('id') || params.get('movie') || '';

        const [moviesData, movieReviewsData, allReviewsData] = await Promise.all([
            fetch('/api/movies').then((r) => (r.ok ? r.json() : [])).catch(() => []),
            movieId
                ? fetch(`/api/reviews?movieId=${encodeURIComponent(movieId)}&limit=100`).then((r) => (r.ok ? r.json() : [])).catch(() => [])
                : Promise.resolve([]),
            fetch('/api/reviews?limit=100').then((r) => (r.ok ? r.json() : [])).catch(() => []),
        ]);

        allMovies = Array.isArray(moviesData) ? moviesData : [];
        const movie = movieId
            ? allMovies.find((m) => m.id === movieId)
            : allMovies[0];

        if (!movie) {
            renderNotFound();
            return;
        }

        // Build global rating lookup for Related Films pills
        const globalRatings = new Map();
        for (const r of (Array.isArray(allReviewsData) ? allReviewsData : [])) {
            if (!r || !r.movieId) continue;
            const n = Number(r.rating);
            if (!Number.isFinite(n) || n < 1 || n > 5) continue;
            const entry = globalRatings.get(r.movieId) || { sum: 0, count: 0, avg: 0 };
            entry.sum += n;
            entry.count += 1;
            entry.avg = entry.sum / entry.count;
            globalRatings.set(r.movieId, entry);
        }

        renderMovie(movie, Array.isArray(movieReviewsData) ? movieReviewsData : [], globalRatings);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
