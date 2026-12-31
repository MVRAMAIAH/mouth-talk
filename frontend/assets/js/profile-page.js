/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — Profile Page Controller
   Preserves all existing features:
   - Profile details & Movie DNA (GET /api/auth/me)
   - Edit Profile (PATCH /api/auth/profile)
   - Followers & Following modals (GET /api/users/:uid/followers|following)
   - Real Review History (GET /api/users/:uid/reviews)
   - Logout (POST /api/auth/logout + Firebase signOut)
   Pure DOM construction — zero XSS sinks, zero emojis.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    const TRIBE_NAMES = {
        rocky: 'Action',
        ram: 'Love',
        shivaji: 'Period',
        anil: 'Family',
    };

    const CATEGORY_LABELS = {
        tollywood: 'Telugu',
        bollywood: 'Bollywood',
        kollywood: 'Kollywood',
        mollywood: 'Mollywood',
        sandalwood: 'Sandalwood',
        hollywood: 'Hollywood',
        webseries: 'Web Series',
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
        menu: '<line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line>',
        close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
    };

    let currentUser = null;
    let allMovies = [];
    let searchTimer = null;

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

    function renderAvatar(el, picUrl, name, className) {
        const pic = safeUrl(picUrl, '');
        const initial = String(name || 'M').trim().charAt(0).toUpperCase();
        if (pic) {
            const img = document.createElement('img');
            img.src = pic;
            img.alt = name || 'User';
            img.className = className;
            img.addEventListener('error', () => {
                const fb = document.createElement('div');
                fb.className = className;
                fb.textContent = initial;
                img.replaceWith(fb);
            }, { once: true });
            el.replaceWith(img);
        } else {
            el.textContent = initial;
        }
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
        const input = document.getElementById('profHeaderSearchInput');
        const resultsEl = document.getElementById('profHeaderSearchResults');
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
                        s.textContent = CATEGORY_LABELS[String(m.category || '').toLowerCase()] || '';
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
        if (!body) return;
        body.replaceChildren();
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

    // ─── Hydrate Profile ──────────────────────────────────────────────────
    function hydrateProfile(user) {
        currentUser = user;
        window.__USER__ = user;

        const firstName = (user.fullName || 'Member').split(' ')[0];
        document.title = `${user.fullName || 'Profile'} — MouthTalk`;

        // Nav profile trigger
        const navName = document.getElementById('navProfileName');
        const navAvatar = document.getElementById('navProfileAvatar');
        if (navName) navName.textContent = firstName;
        if (navAvatar) {
            navAvatar.replaceChildren();
            const pic = safeUrl(user.picture, '');
            if (pic) {
                const img = document.createElement('img');
                img.src = pic;
                img.alt = '';
                img.className = 'mt-profile-avatar';
                img.addEventListener('error', () => {
                    img.remove();
                    navAvatar.textContent = firstName.charAt(0).toUpperCase();
                }, { once: true });
                navAvatar.appendChild(img);
            } else {
                navAvatar.textContent = firstName.charAt(0).toUpperCase();
            }
        }

        const mobileAuth = document.getElementById('mobileAuthLink');
        if (mobileAuth) mobileAuth.textContent = `${firstName}'s Profile`;

        // Hero identity
        const profAvatar = document.getElementById('profileAvatar');
        if (profAvatar) renderAvatar(profAvatar, user.picture, user.fullName, 'mt-prof-avatar');

        document.getElementById('nameText').textContent = user.fullName || 'Member';
        document.getElementById('displayContact').textContent = user.email || user.phone || '';

        const providerChip = document.getElementById('providerChip');
        if (providerChip) {
            providerChip.textContent = user.provider
                ? `${user.provider.charAt(0).toUpperCase()}${user.provider.slice(1)} Verified`
                : 'Verified Account';
        }

        const tribeChip = document.getElementById('tribeChip');
        if (tribeChip) {
            if (user.badge && TRIBE_NAMES[user.badge]) {
                tribeChip.textContent = `${TRIBE_NAMES[user.badge]} Tribe`;
                tribeChip.style.display = 'inline-flex';
            } else {
                tribeChip.style.display = 'none';
            }
        }

        document.getElementById('followerCount').textContent = String(user.followerCount || 0);
        document.getElementById('followingCount').textContent = String(user.followingCount || 0);

        // Read-only Movie DNA
        document.getElementById('roName').textContent = user.fullName || '—';
        document.getElementById('roTongue').textContent = user.motherTongue || '—';
        document.getElementById('roActor').textContent = user.actor || '—';
        document.getElementById('roActress').textContent = user.favouriteActress || '—';
        document.getElementById('roDirector').textContent = user.favouriteDirector || '—';
        document.getElementById('roComposer').textContent = user.favouriteComposer || '—';

        // Populate edit inputs
        document.getElementById('inputName').value = user.fullName || '';
        document.getElementById('inputTongue').value = user.motherTongue || '';
        document.getElementById('inputActor').value = user.actor || '';
        document.getElementById('inputActress').value = user.favouriteActress || '';
        document.getElementById('inputDirector').value = user.favouriteDirector || '';
        document.getElementById('inputComposer').value = user.favouriteComposer || '';

        const showPrefs = Boolean(user.onboardingComplete);
        document.querySelectorAll('[data-pref-field]').forEach((el) => {
            el.style.display = showPrefs ? 'block' : 'none';
        });

        fetchUnreadCount();
    }

    // ─── Edit Toggle & Save ───────────────────────────────────────────────
    function setEditMode(editing) {
        const ledger = document.getElementById('dnaLedger');
        const form = document.getElementById('editForm');
        const topBtn = document.getElementById('editProfileBtn');
        const inlineBtn = document.getElementById('inlineEditToggle');

        ledger.style.display = editing ? 'none' : 'flex';
        form.classList.toggle('visible', editing);
        if (topBtn) topBtn.textContent = editing ? 'Cancel Edit' : 'Edit Profile';
        if (inlineBtn) inlineBtn.textContent = editing ? 'Cancel' : 'Edit';
    }

    async function saveProfile(e) {
        e.preventDefault();
        const saveBtn = document.getElementById('saveProfileBtn');
        const payload = {
            fullName: document.getElementById('inputName').value.trim(),
        };
        if (!payload.fullName) {
            toast('Please enter your name.', 'warning');
            return;
        }
        if (currentUser && currentUser.onboardingComplete) {
            payload.motherTongue = document.getElementById('inputTongue').value.trim();
            payload.actor = document.getElementById('inputActor').value.trim();
            payload.favouriteActress = document.getElementById('inputActress').value.trim();
            payload.favouriteDirector = document.getElementById('inputDirector').value.trim();
            payload.favouriteComposer = document.getElementById('inputComposer').value.trim();
        }

        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';
        try {
            const res = await fetch('/api/auth/profile', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) {
                toast(data.error || 'Could not update profile.', 'error');
            } else {
                const updated = { ...currentUser, ...data.user };
                hydrateProfile(updated);
                sessionStorage.setItem('mt_user', JSON.stringify(updated));
                setEditMode(false);
                toast('Profile updated successfully.', 'success');
            }
        } catch {
            toast('Network error. Please try again.', 'error');
        }
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Changes';
    }

    // ─── Real Review History ──────────────────────────────────────────────
    function renderReviewHistory(reviews) {
        const container = document.getElementById('reviewsHistory');
        const countEl = document.getElementById('reviewCount');
        if (!container) return;
        container.replaceChildren();

        if (countEl) countEl.textContent = String(reviews.length);

        if (!Array.isArray(reviews) || reviews.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'mt-prof-empty';
            empty.appendChild(createIcon('film', 'mt-icon mt-icon-lg'));
            const h = document.createElement('h3');
            h.textContent = 'No verified reviews yet';
            const p = document.createElement('p');
            p.textContent = 'Pick a film you have watched and verify your ticket booking code to share your perspective.';
            const cta = document.createElement('a');
            cta.href = 'get-started.html';
            cta.className = 'mt-btn mt-btn-primary';
            cta.textContent = 'Explore Movies';
            empty.append(h, p, cta);
            container.appendChild(empty);
            return;
        }

        const list = document.createElement('div');
        list.className = 'mt-prof-reviews';
        const movieById = new Map(allMovies.map((m) => [String(m.id), m]));

        for (const r of reviews) {
            if (currentUser && r.uid && currentUser.uid && r.uid !== currentUser.uid) continue;

            const card = document.createElement('article');
            card.className = 'mt-hist-card';

            const head = document.createElement('div');
            head.className = 'mt-hist-head';

            const movieRow = document.createElement('div');
            movieRow.className = 'mt-review-movie-row';
            const movieObj = movieById.get(String(r.movieId || ''));
            const posterHref = `movie.html?id=${encodeURIComponent(r.movieId || '')}`;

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
            const mLink = document.createElement('a');
            mLink.className = 'mt-hist-movie';
            mLink.href = posterHref;
            mLink.textContent = formatTitle(r.movieTitle || (movieObj && movieObj.title) || r.movieId);
            movieInfo.appendChild(mLink);

            if (movieObj && movieObj.category) {
                const catLbl = document.createElement('span');
                catLbl.style.fontSize = '0.72rem';
                catLbl.style.color = 'var(--text-secondary)';
                catLbl.textContent = CATEGORY_LABELS[String(movieObj.category).toLowerCase()] || movieObj.category;
                movieInfo.appendChild(catLbl);
            }
            movieRow.append(posterLink, movieInfo);

            const stars = document.createElement('span');
            stars.className = 'mt-hist-stars';
            const rv = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
            stars.setAttribute('aria-label', `${rv} out of 5 stars`);
            for (let s = 1; s <= 5; s++) {
                stars.appendChild(createIcon('star', 'mt-icon mt-icon-sm', s <= rv ? 'currentColor' : 'none'));
            }
            head.append(movieRow, stars);

            const text = document.createElement('p');
            text.className = 'mt-hist-text';
            text.textContent = r.text || '';

            const foot = document.createElement('div');
            foot.className = 'mt-hist-foot';
            const dt = document.createElement('span');
            dt.textContent = formatDate(r.createdAt);
            const disc = document.createElement('a');
            disc.href = `review.html?movieId=${encodeURIComponent(r.movieId || '')}`;
            disc.style.color = 'var(--accent)';
            disc.style.fontWeight = '500';
            disc.textContent = 'View Discussion';
            foot.append(dt, disc);

            card.append(head, text, foot);
            list.appendChild(card);
        }

        container.appendChild(list);
    }

    // ─── Followers / Following Modal ──────────────────────────────────────
    async function openFollowsModal(type) {
        if (!currentUser || !currentUser.uid) return;
        const modal = document.getElementById('followsModal');
        const title = document.getElementById('followsModalTitle');
        const body = document.getElementById('followsModalBody');

        title.textContent = type === 'followers' ? 'Followers' : 'Following';
        body.replaceChildren();
        const loading = document.createElement('div');
        loading.className = 'mt-popover-empty';
        loading.textContent = 'Loading...';
        body.appendChild(loading);
        modal.classList.add('active');

        try {
            const res = await fetch(`/api/users/${encodeURIComponent(currentUser.uid)}/${type}`, { credentials: 'include' });
            if (!res.ok) throw new Error('Failed');
            const users = await res.json();
            body.replaceChildren();

            if (!Array.isArray(users) || users.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'mt-popover-empty';
                empty.textContent = `No ${type} yet.`;
                body.appendChild(empty);
                return;
            }

            for (const u of users) {
                const row = document.createElement('button');
                row.type = 'button';
                row.className = 'mt-user-row';
                row.addEventListener('click', () => {
                    window.location.href = `user-details.html?id=${encodeURIComponent(u.uid)}`;
                });

                const pic = safeUrl(u.picture, '');
                if (pic) {
                    const img = document.createElement('img');
                    img.src = pic;
                    img.alt = '';
                    img.className = 'mt-user-row-avatar';
                    img.addEventListener('error', () => {
                        const fb = document.createElement('div');
                        fb.className = 'mt-user-row-avatar';
                        fb.textContent = String(u.fullName || 'M').charAt(0).toUpperCase();
                        img.replaceWith(fb);
                    }, { once: true });
                    row.appendChild(img);
                } else {
                    const av = document.createElement('div');
                    av.className = 'mt-user-row-avatar';
                    av.textContent = String(u.fullName || 'M').charAt(0).toUpperCase();
                    row.appendChild(av);
                }

                const info = document.createElement('div');
                const n = document.createElement('div');
                n.className = 'mt-user-row-name';
                n.textContent = u.fullName || 'Member';
                const s = document.createElement('div');
                s.className = 'mt-user-row-sub';
                s.textContent = TRIBE_NAMES[u.badge] || 'Member';
                info.append(n, s);

                row.appendChild(info);
                body.appendChild(row);
            }
        } catch {
            body.replaceChildren();
            const err = document.createElement('div');
            err.className = 'mt-popover-empty';
            err.textContent = 'Could not load list.';
            body.appendChild(err);
        }
    }

    async function logout() {
        try {
            await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
            sessionStorage.removeItem('mt_user');
            if (typeof firebase !== 'undefined' && firebase.auth) {
                await firebase.auth().signOut();
            }
        } catch { /* ignore */ }
        window.location.href = 'login.html';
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

        const closeAll = () => {
            backdrop.classList.remove('open');
            document.getElementById('followsModal')?.classList.remove('active');
        };
        if (closeBtn) closeBtn.addEventListener('click', closeAll);
        backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeAll(); });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { closeAll(); closeAllPopovers(); }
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
            const input = document.getElementById('profHeaderSearchInput');
            if (input) setTimeout(() => input.focus(), 60);
        });
        bindPopover('notifToggleBtn', 'notifPopover', loadNotifications);
        bindPopover('profileToggleBtn', 'profilePopover');

        document.getElementById('notifMarkAllBtn')?.addEventListener('click', async () => {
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

        document.getElementById('editProfileBtn')?.addEventListener('click', () => {
            const editing = !document.getElementById('editForm').classList.contains('visible');
            setEditMode(editing);
        });
        document.getElementById('inlineEditToggle')?.addEventListener('click', () => {
            const editing = !document.getElementById('editForm').classList.contains('visible');
            setEditMode(editing);
        });
        document.getElementById('cancelEditBtn')?.addEventListener('click', () => setEditMode(false));
        document.getElementById('editForm')?.addEventListener('submit', saveProfile);

        document.getElementById('logoutBtn')?.addEventListener('click', logout);
        document.getElementById('menuLogoutBtn')?.addEventListener('click', logout);

        document.getElementById('followersBtn')?.addEventListener('click', () => openFollowsModal('followers'));
        document.getElementById('followingBtn')?.addEventListener('click', () => openFollowsModal('following'));
        document.getElementById('closeFollowsBtn')?.addEventListener('click', () => {
            document.getElementById('followsModal')?.classList.remove('active');
        });
        document.getElementById('followsModal')?.addEventListener('click', (e) => {
            if (e.target.id === 'followsModal') e.target.classList.remove('active');
        });

        setupHeaderSearch();
        setupInfoModal();

        // Fetch full profile + movies concurrently
        try {
            const [meRes, moviesRes] = await Promise.all([
                fetch('/api/auth/me', { credentials: 'include' }),
                fetch('/api/movies').catch(() => null),
            ]);

            if (!meRes.ok) {
                window.location.href = 'login.html';
                return;
            }

            const user = await meRes.json();
            if (moviesRes && moviesRes.ok) {
                allMovies = await moviesRes.json();
            }

            hydrateProfile(user);

            // Fetch user's real review history
            const revRes = await fetch(`/api/users/${encodeURIComponent(user.uid)}/reviews`, { credentials: 'include' });
            const reviews = revRes.ok ? await revRes.json() : [];
            renderReviewHistory(Array.isArray(reviews) ? reviews : []);
        } catch {
            window.location.href = 'login.html';
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
