/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — About Page Controller
   Shared header/nav/popover/auth/footer interactions matching home.js & explore.js.
   Pure DOM construction — zero XSS sinks, zero emojis.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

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
        menu: '<line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line>',
        close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
        film: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M7 3v18"></path><path d="M3 7.5h4"></path><path d="M3 12h18"></path><path d="M3 16.5h4"></path><path d="M17 3v18"></path><path d="M17 7.5h4"></path><path d="M17 16.5h4"></path>',
    };

    let isLoggedIn = false;
    let allMovies = [];
    let searchTimer = null;

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function createIcon(name, className = 'mt-icon') {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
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

    function formatRelativeTime(dateStr) {
        if (!dateStr) return '';
        const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
        if (diff < 60) return 'just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
        return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }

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
        }

        fetchUnreadCount();
    }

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

    function setupSearch() {
        const input = document.getElementById('aboutSearchInput');
        const resultsEl = document.getElementById('aboutSearchResults');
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

                        const thumb = document.createElement('img');
                        thumb.src = getPosterUrl(m.poster);
                        thumb.alt = '';
                        thumb.className = 'mt-popover-thumb';
                        thumb.addEventListener('error', () => {
                            const fb = document.createElement('div');
                            fb.className = 'mt-popover-thumb';
                            fb.style.display = 'grid';
                            fb.style.placeItems = 'center';
                            fb.appendChild(createIcon('film', 'mt-icon mt-icon-sm'));
                            thumb.replaceWith(fb);
                        }, { once: true });

                        const meta = document.createElement('div');
                        meta.className = 'mt-popover-item-meta';
                        const title = document.createElement('div');
                        title.className = 'mt-popover-item-title';
                        title.textContent = formatTitle(m.title);
                        const sub = document.createElement('div');
                        sub.className = 'mt-popover-item-sub';
                        sub.textContent = CATEGORY_LABELS[String(m.category || '').toLowerCase()] || m.category || '';
                        meta.append(title, sub);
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
            if (e.key === 'Escape') { close(); closeAllPopovers(); }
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
            const input = document.getElementById('aboutSearchInput');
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

        setupSearch();
        setupInfoModal();
        setupRevealAnimations();

        if (window.__USER__) {
            updateAuthUI(window.__USER__);
        } else {
            window.addEventListener('authReady', (e) => updateAuthUI(e.detail), { once: true });
        }

        try {
            const res = await fetch('/api/movies');
            if (res.ok) allMovies = await res.json();
        } catch { /* ignore */ }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
