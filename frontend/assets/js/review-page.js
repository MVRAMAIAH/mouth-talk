/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — Explore Reviews Page Controller
   Preserves 100% of existing features:
   - Booking verification (POST /api/verify-booking)
   - Verified review submission (POST /api/reviews)
   - Tribe / badge filtering (with smart fallback to All Tribes)
   - Review likes / dislikes (POST /api/reviews/:id/react) w/ optimistic rollback
   - Threaded comments + nested replies (GET/POST /api/reviews/:id/comments)
   - Comment likes / dislikes (POST /api/comments/:id/react)
   - Admin comment deletion (DELETE /api/comments/:id)
   Pure DOM construction — zero XSS sinks, zero emojis.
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

    const TRIBES = [
        { key: '',        label: 'All Tribes' },
        { key: 'rocky',   label: 'Rocky' },
        { key: 'ram',     label: 'Ram' },
        { key: 'shivaji', label: 'Shivaji' },
        { key: 'anil',    label: 'Anil' },
    ];

    const TRIBE_NAMES = {
        rocky: 'Rocky',
        ram: 'Ram',
        shivaji: 'Shivaji',
        anil: 'Anil',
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
        thumbsUp: '<path d="M7 10v12"></path><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"></path>',
        thumbsDown: '<path d="M17 14V2"></path><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"></path>',
        message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>',
        trash: '<path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>',
        film: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M7 3v18"></path><path d="M3 7.5h4"></path><path d="M3 12h18"></path><path d="M3 16.5h4"></path><path d="M17 3v18"></path><path d="M17 7.5h4"></path><path d="M17 16.5h4"></path>',
        menu: '<line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line>',
        close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
        reply: '<polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path>',
        plus: '<path d="M5 12h14"></path><path d="M12 5v14"></path>',
    };

    let currentUser = null;
    let isLoggedIn = false;
    let allMovies = [];
    let allReviews = []; // all reviews for this movie (used for consensus + counts)
    let pageMovieId = '';
    let pageMovie = null;
    let pageMovieTitle = '';
    let activeTribe = '';
    let activeSort = 'likes';
    let verifiedBookingId = null;
    let verifiedMovieId = null;
    let verifiedMovieTitle = null;
    let selectedRating = 0;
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

    function getPosterUrl(poster) {
        if (!poster || typeof poster !== 'string') return '';
        if (poster.startsWith('http://') || poster.startsWith('https://')) return safeUrl(poster, '');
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

    function formatRelativeTime(dateStr) {
        if (!dateStr) return '';
        const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
        if (diff < 60) return 'just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
        return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }

    function toast(msg, type = 'info') {
        if (typeof window.mtToast === 'function') window.mtToast(msg, type);
    }

    // ─── Auth UI Sync ─────────────────────────────────────────────────────
    function updateAuthUI(user) {
        const loginLink = document.getElementById('navLoginLink');
        const profileAnchor = document.getElementById('navProfileAnchor');
        const profileAvatar = document.getElementById('navProfileAvatar');
        const profileName = document.getElementById('navProfileName');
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
        const input = document.getElementById('revHeaderSearchInput');
        const resultsEl = document.getElementById('revHeaderSearchResults');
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
                    String(m.category || '').toLowerCase().includes(qLower)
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
                        const thumb = document.createElement('img');
                        thumb.src = getPosterUrl(m.poster);
                        thumb.alt = '';
                        thumb.className = 'mt-popover-thumb';
                        thumb.addEventListener('error', () => { thumb.style.display = 'none'; }, { once: true });
                        const meta = document.createElement('div');
                        meta.className = 'mt-popover-item-meta';
                        const t = document.createElement('div');
                        t.className = 'mt-popover-item-title';
                        t.textContent = formatTitle(m.title);
                        const s = document.createElement('div');
                        s.className = 'mt-popover-item-sub';
                        s.textContent = CATEGORY_META[String(m.category || '').toLowerCase()]?.pill || '';
                        meta.append(t, s);
                        item.append(thumb, meta);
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
                        const av = document.createElement('div');
                        av.className = 'mt-popover-avatar';
                        av.textContent = String(u.username || 'M').charAt(0).toUpperCase();
                        const meta = document.createElement('div');
                        meta.className = 'mt-popover-item-meta';
                        const n = document.createElement('div');
                        n.className = 'mt-popover-item-title';
                        n.textContent = u.username || 'Member';
                        const s = document.createElement('div');
                        s.className = 'mt-popover-item-sub';
                        s.textContent = TRIBE_NAMES[u.badge] || 'Community Member';
                        meta.append(n, s);
                        item.append(av, meta);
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
                const meta = document.createElement('div');
                meta.className = 'mt-popover-item-meta';
                const t = document.createElement('div');
                t.className = 'mt-popover-item-title';
                t.textContent = `${n.senderName || 'Someone'} ${n.text || ''}`;
                const s = document.createElement('div');
                s.className = 'mt-popover-item-sub';
                s.textContent = formatRelativeTime(n.createdAt);
                meta.append(t, s);
                row.append(av, meta);
                body.appendChild(row);
            }
        } catch {
            const empty = document.createElement('div');
            empty.className = 'mt-popover-empty';
            empty.textContent = 'Could not load notifications.';
            body.appendChild(empty);
        }
    }

    // ─── Movie Context Header ─────────────────────────────────────────────
    function hydrateMovieHeader() {
        const bg = document.getElementById('revHeroBg');
        const thumbWrap = document.getElementById('revPosterThumb');
        const titleEl = document.getElementById('movieHeading');
        const subEl = document.getElementById('movieSubheading');
        const catCrumb = document.getElementById('crumbCategory');
        const filmCrumb = document.getElementById('crumbFilm');
        const backBtn = document.getElementById('backToFilmBtn');

        const pretty = formatTitle(pageMovieTitle || pageMovieId);
        document.title = `${pretty} Reviews — MouthTalk`;

        if (titleEl) titleEl.textContent = pretty;
        if (subEl) subEl.textContent = 'Ticket-verified audience opinions and discussions.';
        if (filmCrumb) {
            filmCrumb.textContent = pretty;
            filmCrumb.href = `movie.html?id=${encodeURIComponent(pageMovieId)}`;
        }
        if (backBtn) backBtn.href = `movie.html?id=${encodeURIComponent(pageMovieId)}`;

        if (pageMovie) {
            const catMeta = CATEGORY_META[String(pageMovie.category || '').toLowerCase()];
            if (catCrumb && catMeta) {
                catCrumb.textContent = catMeta.label;
                catCrumb.href = catMeta.href;
            }
            const posterUrl = getPosterUrl(pageMovie.poster);
            if (bg && posterUrl) bg.style.backgroundImage = `url("${posterUrl}")`;
            if (thumbWrap && posterUrl) {
                thumbWrap.replaceChildren();
                const img = document.createElement('img');
                img.src = posterUrl;
                img.alt = pretty;
                img.addEventListener('error', () => { thumbWrap.style.display = 'none'; }, { once: true });
                thumbWrap.appendChild(img);
            }
        } else if (thumbWrap) {
            thumbWrap.style.display = 'none';
        }
    }

    // ─── Consensus Sidebar & Tribe Filter Pills ───────────────────────────
    function renderConsensus() {
        const el = document.getElementById('consensusBody');
        if (!el) return;
        el.replaceChildren();

        const counts = [0, 0, 0, 0, 0, 0];
        let sum = 0;
        let total = 0;
        for (const r of allReviews) {
            const n = Math.round(Number(r.rating));
            if (Number.isFinite(n) && n >= 1 && n <= 5) {
                counts[n] += 1;
                sum += n;
                total += 1;
            }
        }

        if (total === 0) {
            const p = document.createElement('p');
            p.className = 'mt-breakdown-empty';
            p.textContent = 'No verified ratings yet. Share your perspective using a valid booking code.';
            el.appendChild(p);
            return;
        }

        const avg = sum / total;
        const head = document.createElement('div');
        head.className = 'mt-breakdown-head';
        const big = document.createElement('div');
        big.className = 'mt-breakdown-big';
        const num = document.createElement('span');
        num.className = 'mt-breakdown-num';
        num.textContent = avg.toFixed(1);
        const of = document.createElement('span');
        of.className = 'mt-breakdown-outof';
        of.textContent = '/ 5.0';
        big.append(num, of);
        const cnt = document.createElement('span');
        cnt.style.fontSize = '0.78rem';
        cnt.style.color = 'var(--text-secondary)';
        cnt.textContent = `${total} ${total === 1 ? 'review' : 'reviews'}`;
        head.append(big, cnt);
        el.appendChild(head);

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
            fill.style.width = `${Math.round((counts[star] / total) * 100)}%`;
            track.appendChild(fill);
            const c = document.createElement('span');
            c.className = 'mt-bar-count';
            c.textContent = String(counts[star]);
            row.append(lbl, track, c);
            bars.appendChild(row);
        }
        el.appendChild(bars);
    }

    function renderTribeFilters() {
        const list = document.getElementById('tribeFilterList');
        if (!list) return;
        list.replaceChildren();

        const counts = new Map();
        for (const r of allReviews) {
            const k = String(r.userBadge || '').toLowerCase();
            if (k) counts.set(k, (counts.get(k) || 0) + 1);
        }

        for (const t of TRIBES) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `mt-tribe-btn${activeTribe === t.key ? ' active' : ''}`;
            btn.setAttribute('aria-pressed', String(activeTribe === t.key));

            const lbl = document.createElement('span');
            lbl.textContent = t.label;

            const meta = document.createElement('span');
            meta.className = 'mt-tribe-meta';
            if (currentUser && currentUser.badge && currentUser.badge === t.key) {
                const you = document.createElement('span');
                you.className = 'mt-tribe-you';
                you.textContent = 'You';
                meta.appendChild(you);
            }
            const cnt = document.createElement('span');
            cnt.className = 'mt-tribe-count';
            cnt.textContent = String(t.key === '' ? allReviews.length : (counts.get(t.key) || 0));
            meta.appendChild(cnt);

            btn.append(lbl, meta);
            btn.addEventListener('click', () => {
                activeTribe = t.key;
                renderTribeFilters();
                renderReviewsFeed();
            });
            list.appendChild(btn);
        }
    }

    // ─── Reviews Feed ─────────────────────────────────────────────────────
    function renderReviewsFeed() {
        const feed = document.getElementById('reviewsFeed');
        const statusEl = document.getElementById('feedStatusText');
        if (!feed) return;
        feed.replaceChildren();

        let filtered = activeTribe
            ? allReviews.filter((r) => String(r.userBadge || '').toLowerCase() === activeTribe)
            : [...allReviews];

        filtered.sort((a, b) => {
            if (activeSort === 'newest') return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
            if (activeSort === 'rating') return (Number(b.rating) || 0) - (Number(a.rating) || 0);
            return (Number(b.likes) || 0) - (Number(a.likes) || 0) || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });

        if (statusEl) {
            const scope = activeTribe ? `${TRIBE_NAMES[activeTribe] || activeTribe} tribe` : 'all tribes';
            statusEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'review' : 'reviews'} from ${scope}.`;
        }

        if (filtered.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'mt-rev-empty';
            const iconBox = document.createElement('div');
            iconBox.className = 'mt-rev-empty-icon';
            iconBox.appendChild(createIcon('message', 'mt-icon mt-icon-lg'));
            const h = document.createElement('h2');
            h.textContent = activeTribe ? `No reviews from ${TRIBE_NAMES[activeTribe] || activeTribe} yet` : 'No verified reviews yet';
            const p = document.createElement('p');
            p.textContent = activeTribe
                ? 'Switch to All Tribes to read other audience opinions, or post your own.'
                : 'Have a valid booking code? Be the first ticketed viewer to share your opinion.';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mt-btn mt-btn-primary';
            if (activeTribe) {
                btn.textContent = 'Show All Tribes';
                btn.addEventListener('click', () => {
                    activeTribe = '';
                    renderTribeFilters();
                    renderReviewsFeed();
                });
            } else {
                btn.textContent = 'Share My Opinion';
                btn.addEventListener('click', openVerifyModal);
            }
            empty.append(iconBox, h, p, btn);
            feed.appendChild(empty);
            return;
        }

        const frag = document.createDocumentFragment();
        for (const r of filtered) {
            frag.appendChild(buildReviewCard(r));
        }
        feed.appendChild(frag);
    }

    function buildReviewCard(r) {
        const card = document.createElement('article');
        card.className = 'mt-rev-card';
        card.dataset.id = String(r._id || '');

        // Head
        const head = document.createElement('div');
        head.className = 'mt-rev-card-head';

        const author = document.createElement('div');
        author.className = 'mt-rev-author';
        const av = document.createElement('div');
        av.className = 'mt-rev-avatar';
        av.textContent = String(r.userName || 'V').trim().charAt(0).toUpperCase();

        const meta = document.createElement('div');
        const nameLink = document.createElement('a');
        nameLink.className = 'mt-rev-author-name';
        nameLink.textContent = r.userName || 'Viewer';
        if (r.uid) nameLink.href = `user-details.html?id=${encodeURIComponent(r.uid)}`;
        else nameLink.href = '#';
        if (!r.uid) nameLink.addEventListener('click', (e) => e.preventDefault());

        const sub = document.createElement('div');
        sub.className = 'mt-rev-author-sub';
        if (r.userBadge && TRIBE_NAMES[r.userBadge]) {
            const pill = document.createElement('span');
            pill.className = 'mt-rev-tribe-pill';
            pill.textContent = TRIBE_NAMES[r.userBadge];
            sub.appendChild(pill);
        }
        if (r.createdAt) {
            const dt = document.createElement('span');
            dt.textContent = formatDate(r.createdAt);
            sub.appendChild(dt);
        }
        meta.append(nameLink, sub);
        author.append(av, meta);

        const stars = document.createElement('div');
        stars.className = 'mt-rev-stars';
        const ratingVal = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
        stars.setAttribute('aria-label', `${ratingVal} out of 5 stars`);
        for (let s = 1; s <= 5; s++) {
            stars.appendChild(createIcon('star', 'mt-icon mt-icon-sm', s <= ratingVal ? 'currentColor' : 'none'));
        }
        head.append(author, stars);

        // Text
        const text = document.createElement('p');
        text.className = 'mt-rev-text';
        text.textContent = r.text || '';

        // Actions
        const actions = document.createElement('div');
        actions.className = 'mt-rev-actions';

        const likeBtn = document.createElement('button');
        likeBtn.type = 'button';
        likeBtn.className = `mt-react-btn${r.userReaction === 'like' ? ' liked' : ''}`;
        const likeCnt = document.createElement('span');
        likeCnt.textContent = String(Number(r.likes) || 0);
        likeBtn.append(createIcon('thumbsUp', 'mt-icon mt-icon-sm'), likeCnt);

        const dislikeBtn = document.createElement('button');
        dislikeBtn.type = 'button';
        dislikeBtn.className = `mt-react-btn${r.userReaction === 'dislike' ? ' disliked' : ''}`;
        const dislikeCnt = document.createElement('span');
        dislikeCnt.textContent = String(Number(r.dislikes) || 0);
        dislikeBtn.append(createIcon('thumbsDown', 'mt-icon mt-icon-sm'), dislikeCnt);

        likeBtn.addEventListener('click', () => handleReviewReact(r, 'like', likeBtn, dislikeBtn, likeCnt, dislikeCnt));
        dislikeBtn.addEventListener('click', () => handleReviewReact(r, 'dislike', likeBtn, dislikeBtn, likeCnt, dislikeCnt));

        const commentsWrap = document.createElement('div');
        commentsWrap.className = 'mt-comments';
        const commentsList = document.createElement('div');
        commentsList.className = 'mt-comments-list';

        const commentBtn = document.createElement('button');
        commentBtn.type = 'button';
        commentBtn.className = 'mt-react-btn';
        commentBtn.append(createIcon('message', 'mt-icon mt-icon-sm'), document.createTextNode('Comments'));
        commentBtn.addEventListener('click', () => {
            const isOpen = commentsWrap.classList.toggle('active');
            commentBtn.classList.toggle('open', isOpen);
            if (isOpen) loadComments(r._id, commentsList);
        });

        actions.append(likeBtn, dislikeBtn, commentBtn);

        // New comment composer
        const form = document.createElement('div');
        form.className = 'mt-comment-form';
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'mt-comment-input';
        input.placeholder = 'Write a comment...';
        input.maxLength = 2000;
        const postBtn = document.createElement('button');
        postBtn.type = 'button';
        postBtn.className = 'mt-comment-submit';
        postBtn.textContent = 'Post';

        const submitNewComment = () => postComment(r._id, null, input, postBtn, commentsList);
        postBtn.addEventListener('click', submitNewComment);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitNewComment(); });

        form.append(input, postBtn);
        commentsWrap.append(commentsList, form);

        card.append(head, text, actions, commentsWrap);
        return card;
    }

    // ─── Review React (Optimistic + Rollback) ─────────────────────────────
    async function handleReviewReact(review, type, likeBtn, dislikeBtn, likeCnt, dislikeCnt) {
        if (!currentUser) {
            toast('Please sign in to react to reviews.', 'warning');
            return;
        }
        const prevLikes = Number(likeCnt.textContent) || 0;
        const prevDislikes = Number(dislikeCnt.textContent) || 0;
        const prevLiked = likeBtn.classList.contains('liked');
        const prevDisliked = dislikeBtn.classList.contains('disliked');

        let l = prevLikes;
        let d = prevDislikes;
        const isLike = type === 'like';
        if (isLike) {
            if (prevLiked) { l--; likeBtn.classList.remove('liked'); }
            else {
                l++; likeBtn.classList.add('liked');
                if (prevDisliked) { d--; dislikeBtn.classList.remove('disliked'); }
            }
        } else {
            if (prevDisliked) { d--; dislikeBtn.classList.remove('disliked'); }
            else {
                d++; dislikeBtn.classList.add('disliked');
                if (prevLiked) { l--; likeBtn.classList.remove('liked'); }
            }
        }
        likeCnt.textContent = String(Math.max(0, l));
        dislikeCnt.textContent = String(Math.max(0, d));

        try {
            const res = await fetch(`/api/reviews/${encodeURIComponent(review._id)}/react`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ type }),
            });
            if (!res.ok) throw new Error('Failed');
            const data = await res.json();
            review.likes = data.likes || 0;
            review.dislikes = data.dislikes || 0;
            review.userReaction = data.userReaction || null;
            likeCnt.textContent = String(review.likes);
            dislikeCnt.textContent = String(review.dislikes);
            likeBtn.classList.toggle('liked', review.userReaction === 'like');
            dislikeBtn.classList.toggle('disliked', review.userReaction === 'dislike');
        } catch {
            likeCnt.textContent = String(prevLikes);
            dislikeCnt.textContent = String(prevDislikes);
            likeBtn.classList.toggle('liked', prevLiked);
            dislikeBtn.classList.toggle('disliked', prevDisliked);
            toast('Could not save reaction. Please try again.', 'error');
        }
    }

    // ─── Comments & Replies ───────────────────────────────────────────────
    async function loadComments(reviewId, listEl) {
        listEl.replaceChildren();
        const loading = document.createElement('p');
        loading.className = 'mt-comments-empty';
        loading.textContent = 'Loading comments...';
        listEl.appendChild(loading);

        try {
            const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/comments`, { credentials: 'include' });
            if (!res.ok) throw new Error('Failed');
            const comments = await res.json();
            listEl.replaceChildren();

            if (!Array.isArray(comments) || comments.length === 0) {
                const empty = document.createElement('p');
                empty.className = 'mt-comments-empty';
                empty.textContent = 'No comments yet. Start the discussion.';
                listEl.appendChild(empty);
                return;
            }

            const roots = comments.filter((c) => !c.parentId);
            const replies = comments.filter((c) => c.parentId);

            for (const c of roots) {
                const wrapper = document.createElement('div');
                const replyForm = document.createElement('div');
                replyForm.className = 'mt-reply-form';

                wrapper.appendChild(buildCommentNode(c, reviewId, listEl, () => {
                    replyForm.classList.toggle('active');
                    if (replyForm.classList.contains('active')) {
                        const ri = replyForm.querySelector('input');
                        if (ri) ri.focus();
                    }
                }));

                const childReplies = replies.filter((rp) => rp.parentId === c._id);
                if (childReplies.length > 0) {
                    const repWrap = document.createElement('div');
                    repWrap.className = 'mt-comment-replies';
                    for (const rp of childReplies) {
                        repWrap.appendChild(buildCommentNode(rp, reviewId, listEl, null));
                    }
                    wrapper.appendChild(repWrap);
                }

                const rInput = document.createElement('input');
                rInput.type = 'text';
                rInput.className = 'mt-comment-input';
                rInput.placeholder = 'Write a reply...';
                rInput.maxLength = 2000;
                const rPost = document.createElement('button');
                rPost.type = 'button';
                rPost.className = 'mt-comment-submit';
                rPost.textContent = 'Reply';
                const submitReply = () => postComment(reviewId, c._id, rInput, rPost, listEl);
                rPost.addEventListener('click', submitReply);
                rInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitReply(); });
                replyForm.append(rInput, rPost);
                wrapper.appendChild(replyForm);

                listEl.appendChild(wrapper);
            }
        } catch {
            listEl.replaceChildren();
            const err = document.createElement('p');
            err.className = 'mt-comments-empty';
            err.style.color = 'var(--error)';
            err.textContent = 'Could not load comments.';
            listEl.appendChild(err);
        }
    }

    function buildCommentNode(c, reviewId, listEl, onReplyClick) {
        const node = document.createElement('div');
        node.className = 'mt-comment-item';

        const head = document.createElement('div');
        head.className = 'mt-comment-head';

        const author = document.createElement('div');
        author.className = 'mt-comment-author';
        const pic = safeUrl(c.userAvatar, '');
        if (pic) {
            const img = document.createElement('img');
            img.src = pic;
            img.alt = '';
            img.className = 'mt-comment-avatar';
            img.addEventListener('error', () => {
                const fb = document.createElement('div');
                fb.className = 'mt-comment-avatar';
                fb.textContent = String(c.userName || 'A').charAt(0).toUpperCase();
                img.replaceWith(fb);
            }, { once: true });
            author.appendChild(img);
        } else {
            const av = document.createElement('div');
            av.className = 'mt-comment-avatar';
            av.textContent = String(c.userName || 'A').charAt(0).toUpperCase();
            author.appendChild(av);
        }

        const name = document.createElement('span');
        name.className = 'mt-comment-name';
        name.textContent = c.userName || 'Anonymous';
        author.appendChild(name);

        if (c.userBadge && TRIBE_NAMES[c.userBadge]) {
            const pill = document.createElement('span');
            pill.className = 'mt-rev-tribe-pill';
            pill.textContent = TRIBE_NAMES[c.userBadge];
            author.appendChild(pill);
        }

        const time = document.createElement('span');
        time.className = 'mt-comment-time';
        time.textContent = formatRelativeTime(c.createdAt);

        head.append(author, time);

        const body = document.createElement('p');
        body.className = 'mt-comment-body';
        body.textContent = c.text || '';

        const foot = document.createElement('div');
        foot.className = 'mt-comment-foot';

        const lBtn = document.createElement('button');
        lBtn.type = 'button';
        lBtn.className = `mt-comment-btn${c.userReaction === 'like' ? ' liked' : ''}`;
        const lCnt = document.createElement('span');
        lCnt.textContent = String(Number(c.likes) || 0);
        lBtn.append(createIcon('thumbsUp', 'mt-icon mt-icon-sm'), lCnt);

        const dBtn = document.createElement('button');
        dBtn.type = 'button';
        dBtn.className = `mt-comment-btn${c.userReaction === 'dislike' ? ' disliked' : ''}`;
        const dCnt = document.createElement('span');
        dCnt.textContent = String(Number(c.dislikes) || 0);
        dBtn.append(createIcon('thumbsDown', 'mt-icon mt-icon-sm'), dCnt);

        const react = async (type) => {
            if (!currentUser) { toast('Please sign in to react.', 'warning'); return; }
            try {
                const res = await fetch(`/api/comments/${encodeURIComponent(c._id)}/react`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ type }),
                });
                if (!res.ok) throw new Error('Failed');
                const data = await res.json();
                lCnt.textContent = String(data.likes || 0);
                dCnt.textContent = String(data.dislikes || 0);
                lBtn.classList.toggle('liked', data.userReaction === 'like');
                dBtn.classList.toggle('disliked', data.userReaction === 'dislike');
            } catch { /* ignore */ }
        };
        lBtn.addEventListener('click', () => react('like'));
        dBtn.addEventListener('click', () => react('dislike'));
        foot.append(lBtn, dBtn);

        if (onReplyClick) {
            const replyBtn = document.createElement('button');
            replyBtn.type = 'button';
            replyBtn.className = 'mt-comment-btn';
            replyBtn.append(createIcon('reply', 'mt-icon mt-icon-sm'), document.createTextNode('Reply'));
            replyBtn.addEventListener('click', () => {
                if (!currentUser) { toast('Please sign in to reply.', 'warning'); return; }
                onReplyClick();
            });
            foot.appendChild(replyBtn);
        }

        if (currentUser && currentUser.isAdmin) {
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'mt-comment-btn danger';
            delBtn.style.marginLeft = 'auto';
            delBtn.setAttribute('aria-label', 'Delete comment');
            delBtn.append(createIcon('trash', 'mt-icon mt-icon-sm'), document.createTextNode('Delete'));
            delBtn.addEventListener('click', async () => {
                if (!confirm('Delete this comment and its replies?')) return;
                try {
                    const res = await fetch(`/api/comments/${encodeURIComponent(c._id)}`, {
                        method: 'DELETE',
                        credentials: 'include',
                    });
                    if (!res.ok) {
                        const data = await res.json().catch(() => ({}));
                        toast(data.error || 'Failed to delete comment.', 'error');
                        return;
                    }
                    toast('Comment deleted.', 'success');
                    loadComments(reviewId, listEl);
                } catch {
                    toast('Network error while deleting comment.', 'error');
                }
            });
            foot.appendChild(delBtn);
        }

        node.append(head, body, foot);
        return node;
    }

    async function postComment(reviewId, parentId, inputEl, btnEl, listEl) {
        const text = inputEl.value.trim();
        if (!text) return;
        if (!currentUser) {
            toast('Please sign in to comment.', 'warning');
            return;
        }
        const orig = btnEl.textContent;
        btnEl.disabled = true;
        btnEl.textContent = '...';
        try {
            const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/comments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ text, parentId }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                toast(data.error || 'Failed to post comment.', 'error');
            } else {
                inputEl.value = '';
                if (parentId && inputEl.parentElement) inputEl.parentElement.classList.remove('active');
                loadComments(reviewId, listEl);
            }
        } catch {
            toast('Network error. Please try again.', 'error');
        }
        btnEl.disabled = false;
        btnEl.textContent = orig;
    }

    // ─── Modals: Verify Booking -> Post Review ────────────────────────────
    function closeModals() {
        document.querySelectorAll('.mt-modal-backdrop.active').forEach((m) => m.classList.remove('active'));
        verifiedBookingId = null;
        verifiedMovieId = null;
        verifiedMovieTitle = null;
    }

    function openVerifyModal() {
        if (!pageMovieId) {
            toast('Open this page from a movie to leave a review.', 'warning');
            return;
        }
        document.getElementById('verifyMovieLabel').textContent = `Film: ${formatTitle(pageMovieTitle || pageMovieId)}`;
        document.getElementById('bookingInput').value = '';
        document.getElementById('verifyError').textContent = '';
        document.getElementById('verifyModal').classList.add('active');
        setTimeout(() => document.getElementById('bookingInput').focus(), 60);
    }

    async function verifyBooking() {
        const input = document.getElementById('bookingInput');
        const errEl = document.getElementById('verifyError');
        const btn = document.getElementById('verifyBtn');
        const id = input.value.trim().toUpperCase();

        if (id.length !== 10) {
            errEl.textContent = 'Booking ID must be exactly 10 characters.';
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Verifying...';
        errEl.textContent = '';

        try {
            const res = await fetch('/api/verify-booking', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ bookingId: id, movieId: pageMovieId }),
            });
            const data = await res.json();
            if (!res.ok) {
                errEl.textContent = data.error || 'Verification failed.';
                btn.disabled = false;
                btn.textContent = 'Verify Booking';
                return;
            }
            verifiedBookingId = data.bookingId;
            verifiedMovieId = data.movieId;
            verifiedMovieTitle = data.movieTitle;
            document.getElementById('verifyModal').classList.remove('active');
            openReviewModal();
        } catch {
            errEl.textContent = 'Network error. Please try again.';
        }
        btn.disabled = false;
        btn.textContent = 'Verify Booking';
    }

    function openReviewModal() {
        document.getElementById('rmName').value = currentUser ? (currentUser.fullName || '') : '';
        document.getElementById('rmMovieName').textContent = formatTitle(verifiedMovieTitle || pageMovieTitle);
        document.getElementById('rmBookingId').textContent = verifiedBookingId || '—';
        document.getElementById('reviewText').value = '';
        document.getElementById('reviewCharCount').textContent = '0 / 5000';
        document.getElementById('reviewError').textContent = '';
        selectedRating = 0;
        updateStarPicker();
        document.getElementById('reviewModal').classList.add('active');
    }

    function updateStarPicker() {
        document.querySelectorAll('#starPicker .mt-star-btn').forEach((btn) => {
            const v = Number(btn.dataset.v);
            const active = v <= selectedRating;
            btn.classList.toggle('active', active);
            btn.replaceChildren(createIcon('star', 'mt-icon mt-icon-lg', active ? 'currentColor' : 'none'));
        });
    }

    async function submitReview() {
        const userName = document.getElementById('rmName').value.trim();
        const text = document.getElementById('reviewText').value.trim();
        const errEl = document.getElementById('reviewError');
        const btn = document.getElementById('submitReviewBtn');

        if (!userName) { errEl.textContent = 'Please enter your name.'; return; }
        if (selectedRating === 0) { errEl.textContent = 'Please select a star rating.'; return; }
        if (text.length < 10) { errEl.textContent = 'Review must be at least 10 characters.'; return; }

        btn.disabled = true;
        btn.textContent = 'Posting...';
        errEl.textContent = '';

        try {
            const res = await fetch('/api/reviews', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    bookingId: verifiedBookingId,
                    movieId: verifiedMovieId,
                    movieTitle: verifiedMovieTitle,
                    userName,
                    rating: selectedRating,
                    text,
                    userBadge: currentUser ? currentUser.badge : null,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                errEl.textContent = data.error || 'Failed to post review.';
                btn.disabled = false;
                btn.textContent = 'Post Review';
                return;
            }
            closeModals();
            toast('Your verified review is live.', 'success');
            await reloadReviews();
        } catch {
            errEl.textContent = 'Network error. Please try again.';
        }
        btn.disabled = false;
        btn.textContent = 'Post Review';
    }

    async function reloadReviews() {
        if (!pageMovieId) return;
        try {
            const res = await fetch(`/api/reviews?movieId=${encodeURIComponent(pageMovieId)}&limit=100`, { credentials: 'include' });
            allReviews = res.ok ? await res.json() : [];
        } catch {
            allReviews = [];
        }
        renderConsensus();
        renderTribeFilters();
        renderReviewsFeed();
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
            if (e.key === 'Escape') { close(); closeModals(); closeAllPopovers(); }
        });
    }

    // ─── Bootstrap ────────────────────────────────────────────────────────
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
            const input = document.getElementById('revHeaderSearchInput');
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

        // Modal wiring
        document.getElementById('openOpinionBtn')?.addEventListener('click', openVerifyModal);
        document.getElementById('verifyBtn')?.addEventListener('click', verifyBooking);
        document.getElementById('submitReviewBtn')?.addEventListener('click', submitReview);
        document.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', closeModals));
        document.querySelectorAll('.mt-modal-backdrop').forEach((bd) => {
            bd.addEventListener('click', (e) => { if (e.target === bd) closeModals(); });
        });
        document.getElementById('bookingInput')?.addEventListener('input', (e) => {
            e.target.value = e.target.value.toUpperCase();
        });
        document.getElementById('reviewText')?.addEventListener('input', (e) => {
            document.getElementById('reviewCharCount').textContent = `${e.target.value.length} / 5000`;
        });
        document.querySelectorAll('#starPicker .mt-star-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                selectedRating = Number(btn.dataset.v) || 0;
                updateStarPicker();
            });
        });
        updateStarPicker();

        // Sort select
        document.getElementById('revSortSelect')?.addEventListener('change', (e) => {
            activeSort = e.target.value;
            renderReviewsFeed();
        });

        setupHeaderSearch();
        setupInfoModal();

        if (window.__USER__) {
            updateAuthUI(window.__USER__);
        } else {
            window.addEventListener('authReady', (e) => updateAuthUI(e.detail), { once: true });
        }

        const params = new URLSearchParams(window.location.search);
        pageMovieId = params.get('movieId') || params.get('movie') || '';

        if (!pageMovieId) {
            document.getElementById('movieHeading').textContent = 'Select a Film';
            document.getElementById('movieSubheading').textContent = 'Open reviews from any movie page to read and post verified opinions.';
            document.getElementById('openOpinionBtn').style.display = 'none';
            document.getElementById('reviewsFeed').replaceChildren();
            renderConsensus();
            renderTribeFilters();
            return;
        }

        const [moviesData, reviewsData] = await Promise.all([
            fetch('/api/movies').then((r) => (r.ok ? r.json() : [])).catch(() => []),
            fetch(`/api/reviews?movieId=${encodeURIComponent(pageMovieId)}&limit=100`, { credentials: 'include' })
                .then((r) => (r.ok ? r.json() : []))
                .catch(() => []),
        ]);

        allMovies = Array.isArray(moviesData) ? moviesData : [];
        pageMovie = allMovies.find((m) => m.id === pageMovieId) || null;
        pageMovieTitle = pageMovie ? pageMovie.title : pageMovieId;
        allReviews = Array.isArray(reviewsData) ? reviewsData : [];

        // Smart default: if user has a tribe AND that tribe has reviews on this film, pre-filter; else show All Tribes
        if (currentUser && currentUser.badge) {
            const hasMine = allReviews.some((r) => r.userBadge === currentUser.badge);
            if (hasMine) activeTribe = currentUser.badge;
        }

        hydrateMovieHeader();
        renderConsensus();
        renderTribeFilters();
        renderReviewsFeed();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
