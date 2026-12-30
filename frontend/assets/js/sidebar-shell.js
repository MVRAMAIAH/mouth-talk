/* ═══════════════════════════════════════════════════════════════════════════
   MouthTalk — Unified Left Sidebar Shell (All Subpages)
   Injects the exact Spotify-dark left navigation bar across every subpage:
   Logo, Search, Home/Explore/Reviews/About, Cinema links, Live Trending Titles,
   Notifications, Admin Add Movie, Login / Avatar + Direct My Profile & Sign Out.
   NO Ask Film Guide, NO Location link. Pure safe DOM APIs (zero innerHTML).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const ICONS = {
        logo: '<rect width="18" height="18" x="3" y="3" rx="3"></rect><path d="M7 3v18"></path><path d="M17 3v18"></path><path d="M3 12h18"></path>',
        sidebar: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M9 3v18"></path>',
        search: '<circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path>',
        home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline>',
        compass: '<circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon>',
        message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>',
        info: '<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path>',
        bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path>',
        plus: '<path d="M5 12h14"></path><path d="M12 5v14"></path>',
        user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>',
        login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" x2="3" y1="12" y2="12"></line>',
        logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" x2="9" y1="12" y2="12"></line>',
        sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path>',
        close: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
        arrowUp: '<path d="m5 12 7-7 7 7"></path><path d="M12 19V5"></path>',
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

    const CINEMA_LINKS = [
        { file: 'tolly.html', label: 'Tollywood' },
        { file: 'hindi.html', label: 'Bollywood' },
        { file: 'kollywood.html', label: 'Kollywood' },
        { file: 'mollywood.html', label: 'Mollywood' },
        { file: 'sandalwood.html', label: 'Sandalwood' },
        { file: 'hollywood.html', label: 'Hollywood' },
        { file: 'webseries.html', label: 'Web Series' },
    ];

    function icon(name, cls = '') {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        if (cls) svg.setAttribute('class', cls);
        svg.innerHTML = ICONS[name] || '';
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

    function currentFile() {
        const parts = window.location.pathname.split('/');
        return (parts[parts.length - 1] || 'index.html').toLowerCase();
    }

    function initSidebar() {
        if (document.body.classList.contains('mt-chatgpt') || document.getElementById('mtUnifiedSidebar')) return;

        document.body.classList.add('mt-has-sidebar');
        const file = currentFile();
        const isMobile = () => window.matchMedia('(max-width: 960px)').matches;

        // Backdrop
        const backdrop = document.createElement('div');
        backdrop.className = 'mt-sb-backdrop';
        backdrop.setAttribute('aria-hidden', 'true');

        // Mobile / Collapsed Top Trigger
        const mobileBar = document.createElement('div');
        mobileBar.className = 'mt-sb-mobile-bar';
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'mt-sb-open-btn';
        openBtn.setAttribute('aria-label', 'Open sidebar');
        openBtn.appendChild(icon('sidebar'));
        const mobileBrand = document.createElement('a');
        mobileBrand.href = '../index.html';
        mobileBrand.className = 'mt-sb-mobile-brand';
        mobileBrand.textContent = 'MouthTalk';
        const mDot = document.createElement('span');
        mDot.className = 'mt-sb-brand-dot';
        mDot.textContent = '.';
        mobileBrand.appendChild(mDot);
        mobileBar.append(openBtn, mobileBrand);

        // Sidebar Root
        const aside = document.createElement('aside');
        aside.className = 'mt-sb';
        aside.id = 'mtUnifiedSidebar';
        aside.setAttribute('aria-label', 'Sidebar navigation');

        // Top Bar
        const top = document.createElement('div');
        top.className = 'mt-sb-top';
        const brand = document.createElement('a');
        brand.href = '../index.html';
        brand.className = 'mt-sb-brand';
        const mark = document.createElement('span');
        mark.className = 'mt-sb-brand-mark';
        mark.appendChild(icon('logo', 'mt-sb-sm-svg'));
        const bText = document.createElement('span');
        bText.textContent = 'MouthTalk';
        const bDot = document.createElement('span');
        bDot.className = 'mt-sb-brand-dot';
        bDot.textContent = '.';
        bText.appendChild(bDot);
        brand.append(mark, bText);
        const collapseBtn = document.createElement('button');
        collapseBtn.type = 'button';
        collapseBtn.className = 'mt-sb-icon-btn';
        collapseBtn.setAttribute('aria-label', 'Minimize or expand sidebar');
        collapseBtn.title = 'Toggle sidebar';
        collapseBtn.appendChild(icon('sidebar'));
        top.append(brand, collapseBtn);

        // Drag-to-resize width adjuster
        const resizer = document.createElement('div');
        resizer.className = 'mt-sb-resizer';
        resizer.setAttribute('role', 'separator');
        resizer.setAttribute('aria-orientation', 'vertical');
        resizer.setAttribute('aria-label', 'Resize navigation bar');
        resizer.title = 'Drag to resize (double-click to reset)';

        // Search Button
        const actions = document.createElement('div');
        actions.className = 'mt-sb-actions';
        const searchBtn = document.createElement('button');
        searchBtn.type = 'button';
        searchBtn.className = 'mt-sb-search-btn';
        searchBtn.setAttribute('aria-expanded', 'false');
        searchBtn.setAttribute('aria-label', 'Search films and members');
        searchBtn.append(icon('search', 'mt-sb-sm-svg'));
        const searchLbl = document.createElement('span');
        searchLbl.textContent = 'Search films & members...';
        searchBtn.appendChild(searchLbl);

        // Ask RAY Button (opens ChatGPT-style split-screen right panel on all subpages)
        const askRayBtn = document.createElement('button');
        askRayBtn.type = 'button';
        askRayBtn.className = 'mt-sb-ray-btn';
        askRayBtn.id = 'mtSbAskRayBtn';
        askRayBtn.title = 'Ask RAY — AI Film Guide';
        askRayBtn.setAttribute('aria-expanded', 'false');
        askRayBtn.setAttribute('aria-controls', 'mtSbRayPanel');
        askRayBtn.append(icon('sparkles', 'mt-sb-sm-svg'));
        const rayLbl = document.createElement('span');
        rayLbl.textContent = 'Ask RAY';
        askRayBtn.appendChild(rayLbl);

        actions.append(searchBtn, askRayBtn);

        // Scrollable Nav Area
        const scroll = document.createElement('div');
        scroll.className = 'mt-sb-scroll';

        const nav = document.createElement('nav');
        nav.className = 'mt-sb-nav';
        nav.setAttribute('aria-label', 'Primary navigation');

        const navItems = [
            { href: '../index.html', icon: 'home', label: 'Home', active: file === 'index.html' },
            { href: 'get-started.html', icon: 'compass', label: 'Explore Movies', active: file === 'get-started.html' },
            { href: 'reviews.html', icon: 'message', label: 'Reviews', active: file === 'reviews.html' || file === 'review.html' },
            { href: 'about.html', icon: 'info', label: 'About', active: file === 'about.html' },
        ];
        for (const it of navItems) {
            const a = document.createElement('a');
            a.href = it.href;
            a.className = `mt-sb-item${it.active ? ' active' : ''}`;
            a.title = it.label;
            if (it.active) a.setAttribute('aria-current', 'page');
            a.append(icon(it.icon, 'mt-sb-sm-svg'));
            const sp = document.createElement('span');
            sp.textContent = it.label;
            a.appendChild(sp);
            nav.appendChild(a);
        }
        scroll.appendChild(nav);

        // Cinema Categories
        const catSec = document.createElement('div');
        catSec.className = 'mt-sb-section';
        const catLbl = document.createElement('div');
        catLbl.className = 'mt-sb-label';
        catLbl.textContent = 'Cinema';
        catSec.appendChild(catLbl);
        for (const c of CINEMA_LINKS) {
            const a = document.createElement('a');
            a.href = c.file;
            a.className = `mt-sb-link${file === c.file ? ' active' : ''}`;
            a.textContent = c.label;
            catSec.appendChild(a);
        }
        scroll.appendChild(catSec);

        // Trending Titles (live from /api/movies)
        const trSec = document.createElement('div');
        trSec.className = 'mt-sb-section';
        trSec.style.display = 'none';
        const trLbl = document.createElement('div');
        trLbl.className = 'mt-sb-label';
        trLbl.textContent = 'Trending Titles';
        const trList = document.createElement('div');
        trSec.append(trLbl, trList);
        scroll.appendChild(trSec);

        // Bottom Account Bar
        const footer = document.createElement('div');
        footer.className = 'mt-sb-footer';

        const notifBtn = document.createElement('button');
        notifBtn.type = 'button';
        notifBtn.className = 'mt-sb-item';
        notifBtn.title = 'Notifications';
        notifBtn.setAttribute('aria-expanded', 'false');
        notifBtn.append(icon('bell', 'mt-sb-sm-svg'));
        const notifLbl = document.createElement('span');
        notifLbl.textContent = 'Notifications';
        const notifBadge = document.createElement('span');
        notifBadge.className = 'mt-sb-badge';
        notifBadge.textContent = '0';
        notifBtn.append(notifLbl, notifBadge);

        const adminBtn = document.createElement('button');
        adminBtn.type = 'button';
        adminBtn.className = 'mt-sb-admin-btn';
        adminBtn.title = 'Add Movie';
        adminBtn.append(icon('plus', 'mt-sb-sm-svg'));
        const adminLbl = document.createElement('span');
        adminLbl.textContent = 'Add Movie';
        adminBtn.appendChild(adminLbl);
        adminBtn.addEventListener('click', () => {
            if (typeof window.openModal === 'function') window.openModal();
        });

        const loginBtn = document.createElement('a');
        loginBtn.href = 'login.html';
        loginBtn.className = 'mt-sb-login-btn';
        loginBtn.title = 'Login';
        const loginIcon = icon('login', 'mt-sb-sm-svg mt-sb-login-icon');
        const loginLbl = document.createElement('span');
        loginLbl.className = 'mt-sb-login-label';
        loginLbl.textContent = 'Login';
        loginBtn.append(loginIcon, loginLbl);

        const profCard = document.createElement('div');
        profCard.className = 'mt-sb-profile-card';
        const profId = document.createElement('a');
        profId.href = 'profile.html';
        profId.className = 'mt-sb-profile-identity';
        profId.title = 'Open Profile';
        const profAv = document.createElement('span');
        profAv.className = 'mt-sb-avatar';
        profAv.textContent = 'M';
        const profMeta = document.createElement('span');
        profMeta.className = 'mt-sb-profile-meta';
        const profName = document.createElement('span');
        profName.className = 'mt-sb-profile-name';
        profName.textContent = 'Profile';
        const profSub = document.createElement('span');
        profSub.className = 'mt-sb-profile-sub';
        profSub.textContent = 'Account';
        profMeta.append(profName, profSub);
        profId.append(profAv, profMeta);

        const profLinks = document.createElement('div');
        profLinks.className = 'mt-sb-profile-links';

        const logoutBtn = document.createElement('button');
        logoutBtn.type = 'button';
        logoutBtn.className = 'mt-sb-item danger';
        logoutBtn.title = 'Sign Out';
        logoutBtn.style.height = '34px';
        logoutBtn.append(icon('logout', 'mt-sb-sm-svg'));
        const loLbl = document.createElement('span');
        loLbl.textContent = 'Sign Out';
        logoutBtn.appendChild(loLbl);
        logoutBtn.addEventListener('click', async () => {
            try {
                await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
                sessionStorage.removeItem('mt_user');
                if (typeof firebase !== 'undefined' && firebase.auth) {
                    await firebase.auth().signOut();
                }
            } catch { /* ignore */ }
            window.location.href = 'login.html';
        });

        profLinks.appendChild(logoutBtn);
        profCard.append(profId, profLinks);
        footer.append(notifBtn, adminBtn, loginBtn, profCard);

        aside.append(top, resizer, actions, scroll, footer);

        // Search Popover
        const searchPop = document.createElement('div');
        searchPop.className = 'mt-sb-popover top';
        const sBox = document.createElement('div');
        sBox.className = 'mt-sb-search-box';
        const sInput = document.createElement('input');
        sInput.type = 'search';
        sInput.className = 'mt-sb-search-input';
        sInput.placeholder = 'Search films, directors, members...';
        sInput.autocomplete = 'off';
        sBox.append(icon('search', 'mt-sb-sm-svg'), sInput);
        const sBody = document.createElement('div');
        sBody.className = 'mt-sb-pop-body';
        searchPop.append(sBox, sBody);

        // Notifications Popover
        const notifPop = document.createElement('div');
        notifPop.className = 'mt-sb-popover bottom';
        const nHead = document.createElement('div');
        nHead.className = 'mt-sb-pop-head';
        const nTitle = document.createElement('span');
        nTitle.className = 'mt-sb-pop-title';
        nTitle.textContent = 'Notifications';
        const nMark = document.createElement('button');
        nMark.type = 'button';
        nMark.className = 'mt-sb-pop-action';
        nMark.textContent = 'Mark all read';
        nMark.style.display = 'none';
        nHead.append(nTitle, nMark);
        const nBody = document.createElement('div');
        nBody.className = 'mt-sb-pop-body';
        notifPop.append(nHead, nBody);

        document.body.prepend(backdrop, mobileBar, aside, searchPop, notifPop);

        // ─── Ask RAY Split-Screen Chat Panel (mirrors homepage RAY experience) ───
        const rayPanel = document.createElement('aside');
        rayPanel.className = 'mt-sb-ray-panel';
        rayPanel.id = 'mtSbRayPanel';
        rayPanel.setAttribute('aria-label', 'RAY AI Film Guide');
        rayPanel.setAttribute('aria-hidden', 'true');

        const rayHead = document.createElement('div');
        rayHead.className = 'mt-sb-ray-header';

        const rayTitleGrp = document.createElement('div');
        rayTitleGrp.className = 'mt-sb-ray-title-group';
        const rayDot = document.createElement('span');
        rayDot.className = 'mt-sb-ray-dot';
        rayDot.setAttribute('aria-hidden', 'true');
        const rayTitle = document.createElement('span');
        rayTitle.className = 'mt-sb-ray-title';
        rayTitle.textContent = 'RAY';
        const rayBadge = document.createElement('span');
        rayBadge.className = 'mt-sb-ray-badge';
        rayBadge.textContent = 'AI Film Guide';
        rayTitleGrp.append(rayDot, rayTitle, rayBadge);

        const rayHeadActions = document.createElement('div');
        rayHeadActions.className = 'mt-sb-ray-header-actions';
        const rayNewBtn = document.createElement('button');
        rayNewBtn.type = 'button';
        rayNewBtn.className = 'mt-sb-ray-text-btn';
        rayNewBtn.textContent = 'New chat';
        const rayCloseBtn = document.createElement('button');
        rayCloseBtn.type = 'button';
        rayCloseBtn.className = 'mt-sb-ray-icon-btn';
        rayCloseBtn.setAttribute('aria-label', 'Close RAY and restore page');
        rayCloseBtn.title = 'Close (Esc)';
        rayCloseBtn.appendChild(icon('close', 'mt-sb-sm-svg'));
        rayHeadActions.append(rayNewBtn, rayCloseBtn);
        rayHead.append(rayTitleGrp, rayHeadActions);

        const rayMessages = document.createElement('div');
        rayMessages.className = 'mt-sb-ray-messages';
        rayMessages.setAttribute('role', 'log');
        rayMessages.setAttribute('aria-live', 'polite');

        const rayForm = document.createElement('form');
        rayForm.className = 'mt-sb-ray-composer-wrap';
        rayForm.setAttribute('autocomplete', 'off');
        const rayComposer = document.createElement('div');
        rayComposer.className = 'mt-sb-ray-composer';
        const rayInput = document.createElement('textarea');
        rayInput.className = 'mt-sb-ray-input';
        rayInput.rows = 1;
        rayInput.placeholder = 'Message RAY...';
        rayInput.setAttribute('aria-label', 'Message RAY');
        const raySendBtn = document.createElement('button');
        raySendBtn.type = 'submit';
        raySendBtn.className = 'mt-sb-ray-send-btn';
        raySendBtn.setAttribute('aria-label', 'Send message to RAY');
        raySendBtn.appendChild(icon('arrowUp', 'mt-sb-sm-svg'));
        rayComposer.append(rayInput, raySendBtn);
        const rayHint = document.createElement('div');
        rayHint.className = 'mt-sb-ray-hint';
        rayHint.textContent = 'Press Enter to send · Shift+Enter for newline · Esc to close';
        rayForm.append(rayComposer, rayHint);

        rayPanel.append(rayHead, rayMessages, rayForm);
        document.body.appendChild(rayPanel);

        let rayHistory = [];
        let raySending = false;

        const rayAutoResize = () => {
            rayInput.style.height = 'auto';
            rayInput.style.height = `${Math.min(rayInput.scrollHeight, 180)}px`;
        };

        const renderRayWelcome = () => {
            rayMessages.replaceChildren();
            const welcome = document.createElement('div');
            welcome.className = 'mt-sb-ray-welcome';

            const mark = document.createElement('div');
            mark.className = 'mt-sb-ray-welcome-mark';
            mark.setAttribute('aria-hidden', 'true');
            mark.textContent = 'R';

            const h = document.createElement('h2');
            h.className = 'mt-sb-ray-welcome-title';
            h.textContent = "Hey, I'm RAY.";

            const sub = document.createElement('p');
            sub.className = 'mt-sb-ray-welcome-sub';
            sub.textContent = 'Ask for movie recommendations, hidden gems, genres, or what to watch tonight.';

            const starters = document.createElement('div');
            starters.className = 'mt-sb-ray-starter-list';
            const prompts = [
                { label: 'Best suspense thrillers', text: 'Recommend the best suspense thrillers to watch tonight' },
                { label: 'Top Telugu picks', text: 'Suggest top-rated Telugu movies worth watching' },
                { label: 'Feel-good movie night', text: 'I want a feel-good movie to watch with friends tonight' },
            ];
            for (const p of prompts) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'mt-sb-ray-starter';
                b.textContent = p.label;
                b.addEventListener('click', () => sendRayMessage(p.text));
                starters.appendChild(b);
            }

            welcome.append(mark, h, sub, starters);
            rayMessages.appendChild(welcome);
        };

        const appendRayMsg = (role, text) => {
            rayMessages.querySelector('.mt-sb-ray-welcome')?.remove();
            const row = document.createElement('div');
            row.className = `mt-sb-ray-msg ${role}`;
            if (role === 'assistant') {
                const av = document.createElement('div');
                av.className = 'mt-sb-ray-msg-av';
                av.setAttribute('aria-hidden', 'true');
                av.textContent = 'R';
                row.appendChild(av);
            }
            const bubble = document.createElement('div');
            bubble.className = 'mt-sb-ray-msg-bubble';
            bubble.textContent = text;
            row.appendChild(bubble);
            rayMessages.appendChild(row);
            rayMessages.scrollTop = rayMessages.scrollHeight;
            return row;
        };

        const showRayTyping = () => {
            rayMessages.querySelector('.mt-sb-ray-welcome')?.remove();
            const row = document.createElement('div');
            row.className = 'mt-sb-ray-msg assistant';
            const av = document.createElement('div');
            av.className = 'mt-sb-ray-msg-av';
            av.setAttribute('aria-hidden', 'true');
            av.textContent = 'R';
            const dots = document.createElement('div');
            dots.className = 'mt-sb-ray-typing';
            dots.append(document.createElement('span'), document.createElement('span'), document.createElement('span'));
            row.append(av, dots);
            rayMessages.appendChild(row);
            rayMessages.scrollTop = rayMessages.scrollHeight;
            return row;
        };

        const openRay = () => {
            closePops();
            closeMobile();
            if (document.body.classList.contains('mt-sb-ray-open')) {
                rayInput.focus();
                return;
            }
            document.body.classList.add('mt-sb-ray-open');
            askRayBtn.setAttribute('aria-expanded', 'true');
            rayPanel.setAttribute('aria-hidden', 'false');
            setTimeout(() => rayInput.focus(), 180);
        };

        const closeRay = () => {
            if (!document.body.classList.contains('mt-sb-ray-open')) return;
            document.body.classList.remove('mt-sb-ray-open');
            askRayBtn.setAttribute('aria-expanded', 'false');
            rayPanel.setAttribute('aria-hidden', 'true');
            askRayBtn.focus();
        };

        const resetRayChat = () => {
            rayHistory = [];
            renderRayWelcome();
            rayInput.value = '';
            rayAutoResize();
            rayInput.focus();
        };

        const sendRayMessage = async (rawText) => {
            if (raySending) return;
            const text = String(rawText || '').trim();
            if (!text) return;

            openRay();
            rayHistory.push({ role: 'user', content: text });
            appendRayMsg('user', text);
            rayInput.value = '';
            rayAutoResize();

            const typingEl = showRayTyping();
            raySending = true;
            raySendBtn.disabled = true;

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
                raySending = false;
                raySendBtn.disabled = false;
                rayInput.focus();
            }
        };

        renderRayWelcome();
        askRayBtn.addEventListener('click', openRay);
        rayCloseBtn.addEventListener('click', closeRay);
        rayNewBtn.addEventListener('click', resetRayChat);
        rayInput.addEventListener('input', rayAutoResize);
        rayInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendRayMessage(rayInput.value);
            }
        });
        rayForm.addEventListener('submit', (e) => {
            e.preventDefault();
            sendRayMessage(rayInput.value);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && document.body.classList.contains('mt-sb-ray-open')) {
                closeRay();
            }
        });

        // Toggle Helpers
        const closeMobile = () => {
            document.body.classList.remove('mt-sb-mobile-open');
            backdrop.classList.remove('open');
        };
        const closePops = () => {
            searchPop.classList.remove('open');
            notifPop.classList.remove('open');
            searchBtn.setAttribute('aria-expanded', 'false');
            notifBtn.setAttribute('aria-expanded', 'false');
        };

        // Width Persistence & Minimized Icon-Rail Mode
        const isMobileQuery = window.matchMedia('(max-width: 960px)');
        const isMobileNow = () => isMobileQuery.matches;
        const MIN_W = 160;
        const MAX_W = 270;
        const DEFAULT_W = 270;

        const clearWidth = () => {
            document.body.style.removeProperty('--mt-sb-width');
        };

        const applyWidth = (px, persist = true) => {
            if (isMobileNow()) { clearWidth(); return; }
            const clamped = Math.max(MIN_W, Math.min(MAX_W, Math.round(px)));
            document.body.style.setProperty('--mt-sb-width', `${clamped}px`);
            if (persist) {
                try { localStorage.setItem('mt_sidebar_width', String(clamped)); } catch { /* ignore */ }
            }
        };

        const syncToggle = (isMini) => {
            collapseBtn.setAttribute('aria-expanded', String(!isMini));
            collapseBtn.setAttribute('aria-label', isMini ? 'Expand sidebar' : 'Minimize sidebar');
            collapseBtn.title = isMini ? 'Expand sidebar' : 'Minimize sidebar';
        };

        const setMini = (on) => {
            document.body.classList.remove('mt-sb-collapsed');
            const mini = Boolean(on);
            document.body.classList.toggle('mt-sb-mini', mini);
            try { localStorage.setItem('mt_sidebar_mini', mini ? '1' : '0'); } catch { /* ignore */ }
            syncToggle(mini);

            if (isMobileNow()) {
                clearWidth();
                return;
            }

            if (mini) {
                clearWidth();
            } else {
                // Toggle always sticks cleanly to 210px expanded width
                clearWidth();
                try { localStorage.removeItem('mt_sidebar_width'); } catch { /* ignore */ }
            }
        };

        const restoreLayout = () => {
            if (isMobileNow()) {
                clearWidth();
                document.body.classList.remove('mt-sb-collapsed');
                return;
            }
            try {
                if (localStorage.getItem('mt_sidebar_mini') === '1') {
                    setMini(true);
                } else {
                    document.body.classList.remove('mt-sb-mini', 'mt-sb-collapsed');
                    syncToggle(false);
                    clearWidth();
                    localStorage.removeItem('mt_sidebar_width');
                }
            } catch { /* ignore */ }
        };

        restoreLayout();
        if (typeof isMobileQuery.addEventListener === 'function') {
            isMobileQuery.addEventListener('change', () => {
                closeMobile();
                restoreLayout();
            });
        }

        collapseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closePops();
            if (isMobileNow()) closeMobile();
            else setMini(!document.body.classList.contains('mt-sb-mini'));
        });
        openBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (isMobileNow()) {
                const willOpen = !document.body.classList.contains('mt-sb-mobile-open');
                document.body.classList.toggle('mt-sb-mobile-open', willOpen);
                backdrop.classList.toggle('open', willOpen);
            } else {
                setMini(false);
            }
        });

        let dragging = false;
        resizer.addEventListener('pointerdown', (e) => {
            if (isMobileNow()) return;
            dragging = true;
            document.body.classList.add('mt-sb-resizing');
            resizer.setPointerCapture(e.pointerId);
            e.preventDefault();
        });
        resizer.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            if (e.clientX < 130) {
                document.body.classList.add('mt-sb-mini');
                clearWidth();
                syncToggle(true);
            } else {
                document.body.classList.remove('mt-sb-mini');
                syncToggle(false);
                applyWidth(e.clientX, true);
            }
        });
        const stopDrag = () => {
            if (!dragging) return;
            dragging = false;
            document.body.classList.remove('mt-sb-resizing');
            try {
                localStorage.setItem('mt_sidebar_mini', document.body.classList.contains('mt-sb-mini') ? '1' : '0');
            } catch { /* ignore */ }
        };
        resizer.addEventListener('pointerup', stopDrag);
        resizer.addEventListener('pointercancel', stopDrag);
        resizer.addEventListener('dblclick', () => {
            if (isMobileNow()) return;
            setMini(false);
            applyWidth(DEFAULT_W, true);
        });
        backdrop.addEventListener('click', () => { closeMobile(); closePops(); });
        aside.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { if (isMobile()) closeMobile(); }));
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { closeMobile(); closePops(); }
        });
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.mt-sb-popover') && !e.target.closest('.mt-sb-search-btn') && !e.target.closest('.mt-sb-item')) {
                closePops();
            }
        });

        let cachedMovies = [];
        let isLoggedIn = false;
        let searchTimer = null;

        // Search Behavior
        const renderSearchIdle = () => {
            sBody.replaceChildren();
            const d = document.createElement('div');
            d.className = 'mt-sb-pop-empty';
            d.textContent = 'Search films or type 2+ characters to find members.';
            sBody.appendChild(d);
        };
        renderSearchIdle();

        searchBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const open = !searchPop.classList.contains('open');
            closePops();
            searchPop.classList.toggle('open', open);
            searchBtn.setAttribute('aria-expanded', String(open));
            if (open) setTimeout(() => sInput.focus(), 50);
        });

        sInput.addEventListener('input', () => {
            const q = sInput.value.trim();
            clearTimeout(searchTimer);
            if (!q) { renderSearchIdle(); return; }
            const ql = q.toLowerCase();
            const films = cachedMovies.filter((m) =>
                String(m.title || '').toLowerCase().includes(ql) ||
                String(m.category || '').toLowerCase().includes(ql)
            ).slice(0, 5);

            searchTimer = setTimeout(async () => {
                let users = [];
                if (q.length >= 2) {
                    try {
                        const r = await fetch(`/api/users/search?query=${encodeURIComponent(q)}`);
                        if (r.ok) users = await r.json();
                    } catch { /* ignore */ }
                }
                sBody.replaceChildren();
                if (films.length === 0 && users.length === 0) {
                    const empty = document.createElement('div');
                    empty.className = 'mt-sb-pop-empty';
                    empty.textContent = `No results for "${q}".`;
                    sBody.appendChild(empty);
                    return;
                }
                if (films.length > 0) {
                    const lbl = document.createElement('div');
                    lbl.className = 'mt-sb-pop-label';
                    lbl.textContent = 'Films';
                    sBody.appendChild(lbl);
                    for (const m of films) {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = 'mt-sb-pop-item';
                        btn.addEventListener('click', () => { window.location.href = `movie.html?id=${encodeURIComponent(m.id)}`; });
                        const img = document.createElement('img');
                        img.className = 'mt-sb-pop-thumb';
                        img.src = getPosterUrl(m.poster);
                        img.alt = '';
                        img.addEventListener('error', () => { img.style.display = 'none'; }, { once: true });
                        const meta = document.createElement('div');
                        meta.className = 'mt-sb-pop-meta';
                        const t = document.createElement('div');
                        t.className = 'mt-sb-pop-title-sm';
                        t.textContent = formatTitle(m.title);
                        const s = document.createElement('div');
                        s.className = 'mt-sb-pop-sub';
                        s.textContent = CATEGORY_LABELS[String(m.category || '').toLowerCase()] || '';
                        meta.append(t, s);
                        btn.append(img, meta);
                        sBody.appendChild(btn);
                    }
                }
                if (users.length > 0) {
                    const lbl = document.createElement('div');
                    lbl.className = 'mt-sb-pop-label';
                    lbl.textContent = 'Members';
                    sBody.appendChild(lbl);
                    for (const u of users.slice(0, 5)) {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = 'mt-sb-pop-item';
                        btn.addEventListener('click', () => { window.location.href = `user-details.html?id=${encodeURIComponent(u.uid)}`; });
                        const av = document.createElement('div');
                        av.className = 'mt-sb-pop-av';
                        av.textContent = String(u.username || u.fullName || 'M').charAt(0).toUpperCase();
                        const meta = document.createElement('div');
                        meta.className = 'mt-sb-pop-meta';
                        const t = document.createElement('div');
                        t.className = 'mt-sb-pop-title-sm';
                        t.textContent = u.username || u.fullName || 'Member';
                        meta.appendChild(t);
                        btn.append(av, meta);
                        sBody.appendChild(btn);
                    }
                }
            }, 220);
        });

        // Notifications Behavior
        const loadNotifs = async () => {
            nBody.replaceChildren();
            if (!isLoggedIn) {
                const empty = document.createElement('div');
                empty.className = 'mt-sb-pop-empty';
                empty.textContent = 'Sign in to view notifications.';
                nBody.appendChild(empty);
                nMark.style.display = 'none';
                return;
            }
            try {
                const r = await fetch('/api/notifications', { credentials: 'include' });
                if (!r.ok) throw new Error('err');
                const items = await r.json();
                if (!Array.isArray(items) || items.length === 0) {
                    const empty = document.createElement('div');
                    empty.className = 'mt-sb-pop-empty';
                    empty.textContent = 'You are all caught up.';
                    nBody.appendChild(empty);
                    nMark.style.display = 'none';
                    return;
                }
                nMark.style.display = items.some((x) => !x.isRead) ? 'inline-block' : 'none';
                for (const n of items.slice(0, 12)) {
                    const row = document.createElement('button');
                    row.type = 'button';
                    row.className = `mt-sb-pop-item${n.isRead ? '' : ' unread'}`;
                    row.addEventListener('click', async () => {
                        try {
                            await fetch('/api/notifications/mark-read', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                credentials: 'include',
                                body: JSON.stringify({ id: n._id }),
                            });
                        } catch { /* ignore */ }
                        if (n.type === 'follow' && n.referenceId) {
                            window.location.href = `user-details.html?id=${encodeURIComponent(n.referenceId)}`;
                        } else if (n.referenceId) {
                            window.location.href = `review.html?movieId=${encodeURIComponent(n.referenceId)}`;
                        }
                    });
                    const meta = document.createElement('div');
                    meta.className = 'mt-sb-pop-meta';
                    const t = document.createElement('div');
                    t.className = 'mt-sb-pop-title-sm';
                    t.textContent = n.message || 'Activity update';
                    meta.appendChild(t);
                    row.appendChild(meta);
                    nBody.appendChild(row);
                }
            } catch {
                const empty = document.createElement('div');
                empty.className = 'mt-sb-pop-empty';
                empty.textContent = 'Could not load notifications.';
                nBody.appendChild(empty);
            }
        };

        notifBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const open = !notifPop.classList.contains('open');
            closePops();
            notifPop.classList.toggle('open', open);
            notifBtn.setAttribute('aria-expanded', String(open));
            if (open) loadNotifs();
        });

        nMark.addEventListener('click', async () => {
            try {
                await fetch('/api/notifications/mark-read', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                });
                notifBadge.classList.remove('active');
                loadNotifs();
            } catch { /* ignore */ }
        });

        // Hydrate Auth + Movies concurrently
        Promise.all([
            fetch('/api/auth/me?lite=true&_t=' + Date.now(), { cache: 'no-store', credentials: 'include' })
                .then((r) => (r.ok ? r.json() : null)).catch(() => null),
            fetch('/api/movies').then((r) => (r.ok ? r.json() : [])).catch(() => []),
        ]).then(([user, movies]) => {
            if (user && user.uid) {
                isLoggedIn = true;
                loginBtn.style.display = 'none';
                profCard.style.display = 'flex';
                const first = String(user.fullName || 'Member').trim().split(' ')[0];
                profName.textContent = first;
                profSub.textContent = user.email || user.phone || 'Open profile';
                profId.title = user.email ? `${user.fullName || first} (${user.email})` : 'Open Profile';
                profAv.replaceChildren();
                const pic = safeUrl(user.picture);
                if (pic) {
                    const img = document.createElement('img');
                    img.src = pic;
                    img.alt = '';
                    img.className = 'mt-sb-avatar';
                    img.addEventListener('error', () => {
                        img.remove();
                        profAv.textContent = first.charAt(0).toUpperCase();
                    }, { once: true });
                    profAv.appendChild(img);
                } else {
                    profAv.textContent = first.charAt(0).toUpperCase();
                }
                if (user.isAdmin) adminBtn.style.display = 'flex';

                fetch('/api/notifications/unread-count', { credentials: 'include' })
                    .then((r) => (r.ok ? r.json() : null))
                    .then((d) => {
                        const c = Number(d && d.count) || 0;
                        if (c > 0) {
                            notifBadge.textContent = c > 99 ? '99+' : String(c);
                            notifBadge.classList.add('active');
                        }
                    }).catch(() => {});
            }

            if (Array.isArray(movies) && movies.length > 0) {
                cachedMovies = movies;
                trList.replaceChildren();
                movies.slice(0, 7).forEach((m) => {
                    const a = document.createElement('a');
                    a.href = `movie.html?id=${encodeURIComponent(m.id)}`;
                    a.className = 'mt-sb-link';
                    a.textContent = formatTitle(m.title);
                    a.title = formatTitle(m.title);
                    trList.appendChild(a);
                });
                trSec.style.display = 'flex';
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSidebar);
    } else {
        initSidebar();
    }

    document.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('[data-mt-back-top]') : null;
        if (!btn) return;
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
})();
