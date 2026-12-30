/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — Homepage Controller
   Preserves all existing backend APIs, auth flows, movies, reviews,
   notifications, search, and admin functionality.
   Uses safe DOM construction (no innerHTML with untrusted data) and
   zero emoji icons (inline Lucide SVG paths).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    // ─── Category Registry (strictly matches existing app pages) ──────────
    const CATEGORIES = [
        { key: 'tollywood',  name: 'Telugu Cinema', sub: 'Tollywood',   href: 'pages/tolly.html',      wide: true  },
        { key: 'bollywood',  name: 'Bollywood',     sub: 'Hindi Cinema', href: 'pages/hindi.html',     wide: false },
        { key: 'hollywood',  name: 'Hollywood',     sub: 'International', href: 'pages/hollywood.html', wide: false },
        { key: 'kollywood',  name: 'Kollywood',     sub: 'Tamil Cinema', href: 'pages/kollywood.html', wide: false },
        { key: 'mollywood',  name: 'Mollywood',     sub: 'Malayalam',   href: 'pages/mollywood.html',  wide: false },
        { key: 'sandalwood', name: 'Sandalwood',    sub: 'Kannada',     href: 'pages/sandalwood.html', wide: false },
        { key: 'webseries',  name: 'Web Series',    sub: 'Episodic',    href: 'pages/webseries.html',  wide: false },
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

    // ─── State ────────────────────────────────────────────────────────────
    let currentUser = null;
    let isLoggedIn = false;
    let allMovies = [];
    let curatedMovies = [];
    let reviewsList = [];
    let movieRatings = new Map(); // movieId -> { sum, count, avg }
    let activeSlide = 0;
    let carouselTimer = null;
    let searchTimer = null;
    let prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ─── Safe Helpers ─────────────────────────────────────────────────────
    const SVG_NS = 'http://www.w3.org/2000/svg';

    const ICON_PATHS = {
        search: '<circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path>',
        bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path>',
        arrowRight: '<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>',
        chevronLeft: '<path d="m15 18-6-6 6-6"></path>',
        chevronRight: '<path d="m9 18 6-6-6-6"></path>',
        star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
        thumbsUp: '<path d="M7 10v12"></path><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"></path>',
        message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>',
        ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"></path><path d="M13 5v2"></path><path d="M13 17v2"></path><path d="M13 11v2"></path>',
        users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>',
        sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"></path>',
        film: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M7 3v18"></path><path d="M3 7.5h4"></path><path d="M3 12h18"></path><path d="M3 16.5h4"></path><path d="M17 3v18"></path><path d="M17 7.5h4"></path><path d="M17 16.5h4"></path>',
        menu: '<line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line>',
        close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
    };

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
        // Convert ALL-CAPS or all-lowercase titles into refined title case for editorial consistency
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
        img.addEventListener('error', () => {
            img.replaceWith(makeFallback());
        }, { once: true });
        container.appendChild(img);
    }

    // ─── Auth Toast & Navigation Gate ─────────────────────────────────────
    let toastHideTimer = null;
    function showLoginToast(message) {
        const toast = document.getElementById('loginToast');
        if (!toast) return;
        const msgEl = document.getElementById('loginToastMsg');
        if (msgEl && message) msgEl.textContent = message;
        toast.classList.add('show');
        clearTimeout(toastHideTimer);
        toastHideTimer = setTimeout(() => toast.classList.remove('show'), 3600);
    }

    function handleAuthNav(url) {
        if (isLoggedIn) {
            window.location.href = url;
        } else {
            showLoginToast('Sign in to access this page.');
        }
    }

    // Expose globally for existing scripts/links if referenced
    window.handleAuthNav = handleAuthNav;
    window.showLoginToast = showLoginToast;

    // ─── Auth UI Sync ─────────────────────────────────────────────────────
    function updateAuthUI(user) {
        const loginLink = document.getElementById('navLoginLink');
        const profileAnchor = document.getElementById('navProfileAnchor');
        const profileAvatar = document.getElementById('navProfileAvatar');
        const profileName = document.getElementById('navProfileName');
        const adminBtn = document.getElementById('navAdminAddBtn');
        const mobileAuthLink = document.getElementById('mobileAuthLink');
        const joinCta = document.getElementById('heroSecondaryCta');

        if (!user) {
            if (loginLink) loginLink.style.display = 'inline-flex';
            if (profileAnchor) profileAnchor.style.display = 'none';
            if (adminBtn) adminBtn.style.display = 'none';
            if (mobileAuthLink) {
                mobileAuthLink.textContent = 'Login';
                mobileAuthLink.setAttribute('href', 'pages/login.html');
            }
            if (joinCta) joinCta.setAttribute('href', 'pages/login.html');
            return;
        }

        currentUser = user;
        isLoggedIn = true;
        window.__USER__ = user;

        if (loginLink) loginLink.style.display = 'none';
        if (profileAnchor) profileAnchor.style.display = 'block';

        const firstName = (user.fullName || 'Member').split(' ')[0];
        if (profileName) profileName.textContent = firstName;
        const profileEmailEl = document.getElementById('navProfileEmail');
        if (profileEmailEl) {
            profileEmailEl.textContent = user.email || user.phone || 'Open profile';
        }
        const profileCardLink = document.getElementById('navProfileCardLink');
        if (profileCardLink) {
            profileCardLink.title = user.email ? `${user.fullName || firstName} (${user.email})` : 'Open Profile';
        }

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
            mobileAuthLink.setAttribute('href', 'pages/profile.html');
        }

        if (joinCta) {
            joinCta.setAttribute('href', 'pages/profile.html');
        }

        if (user.isAdmin && adminBtn) {
            adminBtn.style.display = 'inline-flex';
        }

        fetchUnreadCount();
    }

    // ─── Popover Management ───────────────────────────────────────────────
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

    // ─── Search (Films + Real Users API) ──────────────────────────────────
    function setupSearch() {
        const input = document.getElementById('homeSearchInput');
        const resultsEl = document.getElementById('homeSearchResults');
        if (!input || !resultsEl) return;

        function renderIdleState() {
            resultsEl.replaceChildren();
            const msg = document.createElement('div');
            msg.className = 'mt-popover-empty';
            msg.textContent = 'Search films in catalogue or type 2+ characters to find members.';
            resultsEl.appendChild(msg);
        }

        renderIdleState();

        input.addEventListener('input', () => {
            const q = input.value.trim();
            clearTimeout(searchTimer);

            if (!q) {
                renderIdleState();
                return;
            }

            // Local film match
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
                    } catch { /* ignore network failure */ }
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
                            window.location.href = `pages/movie.html?id=${encodeURIComponent(m.id)}`;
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
                            window.location.href = `pages/user-details.html?id=${encodeURIComponent(u.uid)}`;
                        });

                        const pic = safeUrl(u.picture, '');
                        if (pic) {
                            const img = document.createElement('img');
                            img.src = pic;
                            img.alt = '';
                            img.className = 'mt-popover-avatar';
                            img.addEventListener('error', () => {
                                const fallback = document.createElement('div');
                                fallback.className = 'mt-popover-avatar';
                                fallback.textContent = String(u.username || 'M').charAt(0).toUpperCase();
                                img.replaceWith(fallback);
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

    // ─── Notifications (Real API) ─────────────────────────────────────────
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
            empty.textContent = 'Sign in to view likes, replies, and new followers.';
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
                        window.location.href = `pages/user-details.html?id=${encodeURIComponent(n.referenceId)}`;
                    } else if (n.senderUid) {
                        window.location.href = `pages/user-details.html?id=${encodeURIComponent(n.senderUid)}`;
                    }
                });

                const av = document.createElement('div');
                av.className = 'mt-popover-avatar';
                const pic = safeUrl(n.senderAvatar, '');
                if (pic) {
                    const img = document.createElement('img');
                    img.src = pic;
                    img.alt = '';
                    img.className = 'mt-popover-avatar';
                    img.addEventListener('error', () => {
                        const fallback = document.createElement('div');
                        fallback.className = 'mt-popover-avatar';
                        fallback.textContent = String(n.senderName || 'M').charAt(0).toUpperCase();
                        img.replaceWith(fallback);
                    }, { once: true });
                    row.appendChild(img);
                } else {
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
            empty.textContent = 'Could not load notifications right now.';
            body.appendChild(empty);
        }
    }

    // ─── Hero Curated Poster Stage ────────────────────────────────────────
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

    function selectHeroMovies(movies) {
        // Deduplicate & prefer movies across diverse categories with known crisp poster files
        const unique = deduplicateMovies(movies);
        const byCat = [];
        const usedIds = new Set();

        for (const cat of ['tollywood', 'bollywood', 'kollywood', 'sandalwood', 'mollywood', 'hollywood']) {
            const pick = unique.find((m) => String(m.category || '').toLowerCase() === cat && !m.poster.includes('WhatsApp_'));
            if (pick) {
                byCat.push(pick);
                usedIds.add(pick.id);
            }
        }
        for (const m of unique) {
            if (byCat.length >= 7) break;
            if (!usedIds.has(m.id) && !String(m.poster || '').includes('WhatsApp_')) {
                byCat.push(m);
                usedIds.add(m.id);
            }
        }
        return byCat.length > 0 ? byCat : unique.slice(0, 7);
    }

    function renderHeroStage(movies) {
        const stage = document.getElementById('heroStage');
        const dotsWrap = document.getElementById('heroStageDots');
        const prevBtn = document.getElementById('heroPrevBtn');
        const nextBtn = document.getElementById('heroNextBtn');
        if (!stage || !dotsWrap) return;

        curatedMovies = selectHeroMovies(movies);
        stage.replaceChildren();
        dotsWrap.replaceChildren();

        if (curatedMovies.length === 0) return;

        activeSlide = Math.min(Math.floor(curatedMovies.length / 2), curatedMovies.length - 1);

        const cards = curatedMovies.map((movie, idx) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'mt-stage-card';
            card.setAttribute('aria-label', `${formatTitle(movie.title)} — ${CATEGORY_LABELS[movie.category] || movie.category}`);
            attachPosterWithFallback(card, movie, '', false);

            const overlay = document.createElement('div');
            overlay.className = 'mt-stage-overlay';
            const chip = document.createElement('span');
            chip.className = 'mt-stage-chip';
            chip.textContent = CATEGORY_LABELS[String(movie.category || '').toLowerCase()] || 'Featured';
            const name = document.createElement('span');
            name.className = 'mt-stage-name';
            name.textContent = formatTitle(movie.title);
            overlay.append(chip, name);
            card.append(overlay, createBorderSpark());

            const ratingInfo = movieRatings.get(movie.id) || movieRatings.get(String(movie.id));
            if (ratingInfo && ratingInfo.count > 0) {
                const ratingPill = document.createElement('span');
                ratingPill.className = 'mt-stage-rating-pill';
                ratingPill.setAttribute('aria-label', `Average rating ${ratingInfo.avg.toFixed(1)} out of 5`);
                ratingPill.appendChild(createIcon('star', 'mt-icon mt-icon-sm', 'currentColor'));
                const rText = document.createElement('span');
                rText.textContent = ratingInfo.avg.toFixed(1);
                ratingPill.appendChild(rText);
                card.appendChild(ratingPill);
            }

            card.addEventListener('click', () => {
                if (idx === activeSlide) {
                    window.location.href = `pages/movie.html?id=${encodeURIComponent(movie.id)}`;
                } else {
                    goToSlide(idx);
                }
            });

            stage.appendChild(card);
            return card;
        });

        const dots = curatedMovies.map((movie, idx) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'mt-stage-dot';
            dot.setAttribute('aria-label', `Feature ${formatTitle(movie.title)}`);
            dot.addEventListener('click', () => goToSlide(idx));
            dotsWrap.appendChild(dot);
            return dot;
        });

        function applyPositions() {
            const total = cards.length;
            const half = Math.floor(total / 2);
            cards.forEach((card, idx) => {
                let diff = idx - activeSlide;
                if (diff > half) diff -= total;
                if (diff < -half) diff += total;

                if (Math.abs(diff) <= 2) {
                    card.setAttribute('data-offset', String(diff));
                    card.setAttribute('aria-hidden', diff === 0 ? 'false' : 'true');
                } else {
                    card.setAttribute('data-offset', 'hidden');
                    card.setAttribute('aria-hidden', 'true');
                }
            });

            dots.forEach((dot, idx) => {
                dot.classList.toggle('active', idx === activeSlide);
            });

            const featured = curatedMovies[activeSlide];
            updateHeroMeta(featured);
        }

        function updateHeroMeta(movie) {
            if (!movie) return;
            const backdrop = document.getElementById('heroBackdrop');
            const posterUrl = getPosterUrl(movie.poster);
            if (backdrop && posterUrl) {
                backdrop.style.backgroundImage = `url("${posterUrl}")`;
            }

            const caption = document.getElementById('heroCaption');
            if (caption) {
                caption.replaceChildren();
                caption.style.display = 'none';
            }
            return;

            const titleLink = document.createElement('a');
            titleLink.className = 'mt-stage-caption-title';
            titleLink.href = `pages/movie.html?id=${encodeURIComponent(movie.id)}`;
            titleLink.textContent = formatTitle(movie.title);
            caption.appendChild(titleLink);

            const catLabel = CATEGORY_LABELS[String(movie.category || '').toLowerCase()];
            if (catLabel) {
                const sep = document.createElement('span');
                sep.className = 'mt-stage-caption-sep';
                const cat = document.createElement('span');
                cat.textContent = catLabel;
                caption.append(sep, cat);
            }

            const year = extractReleaseYear(movie);
            if (year) {
                const sep = document.createElement('span');
                sep.className = 'mt-stage-caption-sep';
                const y = document.createElement('span');
                y.textContent = year;
                caption.append(sep, y);
            }

            const ratingInfo = movieRatings.get(movie.id);
            if (ratingInfo && ratingInfo.count > 0) {
                const sep = document.createElement('span');
                sep.className = 'mt-stage-caption-sep';
                const rWrap = document.createElement('span');
                rWrap.className = 'mt-stage-caption-rating';
                rWrap.appendChild(createIcon('star', 'mt-icon mt-icon-sm', 'currentColor'));
                const rVal = document.createElement('span');
                rVal.textContent = `${ratingInfo.avg.toFixed(1)} (${ratingInfo.count})`;
                rWrap.appendChild(rVal);
                caption.append(sep, rWrap);
            }
        }

        function goToSlide(nextIdx) {
            const total = curatedMovies.length;
            activeSlide = ((nextIdx % total) + total) % total;
            applyPositions();
            restartAutoplay();
        }

        function restartAutoplay() {
            clearInterval(carouselTimer);
            if (prefersReducedMotion || curatedMovies.length < 2) return;
            carouselTimer = setInterval(() => {
                activeSlide = (activeSlide + 1) % curatedMovies.length;
                applyPositions();
            }, 5200);
        }

        if (prevBtn) prevBtn.onclick = () => goToSlide(activeSlide - 1);
        if (nextBtn) nextBtn.onclick = () => goToSlide(activeSlide + 1);

        // Pause autoplay on hover/focus
        const wrap = stage.parentElement;
        if (wrap) {
            wrap.addEventListener('mouseenter', () => clearInterval(carouselTimer));
            wrap.addEventListener('mouseleave', restartAutoplay);
            wrap.addEventListener('focusin', () => clearInterval(carouselTimer));
            wrap.addEventListener('focusout', restartAutoplay);
        }

        // Keyboard arrow navigation when focused inside stage
        stage.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') goToSlide(activeSlide - 1);
            if (e.key === 'ArrowRight') goToSlide(activeSlide + 1);
        });

        // Touch swipe support
        let touchStartX = 0;
        stage.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) touchStartX = e.touches[0].clientX;
        }, { passive: true });
        stage.addEventListener('touchend', (e) => {
            if (e.changedTouches.length !== 1) return;
            const dx = e.changedTouches[0].clientX - touchStartX;
            if (Math.abs(dx) > 40) {
                goToSlide(dx > 0 ? activeSlide - 1 : activeSlide + 1);
            }
        }, { passive: true });

        applyPositions();
        restartAutoplay();
    }

    // ─── Curated Catalogue 3×4 Algorithm (Language / Country / World) ─────
    const INDIAN_CATS = new Set(['tollywood', 'bollywood', 'kollywood', 'mollywood', 'sandalwood']);
    const LANG_MAP = [
        { keys: ['telugu', 'tollywood'], cat: 'tollywood', label: 'Telugu Cinema', isIndia: true },
        { keys: ['hindi', 'bollywood', 'urdu', 'hindustani'], cat: 'bollywood', label: 'Bollywood', isIndia: true },
        { keys: ['tamil', 'kollywood'], cat: 'kollywood', label: 'Kollywood', isIndia: true },
        { keys: ['malayalam', 'mollywood'], cat: 'mollywood', label: 'Mollywood', isIndia: true },
        { keys: ['kannada', 'sandalwood'], cat: 'sandalwood', label: 'Sandalwood', isIndia: true },
        { keys: ['english', 'hollywood'], cat: 'hollywood', label: 'Hollywood', isIndia: false },
    ];

    function resolveUserScope(uniqueMovies, user) {
        const tongue = String((user && user.motherTongue) || '').trim().toLowerCase();
        if (tongue) {
            for (const entry of LANG_MAP) {
                if (entry.keys.some((k) => tongue.includes(k))) {
                    return {
                        langCat: entry.cat,
                        langLabel: entry.label,
                        isIndia: entry.isIndia,
                        countryLabel: entry.isIndia ? 'Indian Cinema' : 'International',
                    };
                }
            }
        }
        // Smart default when guest or motherTongue unset: largest/most-reviewed industry
        const catCounts = new Map();
        for (const m of uniqueMovies) {
            const c = String(m.category || '').toLowerCase();
            if (!c) continue;
            const bonus = (movieRatings.get(m.id)?.count || 0) * 3;
            catCounts.set(c, (catCounts.get(c) || 0) + 1 + bonus);
        }
        const topCat = [...catCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'tollywood';
        const match = LANG_MAP.find((e) => e.cat === topCat) || LANG_MAP[0];
        return {
            langCat: match.cat,
            langLabel: match.label,
            isIndia: match.isIndia,
            countryLabel: match.isIndia ? 'Indian Cinema' : 'International',
        };
    }

    function pickFourForColumn(pool, fallbackPool, usedIds) {
        const getStats = (m) => movieRatings.get(m.id) || { avg: 0, count: 0 };
        const byRecency = (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);

        const byAvgRating = [...pool].sort((a, b) => {
            const sa = getStats(a);
            const sb = getStats(b);
            if (sb.avg !== sa.avg) return sb.avg - sa.avg;
            if (sb.count !== sa.count) return sb.count - sa.count;
            return byRecency(a, b);
        });

        const byReviewCount = [...pool].sort((a, b) => {
            const sa = getStats(a);
            const sb = getStats(b);
            if (sb.count !== sa.count) return sb.count - sa.count;
            if (sb.avg !== sa.avg) return sb.avg - sa.avg;
            return byRecency(a, b);
        });

        const picked = [];

        // 1) 2 movies with highest average rating
        for (const m of byAvgRating) {
            if (picked.length >= 2) break;
            if (usedIds.has(m.id)) continue;
            picked.push({ movie: m, slot: 'top-rated' });
            usedIds.add(m.id);
        }

        // 2) 2 movies with most reviews
        for (const m of byReviewCount) {
            if (picked.length >= 4) break;
            if (usedIds.has(m.id)) continue;
            picked.push({ movie: m, slot: 'most-reviewed' });
            usedIds.add(m.id);
        }

        // 3) Backfill from remaining pool, then fallbackPool so every column hits 4 real movies
        for (const src of [byAvgRating, fallbackPool]) {
            for (const m of src) {
                if (picked.length >= 4) break;
                if (usedIds.has(m.id)) continue;
                picked.push({ movie: m, slot: picked.length >= 2 ? 'most-reviewed' : 'top-rated' });
                usedIds.add(m.id);
            }
            if (picked.length >= 4) break;
        }

        return picked;
    }

    function buildCuratedMovieCard(entry) {
        const { movie: m, slot } = entry;
        const card = document.createElement('a');
        card.className = 'mt-movie-card';
        card.href = `pages/movie.html?id=${encodeURIComponent(m.id)}`;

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

        // For most-reviewed movies, show review count at the right-most bottom
        if (slot === 'most-reviewed') {
            const rc = ratingInfo ? ratingInfo.count : 0;
            const revBadge = document.createElement('span');
            revBadge.className = 'mt-movie-review-count';
            revBadge.textContent = `${rc} ${rc === 1 ? 'review' : 'reviews'}`;
            meta.appendChild(revBadge);
        } else {
            const yearStr = extractReleaseYear(m);
            if (yearStr) {
                const yr = document.createElement('span');
                yr.className = 'mt-movie-year';
                yr.textContent = yearStr;
                meta.appendChild(yr);
            }
        }

        body.append(title, meta);
        card.append(posterWrap, body, createBorderSpark());
        return card;
    }

    function renderTrending(movies) {
        const grid = document.getElementById('trendingGrid');
        if (!grid) return;
        grid.replaceChildren();

        const allUnique = deduplicateMovies(movies);
        if (allUnique.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'mt-section-desc';
            empty.textContent = 'Films are being updated. Check back shortly.';
            grid.appendChild(empty);
            return;
        }

        const scope = resolveUserScope(allUnique, currentUser);
        const langPool = allUnique.filter((m) => String(m.category || '').toLowerCase() === scope.langCat);
        const countryPool = allUnique.filter((m) => {
            const c = String(m.category || '').toLowerCase();
            return scope.isIndia ? INDIAN_CATS.has(c) : !INDIAN_CATS.has(c);
        });
        const worldPool = allUnique;

        const usedIds = new Set();
        const columns = [
            {
                kicker: 'Your Language',
                title: scope.langLabel,
                items: pickFourForColumn(langPool, allUnique, usedIds),
            },
            {
                kicker: 'Your Country',
                title: scope.countryLabel,
                items: pickFourForColumn(countryPool, allUnique, usedIds),
            },
            {
                kicker: 'All Over the World',
                title: 'Global Cinema',
                items: pickFourForColumn(worldPool, allUnique, usedIds),
            },
        ];

        grid.className = 'mt-curated-3col';
        const frag = document.createDocumentFragment();

        for (const col of columns) {
            if (col.items.length === 0) continue;
            const colEl = document.createElement('div');
            colEl.className = 'mt-curated-col';

            const head = document.createElement('div');
            head.className = 'mt-curated-col-head';
            const k = document.createElement('span');
            k.className = 'mt-curated-kicker';
            k.textContent = col.kicker;
            const h = document.createElement('h3');
            h.className = 'mt-curated-col-title';
            h.textContent = col.title;
            const sub = document.createElement('span');
            sub.className = 'mt-curated-col-sub';
            sub.textContent = '2 Top Rated · 2 Most Reviewed';
            head.append(k, h, sub);

            const subGrid = document.createElement('div');
            subGrid.className = 'mt-curated-col-grid';
            for (const entry of col.items) {
                subGrid.appendChild(buildCuratedMovieCard(entry));
            }

            colEl.append(head, subGrid);
            frag.appendChild(colEl);
        }

        grid.appendChild(frag);
    }

    // ─── Animated Emerald Border Spark (SVG perimeter overlay, pure CSS motion) ──
    function createBorderSpark() {
        const SVG_NS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.classList.add('mt-border-spark');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');

        const layers = ['mt-spark-halo', 'mt-spark-trail', 'mt-spark-core'];
        for (const cls of layers) {
            const rect = document.createElementNS(SVG_NS, 'rect');
            rect.setAttribute('class', cls);
            rect.setAttribute('x', '0');
            rect.setAttribute('y', '0');
            rect.setAttribute('width', '100%');
            rect.setAttribute('height', '100%');
            rect.setAttribute('rx', '13.5');
            rect.setAttribute('ry', '13.5');
            rect.setAttribute('pathLength', '100');
            svg.appendChild(rect);
        }

        return svg;
    }

    // ─── Reviews Section: Most Likes & Replies of User's Language ONLY ───
    function computeEngagementScore(review) {
        const likes = Math.max(0, Number(review.likes) || 0);
        const replies = Math.max(0, Number(review.replyCount) || 0);
        const rating = Math.max(0, Number(review.rating) || 0);
        const ageDays = review.createdAt
            ? Math.max(0, (Date.now() - new Date(review.createdAt).getTime()) / 86400000)
            : 365;
        const recencyTieBreak = Math.max(0, 2 * Math.exp(-ageDays / 30));
        return likes * 10 + replies * 12 + rating + recencyTieBreak;
    }

    async function renderReviews(reviews) {
        const container = document.getElementById('reviewsContainer');
        if (!container) return;
        container.replaceChildren();

        const allUnique = deduplicateMovies(allMovies);
        const movieById = new Map(allMovies.map((m) => [String(m.id), m]));
        const scope = resolveUserScope(allUnique, currentUser);
        const headingEl = document.getElementById('reviewsHeading');
        const descEl = headingEl ? headingEl.nextElementSibling : null;

        // Strictly filter to reviews of movies matching the user's language ONLY
        const languageReviews = (Array.isArray(reviews) ? reviews : [])
            .filter((r) => {
                const mv = movieById.get(String(r.movieId || ''));
                return mv && String(mv.category || '').toLowerCase() === scope.langCat;
            })
            .sort((a, b) =>
                computeEngagementScore(b) - computeEngagementScore(a) ||
                (Number(b.likes) || 0) - (Number(a.likes) || 0) ||
                (Number(b.replyCount) || 0) - (Number(a.replyCount) || 0)
            );

        if (headingEl) headingEl.textContent = `Top ${scope.langLabel} Reviews`;
        if (descEl) descEl.textContent = `Most liked and most replied reviews in ${scope.langLabel} only.`;

        if (languageReviews.length === 0) {
            // Honest editorial empty state — never fabricate fake reviews/users
            const panel = document.createElement('div');
            panel.className = 'mt-reviews-empty';

            const left = document.createElement('div');
            const kicker = document.createElement('div');
            kicker.className = 'mt-empty-kicker';
            kicker.textContent = scope.langLabel;
            const title = document.createElement('h3');
            title.className = 'mt-empty-title';
            title.textContent = `No ${scope.langLabel} reviews yet.`;
            const copy = document.createElement('p');
            copy.className = 'mt-empty-copy';
            copy.textContent = `Be the first moviegoer to review a ${scope.langLabel} film. Reviews with the most likes and replies will rise right here.`;
            const cta = document.createElement('a');
            cta.className = 'mt-btn mt-btn-primary';
            cta.href = 'pages/get-started.html';
            cta.textContent = 'Find a Film to Review';
            cta.appendChild(createIcon('arrowRight', 'mt-icon mt-icon-sm'));
            left.append(kicker, title, copy, cta);

            const right = document.createElement('div');
            right.className = 'mt-empty-pillars';

            const pillars = [
                { icon: 'ticket', title: 'Language-Only Feed', text: `Shows strictly ${scope.langLabel} reviews matched to your profile language.` },
                { icon: 'users', title: 'Ranked by Likes & Replies', text: 'The most liked and discussed perspectives appear first automatically.' },
                { icon: 'sparkles', title: 'Real Community Signals', text: 'Likes, replies, and ratings update live from real viewers—never seeded or faked.' },
            ];
            for (const p of pillars) {
                const row = document.createElement('div');
                row.className = 'mt-pillar';
                const iconBox = document.createElement('div');
                iconBox.className = 'mt-pillar-icon';
                iconBox.appendChild(createIcon(p.icon, 'mt-icon'));
                const meta = document.createElement('div');
                const pt = document.createElement('div');
                pt.className = 'mt-pillar-title';
                pt.textContent = p.title;
                const pd = document.createElement('div');
                pd.className = 'mt-pillar-text';
                pd.textContent = p.text;
                meta.append(pt, pd);
                row.append(iconBox, meta);
                right.appendChild(row);
            }

            panel.append(left, right);
            container.appendChild(panel);
            return;
        }

        const grid = document.createElement('div');
        grid.className = 'mt-reviews-grid';

        const shown = languageReviews.slice(0, 6);

        // Fetch public avatar info for unique reviewers (non-blocking fallback to initials)
        const avatarCache = new Map();
        const uniqueUids = [...new Set(shown.map((r) => r.uid).filter(Boolean))];
        await Promise.all(uniqueUids.map(async (uid) => {
            try {
                const res = await fetch(`/api/auth/user/${encodeURIComponent(uid)}`);
                if (res.ok) {
                    const data = await res.json();
                    avatarCache.set(uid, safeUrl(data.picture, ''));
                }
            } catch { /* ignore */ }
        }));

        for (const r of shown) {
            const card = document.createElement('article');
            card.className = 'mt-review-card';

            // Top: author + stars
            const top = document.createElement('div');
            top.className = 'mt-review-top';

            const author = document.createElement('div');
            author.className = 'mt-review-author';

            const avUrl = avatarCache.get(r.uid);
            const authorInitial = String(r.userName || 'M').trim().charAt(0).toUpperCase();
            if (avUrl) {
                const img = document.createElement('img');
                img.className = 'mt-review-avatar';
                img.src = avUrl;
                img.alt = '';
                img.loading = 'lazy';
                img.addEventListener('error', () => {
                    const fb = document.createElement('div');
                    fb.className = 'mt-review-avatar';
                    fb.textContent = authorInitial;
                    img.replaceWith(fb);
                }, { once: true });
                author.appendChild(img);
            } else {
                const fb = document.createElement('div');
                fb.className = 'mt-review-avatar';
                fb.textContent = authorInitial;
                author.appendChild(fb);
            }

            const aMeta = document.createElement('div');
            aMeta.className = 'mt-review-author-meta';
            const uname = document.createElement('div');
            uname.className = 'mt-review-username';
            uname.textContent = r.userName || 'Viewer';
            aMeta.appendChild(uname);

            if (r.userBadge && BADGE_LABELS[r.userBadge]) {
                const b = document.createElement('div');
                b.className = 'mt-review-badge';
                b.textContent = BADGE_LABELS[r.userBadge];
                aMeta.appendChild(b);
            }
            author.appendChild(aMeta);

            const stars = document.createElement('div');
            stars.className = 'mt-review-stars';
            const ratingVal = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
            stars.setAttribute('aria-label', `${ratingVal} out of 5 stars`);
            for (let s = 1; s <= 5; s++) {
                stars.appendChild(createIcon('star', 'mt-icon mt-icon-sm', s <= ratingVal ? 'currentColor' : 'none'));
            }

            top.append(author, stars);

            // Movie row: small poster thumbnail icon + title
            const movieRow = document.createElement('div');
            movieRow.className = 'mt-review-movie-row';
            const movieObj = movieById.get(String(r.movieId || ''));
            const posterHref = `pages/movie.html?id=${encodeURIComponent(r.movieId || '')}`;

            const posterLink = document.createElement('a');
            posterLink.className = 'mt-review-poster-link';
            posterLink.href = posterHref;
            posterLink.setAttribute('aria-label', formatTitle(r.movieTitle || r.movieId));
            const pUrl = movieObj ? getPosterUrl(movieObj.poster) : '';
            if (pUrl) {
                const pImg = document.createElement('img');
                pImg.className = 'mt-review-poster-thumb';
                pImg.src = pUrl;
                pImg.alt = '';
                pImg.loading = 'lazy';
                pImg.addEventListener('error', () => {
                    pImg.remove();
                    posterLink.appendChild(createIcon('film', 'mt-icon mt-icon-sm'));
                }, { once: true });
                posterLink.appendChild(pImg);
            } else {
                posterLink.appendChild(createIcon('film', 'mt-icon mt-icon-sm'));
            }

            const movieInfo = document.createElement('div');
            movieInfo.className = 'mt-review-movie-info';
            const movieLink = document.createElement('a');
            movieLink.className = 'mt-review-movie';
            movieLink.href = posterHref;
            movieLink.textContent = formatTitle(r.movieTitle || (movieObj && movieObj.title) || r.movieId);
            movieInfo.appendChild(movieLink);

            if (movieObj && movieObj.category) {
                const catTag = document.createElement('span');
                catTag.style.fontSize = '0.72rem';
                catTag.style.color = 'var(--text-secondary)';
                catTag.textContent = CATEGORY_LABELS[String(movieObj.category).toLowerCase()] || movieObj.category;
                movieInfo.appendChild(catTag);
            }
            movieRow.append(posterLink, movieInfo);

            // Excerpt
            const excerpt = document.createElement('p');
            excerpt.className = 'mt-review-excerpt';
            excerpt.textContent = r.text || '';

            // Footer: real like count + link to full discussion
            const foot = document.createElement('div');
            foot.className = 'mt-review-foot';

            const stats = document.createElement('div');
            stats.className = 'mt-review-stats';

            const likesWrap = document.createElement('span');
            likesWrap.className = 'mt-review-stat';
            likesWrap.appendChild(createIcon('thumbsUp', 'mt-icon mt-icon-sm'));
            const likeCount = document.createElement('span');
            likeCount.textContent = String(Number(r.likes) || 0);
            likesWrap.appendChild(likeCount);
            stats.appendChild(likesWrap);

            const repliesWrap = document.createElement('span');
            repliesWrap.className = 'mt-review-stat';
            repliesWrap.appendChild(createIcon('message', 'mt-icon mt-icon-sm'));
            const replyCount = document.createElement('span');
            replyCount.textContent = String(Number(r.replyCount) || 0);
            repliesWrap.appendChild(replyCount);
            stats.appendChild(repliesWrap);

            if (r.createdAt) {
                const dateEl = document.createElement('span');
                dateEl.textContent = formatRelativeTime(r.createdAt);
                stats.appendChild(dateEl);
            }

            const readLink = document.createElement('a');
            readLink.href = `pages/review.html?movieId=${encodeURIComponent(r.movieId || '')}`;
            readLink.style.color = 'var(--accent)';
            readLink.style.fontWeight = '500';
            readLink.textContent = 'View Discussion';

            foot.append(stats, readLink);
            card.append(top, movieRow, excerpt, foot);
            grid.appendChild(card);
        }

        container.appendChild(grid);
    }

    // ─── Discover More Categories Bento ───────────────────────────────────
    function renderCategories(movies) {
        const grid = document.getElementById('categoriesGrid');
        if (!grid) return;
        grid.replaceChildren();

        const counts = new Map();
        for (const m of movies) {
            const c = String(m.category || '').toLowerCase();
            counts.set(c, (counts.get(c) || 0) + 1);
        }

        for (const cat of CATEGORIES) {
            const card = document.createElement('a');
            card.className = `mt-cat-card${cat.wide ? ' wide' : ''}`;
            card.href = cat.href;

            const info = document.createElement('div');
            const name = document.createElement('div');
            name.className = 'mt-cat-name';
            name.textContent = cat.name;

            const count = counts.get(cat.key) || 0;
            const sub = document.createElement('div');
            sub.className = 'mt-cat-sub';
            sub.textContent = count > 0
                ? `${cat.sub} · ${count} ${count === 1 ? 'film' : 'films'}`
                : `${cat.sub} · Browse catalogue`;

            info.append(name, sub);

            const arrow = document.createElement('span');
            arrow.className = 'mt-cat-arrow';
            arrow.appendChild(createIcon('arrowRight', 'mt-icon mt-icon-sm'));

            card.append(info, arrow);
            grid.appendChild(card);
        }
    }

    // ─── Footer Info Modal (Privacy / Terms / Contact) ────────────────────
    function setupInfoModal() {
        const backdrop = document.getElementById('infoModalBackdrop');
        const titleEl = document.getElementById('infoModalTitle');
        const bodyEl = document.getElementById('infoModalBody');
        const closeBtn = document.getElementById('infoModalClose');
        if (!backdrop || !titleEl || !bodyEl) return;

        document.querySelectorAll('[data-info-modal]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const key = btn.getAttribute('data-info-modal');
                const copy = INFO_COPY[key];
                if (!copy) return;
                titleEl.textContent = copy.title;
                bodyEl.textContent = copy.body;
                backdrop.classList.add('open');
            });
        });

        const close = () => backdrop.classList.remove('open');
        if (closeBtn) closeBtn.addEventListener('click', close);
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) close();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                close();
                closeAllPopovers();
            }
        });
    }

    // ─── Replace Emoji on AI Chat Toggle with Lucide Icon ─────────────────
    function polishChatWidgetIcon() {
        const attempt = () => {
            const openIcon = document.querySelector('.ai-chat-icon-open');
            const closeIcon = document.querySelector('.ai-chat-icon-close');
            const sendBtn = document.getElementById('aiChatSend');
            const welcomeIcon = document.querySelector('.ai-chat-welcome-icon');
            if (openIcon) {
                openIcon.replaceChildren(createIcon('message', 'mt-icon'));
            }
            if (closeIcon) {
                closeIcon.replaceChildren(createIcon('close', 'mt-icon'));
            }
            if (sendBtn) {
                sendBtn.replaceChildren(createIcon('arrowRight', 'mt-icon mt-icon-sm'));
            }
            if (welcomeIcon) {
                welcomeIcon.replaceChildren(createIcon('film', 'mt-icon mt-icon-lg'));
                welcomeIcon.style.color = 'var(--accent)';
            }
            return Boolean(openIcon);
        };

        if (!attempt()) {
            const obs = new MutationObserver(() => {
                if (attempt()) obs.disconnect();
            });
            obs.observe(document.body, { childList: true });
            setTimeout(() => obs.disconnect(), 4000);
        }
    }

    // ─── Scroll Reveal Observer ───────────────────────────────────────────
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
        }, { threshold: 0.12 });
        targets.forEach((el) => obs.observe(el));
    }

    // ─── Bootstrap ────────────────────────────────────────────────────────
    async function init() {
        // Sticky header elevation on scroll
        const header = document.getElementById('siteHeader');
        if (header) {
            window.addEventListener('scroll', () => {
                header.classList.toggle('scrolled', window.scrollY > 12);
            }, { passive: true });
        }

        // Mobile drawer toggle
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

        // Close popovers / drawer on outside click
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
            const input = document.getElementById('homeSearchInput');
            if (input) setTimeout(() => input.focus(), 60);
        });
        bindPopover('notifToggleBtn', 'notifPopover', loadNotifications);
        bindPopover('profileToggleBtn', 'profilePopover');

        // Mark all notifications read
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

        // Sign out action
        const logoutBtn = document.getElementById('menuLogoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                try {
                    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
                } catch { /* ignore */ }
                sessionStorage.removeItem('mt_user');
                window.location.reload();
            });
        }

        // Admin Add Movie triggers
        const adminBtn = document.getElementById('navAdminAddBtn');
        const menuAdminBtn = document.getElementById('menuAdminAddBtn');
        if (adminBtn) adminBtn.addEventListener('click', () => { if (typeof openModal === 'function') openModal(); });
        if (menuAdminBtn) menuAdminBtn.addEventListener('click', () => {
            closeAllPopovers();
            if (typeof openModal === 'function') openModal();
        });

        setupSearch();
        setupInfoModal();
        setupRevealAnimations();
        setupChatGptShell();
        setupRaySplitChat();
        polishChatWidgetIcon();

        // Inject admin modal lazily when script is ready
        if (typeof injectAdminModal === 'function') injectAdminModal();

        // Fetch auth, movies, and reviews concurrently
        const [authData, moviesData, reviewsData] = await Promise.all([
            fetch('/api/auth/me?lite=true&_t=' + Date.now(), { cache: 'no-store', credentials: 'include' })
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null),
            fetch('/api/movies')
                .then((r) => (r.ok ? r.json() : []))
                .catch(() => []),
            fetch('/api/reviews?limit=30')
                .then((r) => (r.ok ? r.json() : []))
                .catch(() => []),
        ]);

        updateAuthUI(authData);

        allMovies = Array.isArray(moviesData) ? moviesData : [];
        reviewsList = Array.isArray(reviewsData) ? reviewsData : [];
        movieRatings = buildRatingsMap(reviewsList);

        renderHeroStage(allMovies);
        renderTrending(allMovies);
        renderSidebarMovies(allMovies);
        renderCategories(allMovies);
        await renderReviews(reviewsList);
    }

    // ─── ChatGPT Left Sidebar & Prompt Composer Integration ───────────────
    function renderSidebarMovies(movies) {
        const section = document.getElementById('sidebarMoviesSection');
        const listEl = document.getElementById('sidebarMovieList');
        if (!section || !listEl || !Array.isArray(movies) || movies.length === 0) return;

        listEl.replaceChildren();
        const frag = document.createDocumentFragment();
        movies.slice(0, 8).forEach((m) => {
            const link = document.createElement('a');
            link.className = 'gpt-history-item';
            link.href = `pages/movie.html?id=${encodeURIComponent(m.id)}`;
            link.textContent = formatTitle(m.title);
            link.title = formatTitle(m.title);
            frag.appendChild(link);
        });
        listEl.appendChild(frag);
        section.style.display = 'flex';
    }

    function sendPromptToAiChat(text) {
        const prompt = String(text || '').trim();
        if (!prompt) return;

        const panel = document.querySelector('.ai-chat-panel');
        const toggle = document.querySelector('.ai-chat-toggle');
        if (panel && !panel.classList.contains('active') && toggle) {
            toggle.click();
        }
        const aiInput = document.getElementById('aiChatInput');
        const aiSend = document.getElementById('aiChatSend');
        if (aiInput && aiSend) {
            aiInput.value = prompt;
            aiSend.click();
        }
    }

    function setupChatGptShell() {
        const body = document.body;
        if (!body.classList.contains('mt-chatgpt')) return;

        const collapseBtn = document.getElementById('sidebarCollapseBtn');
        const openBtn = document.getElementById('sidebarOpenBtn');
        const backdrop = document.getElementById('sidebarBackdrop');
        const resizer = document.getElementById('sidebarResizer');

        const isMobileQuery = window.matchMedia('(max-width: 960px)');
        const isMobile = () => isMobileQuery.matches;
        const MIN_WIDTH = 160;
        const MAX_WIDTH = 270;
        const DEFAULT_WIDTH = 270;

        function clearInlineWidth() {
            document.documentElement.style.removeProperty('--sidebar-width');
            body.style.removeProperty('--sidebar-width');
        }

        function applyDesktopWidth(px, persist = true) {
            if (isMobile()) {
                clearInlineWidth();
                return;
            }
            const clamped = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(px)));
            document.documentElement.style.setProperty('--sidebar-width', `${clamped}px`);
            body.style.setProperty('--sidebar-width', `${clamped}px`);
            if (persist) {
                try { localStorage.setItem('mt_sidebar_width', String(clamped)); } catch { /* ignore */ }
            }
        }

        function syncToggleAttrs(isMini) {
            if (!collapseBtn) return;
            collapseBtn.setAttribute('aria-expanded', String(!isMini));
            collapseBtn.setAttribute('aria-label', isMini ? 'Expand sidebar' : 'Minimize sidebar');
            collapseBtn.title = isMini ? 'Expand sidebar' : 'Minimize sidebar';
        }

        function setMiniMode(on) {
            body.classList.remove('sidebar-collapsed');
            const mini = Boolean(on);
            body.classList.toggle('sidebar-mini', mini);
            try { localStorage.setItem('mt_sidebar_mini', mini ? '1' : '0'); } catch { /* ignore */ }
            syncToggleAttrs(mini);

            if (isMobile()) {
                clearInlineWidth();
                return;
            }

            if (mini) {
                // Remove inline override so CSS @media (min-width: 961px) 84px rule controls cleanly
                clearInlineWidth();
            } else {
                // Toggle always sticks cleanly to 210px expanded width
                clearInlineWidth();
                try { localStorage.removeItem('mt_sidebar_width'); } catch { /* ignore */ }
            }
        }

        function restoreDesktopLayout() {
            if (isMobile()) {
                clearInlineWidth();
                body.classList.remove('sidebar-collapsed');
                return;
            }
            try {
                if (localStorage.getItem('mt_sidebar_mini') === '1') {
                    setMiniMode(true);
                } else {
                    body.classList.remove('sidebar-mini', 'sidebar-collapsed');
                    syncToggleAttrs(false);
                    clearInlineWidth();
                    localStorage.removeItem('mt_sidebar_width');
                }
            } catch { /* ignore */ }
        }

        // Restore persisted sidebar width / mini icon-rail state on load & viewport switch
        restoreDesktopLayout();
        if (typeof isMobileQuery.addEventListener === 'function') {
            isMobileQuery.addEventListener('change', () => {
                closeMobileSidebar();
                restoreDesktopLayout();
            });
        }

        function closeMobileSidebar() {
            body.classList.remove('sidebar-mobile-open');
            if (backdrop) backdrop.classList.remove('open');
        }

        if (collapseBtn) {
            collapseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                closeAllPopovers();
                if (isMobile()) {
                    closeMobileSidebar();
                } else {
                    setMiniMode(!body.classList.contains('sidebar-mini'));
                }
            });
        }

        if (openBtn) {
            openBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (isMobile()) {
                    const willOpen = !body.classList.contains('sidebar-mobile-open');
                    body.classList.toggle('sidebar-mobile-open', willOpen);
                    if (backdrop) backdrop.classList.toggle('open', willOpen);
                } else {
                    setMiniMode(false);
                }
            });
        }

        // Drag-to-resize adjuster
        if (resizer) {
            let dragging = false;

            resizer.addEventListener('pointerdown', (e) => {
                if (isMobile() || body.classList.contains('ray-open')) return;
                dragging = true;
                body.classList.add('sidebar-resizing');
                resizer.setPointerCapture(e.pointerId);
                e.preventDefault();
            });

            resizer.addEventListener('pointermove', (e) => {
                if (!dragging) return;
                if (e.clientX < 130) {
                    body.classList.add('sidebar-mini');
                    clearInlineWidth();
                    syncToggleAttrs(true);
                } else {
                    body.classList.remove('sidebar-mini');
                    syncToggleAttrs(false);
                    applyDesktopWidth(e.clientX, true);
                }
            });

            const endDrag = () => {
                if (!dragging) return;
                dragging = false;
                body.classList.remove('sidebar-resizing');
                try {
                    localStorage.setItem('mt_sidebar_mini', body.classList.contains('sidebar-mini') ? '1' : '0');
                } catch { /* ignore */ }
            };
            resizer.addEventListener('pointerup', endDrag);
            resizer.addEventListener('pointercancel', endDrag);
            resizer.addEventListener('dblclick', () => {
                if (isMobile()) return;
                setMiniMode(false);
                applyDesktopWidth(DEFAULT_WIDTH, true);
            });
        }

        if (backdrop) {
            backdrop.addEventListener('click', closeMobileSidebar);
        }

        document.querySelectorAll('.gpt-sidebar a').forEach((a) => {
            a.addEventListener('click', () => {
                if (isMobile()) closeMobileSidebar();
            });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && body.classList.contains('sidebar-mobile-open')) {
                closeMobileSidebar();
            }
        });
    }

    // ─── RAY Split-Screen Chat (Movie Grid Shifts Left, Big Chat Opens Right) ──
    function setupRaySplitChat() {
        const trigger = document.getElementById('askRayBtn');
        const panel = document.getElementById('rayPanel');
        const closeBtn = document.getElementById('rayCloseBtn');
        const newChatBtn = document.getElementById('rayNewChatBtn');
        const form = document.getElementById('rayForm');
        const input = document.getElementById('rayInput');
        const sendBtn = document.getElementById('raySendBtn');
        const messagesEl = document.getElementById('rayMessages');
        if (!trigger || !panel || !form || !input || !messagesEl) return;

        let rayHistory = [];
        let isSending = false;
        let sidebarWasCollapsed = false;

        function autoResize() {
            input.style.height = 'auto';
            input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
        }

        function openRay() {
            if (document.body.classList.contains('ray-open')) {
                input.focus();
                return;
            }
            sidebarWasCollapsed = document.body.classList.contains('sidebar-collapsed');
            document.body.classList.remove('sidebar-mobile-open');
            document.getElementById('sidebarBackdrop')?.classList.remove('open');
            document.body.classList.add('ray-open');
            trigger.setAttribute('aria-expanded', 'true');
            panel.setAttribute('aria-hidden', 'false');
            setTimeout(() => input.focus(), 180);
        }

        function closeRay() {
            if (!document.body.classList.contains('ray-open')) return;
            document.body.classList.remove('ray-open');
            if (sidebarWasCollapsed) {
                document.body.classList.add('sidebar-collapsed');
            } else {
                document.body.classList.remove('sidebar-collapsed');
            }
            trigger.setAttribute('aria-expanded', 'false');
            panel.setAttribute('aria-hidden', 'true');
            trigger.focus();
        }

        function resetRayChat() {
            rayHistory = [];
            messagesEl.replaceChildren();

            const welcome = document.createElement('div');
            welcome.className = 'ray-welcome';
            welcome.id = 'rayWelcome';

            const mark = document.createElement('div');
            mark.className = 'ray-welcome-mark';
            mark.setAttribute('aria-hidden', 'true');
            mark.textContent = 'R';

            const h = document.createElement('h2');
            h.className = 'ray-welcome-title';
            h.textContent = "Hey, I'm RAY.";

            const sub = document.createElement('p');
            sub.className = 'ray-welcome-sub';
            sub.textContent = 'Ask for movie recommendations, hidden gems, genres, or what to watch tonight.';

            const starters = document.createElement('div');
            starters.className = 'ray-starter-list';
            const prompts = [
                { label: 'Best suspense thrillers', text: 'Recommend the best suspense thrillers to watch tonight' },
                { label: 'Top Telugu picks', text: 'Suggest top-rated Telugu movies worth watching' },
                { label: 'Feel-good movie night', text: 'I want a feel-good movie to watch with friends tonight' },
            ];
            for (const p of prompts) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'ray-starter';
                b.textContent = p.label;
                b.addEventListener('click', () => sendMessage(p.text));
                starters.appendChild(b);
            }

            welcome.append(mark, h, sub, starters);
            messagesEl.appendChild(welcome);
            input.value = '';
            autoResize();
            input.focus();
        }

        function appendRayMsg(role, text) {
            document.getElementById('rayWelcome')?.remove();
            const row = document.createElement('div');
            row.className = `ray-msg ${role}`;

            if (role === 'assistant') {
                const av = document.createElement('div');
                av.className = 'ray-msg-av';
                av.setAttribute('aria-hidden', 'true');
                av.textContent = 'R';
                row.appendChild(av);
            }

            const bubble = document.createElement('div');
            bubble.className = 'ray-msg-bubble';
            bubble.textContent = text;
            row.appendChild(bubble);

            messagesEl.appendChild(row);
            messagesEl.scrollTop = messagesEl.scrollHeight;
            return row;
        }

        function showTyping() {
            document.getElementById('rayWelcome')?.remove();
            const row = document.createElement('div');
            row.className = 'ray-msg assistant';
            const av = document.createElement('div');
            av.className = 'ray-msg-av';
            av.setAttribute('aria-hidden', 'true');
            av.textContent = 'R';
            const dots = document.createElement('div');
            dots.className = 'ray-typing';
            dots.append(document.createElement('span'), document.createElement('span'), document.createElement('span'));
            row.append(av, dots);
            messagesEl.appendChild(row);
            messagesEl.scrollTop = messagesEl.scrollHeight;
            return row;
        }

        async function sendMessage(rawText) {
            if (isSending) return;
            const text = String(rawText || '').trim();
            if (!text) return;

            openRay();
            rayHistory.push({ role: 'user', content: text });
            appendRayMsg('user', text);
            input.value = '';
            autoResize();

            const typingEl = showTyping();
            isSending = true;
            if (sendBtn) sendBtn.disabled = true;

            try {
                const res = await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ messages: rayHistory }),
                });
                const data = await res.json();
                typingEl.remove();

                if (!res.ok || data.error) {
                    appendRayMsg('error', data.error || 'Something went wrong. Please try again.');
                } else {
                    rayHistory.push({ role: 'assistant', content: data.reply });
                    appendRayMsg('assistant', data.reply);
                }
            } catch {
                typingEl.remove();
                appendRayMsg('error', 'Network error. Please check your connection and try again.');
            } finally {
                isSending = false;
                if (sendBtn) sendBtn.disabled = false;
                input.focus();
            }
        }

        trigger.addEventListener('click', openRay);
        closeBtn?.addEventListener('click', closeRay);
        newChatBtn?.addEventListener('click', resetRayChat);

        input.addEventListener('input', autoResize);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input.value);
            }
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            sendMessage(input.value);
        });

        panel.querySelectorAll('[data-ray-prompt]').forEach((btn) => {
            btn.addEventListener('click', () => sendMessage(btn.getAttribute('data-ray-prompt')));
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && document.body.classList.contains('ray-open')) {
                closeRay();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
