/* ai-chat.js — MTALK AI Chat Widget
   Self-contained IIFE that injects a floating AI chat button + panel.
   Sends messages to POST /api/chat (backend proxy to OpenRouter). */
(function () {
    'use strict';

    // ─── State ─────────────────────────────────────
    let isOpen = false;
    let isSending = false;
    let conversationHistory = []; // Tracks the current chat history

    // ─── DOM Refs (set after inject) ───────────────
    let toggleBtn, panel, messagesEl, inputEl, sendBtn, newChatBtn;

    // ─── Inject HTML ───────────────────────────────
    function inject() {
        // Toggle button
        toggleBtn = document.createElement('button');
        toggleBtn.className = 'ai-chat-toggle';
        toggleBtn.setAttribute('aria-label', 'Open AI Chat');
        toggleBtn.innerHTML = `
            <span class="ai-chat-icon-open">💬</span>
            <span class="ai-chat-icon-close">✕</span>
        `;

        // Chat panel
        panel = document.createElement('div');
        panel.className = 'ai-chat-panel';
        panel.innerHTML = `
            <div class="ai-chat-header">
                <div class="ai-chat-header-dot"></div>
                <div class="ai-chat-header-title">MTALK AI</div>
                <div class="ai-chat-header-model" style="margin-right: 10px;">GPT Latest</div>
                <button id="aiChatNew" style="background:none;border:none;color:var(--mt-text-muted);cursor:pointer;font-size:12px;text-decoration:underline;">New Chat</button>
            </div>
            <div class="ai-chat-messages" id="aiChatMessages">
                <div class="ai-chat-welcome">
                    <span class="ai-chat-welcome-icon">🎬</span>
                    Hey there! I'm <strong>MTALK AI</strong>.<br>
                    Ask me anything about movies, reviews, or recommendations.
                </div>
            </div>
            <div class="ai-chat-input-area">
                <input type="text" class="ai-chat-input" id="aiChatInput"
                       placeholder="Ask about movies..." autocomplete="off">
                <button class="ai-chat-send" id="aiChatSend" aria-label="Send message">➤</button>
            </div>
        `;

        document.body.appendChild(panel);
        document.body.appendChild(toggleBtn);

        // Cache refs
        messagesEl = document.getElementById('aiChatMessages');
        inputEl = document.getElementById('aiChatInput');
        sendBtn = document.getElementById('aiChatSend');
        newChatBtn = document.getElementById('aiChatNew');

        // ─── Event Listeners ───────────────────────
        toggleBtn.addEventListener('click', togglePanel);
        sendBtn.addEventListener('click', handleSend);
        newChatBtn.addEventListener('click', startNewChat);
        inputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
            }
        });
    }

    // ─── Toggle Panel ──────────────────────────────
    function togglePanel() {
        isOpen = !isOpen;
        panel.classList.toggle('active', isOpen);
        toggleBtn.classList.toggle('active', isOpen);
        toggleBtn.setAttribute('aria-label', isOpen ? 'Close AI Chat' : 'Open AI Chat');
        if (isOpen) {
            inputEl.focus();
        }
    }

    // ─── Start New Chat ────────────────────────────
    function startNewChat() {
        conversationHistory = [];
        messagesEl.innerHTML = `
            <div class="ai-chat-welcome">
                <span class="ai-chat-welcome-icon">🎬</span>
                Hey there! I'm <strong>MTALK AI</strong>.<br>
                Ask me anything about movies, reviews, or recommendations.
            </div>
        `;
        inputEl.value = '';
        inputEl.focus();
    }

    // ─── Send Message ──────────────────────────────
    async function handleSend() {
        if (isSending) return;

        const text = inputEl.value.trim();
        if (!text) return;

        // Clear the welcome message on first send
        const welcome = messagesEl.querySelector('.ai-chat-welcome');
        if (welcome) welcome.remove();

        // Add to history and UI
        conversationHistory.push({ role: 'user', content: text });
        appendMessage('user', text);
        
        inputEl.value = '';
        inputEl.focus();

        // Show loading indicator
        const loadingEl = showLoading();

        isSending = true;
        sendBtn.disabled = true;

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: conversationHistory })
            });

            const data = await res.json();

            // Remove loading
            loadingEl.remove();

            if (!res.ok || data.error) {
                appendMessage('error', data.error || 'Something went wrong. Please try again.');
                // Remove the failed message from history so user can try again without it messing up context?
                // Or leave it. Let's leave it for now, or maybe pop it if we want strict sync.
            } else {
                conversationHistory.push({ role: 'assistant', content: data.reply });
                appendMessage('assistant', data.reply);
            }
        } catch (err) {
            loadingEl.remove();
            console.error('[AI Chat] Fetch error:', err);
            appendMessage('error', 'Network error. Please check your connection and try again.');
        } finally {
            isSending = false;
            sendBtn.disabled = false;
        }
    }

    // ─── Helpers ────────────────────────────────────
    function appendMessage(role, text) {
        const msg = document.createElement('div');
        msg.className = `ai-chat-msg ${role}`;
        msg.textContent = text;
        messagesEl.appendChild(msg);
        messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function showLoading() {
        const loading = document.createElement('div');
        loading.className = 'ai-chat-loading';
        loading.innerHTML = '<span></span><span></span><span></span>';
        messagesEl.appendChild(loading);
        messagesEl.scrollTop = messagesEl.scrollHeight;
        return loading;
    }

    // ─── Init ───────────────────────────────────────
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inject);
    } else {
        inject();
    }
})();
