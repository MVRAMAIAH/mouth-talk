// routes/chat.js — AI Chat proxy to OpenRouter
const express = require('express');
const router = express.Router();

// POST /api/chat — Send a message to the AI model via OpenRouter
router.post('/', async (req, res) => {
    try {
        const { message, messages } = req.body;

        // Support both old format { message: string } and new format { messages: array }
        let chatMessages = [];
        if (messages && Array.isArray(messages) && messages.length > 0) {
            chatMessages = messages;
        } else if (message && typeof message === 'string' && message.trim().length > 0) {
            chatMessages = [
                {
                    role: 'user',
                    content: message.trim()
                }
            ];
        } else {
            return res.status(400).json({ error: 'Message or messages array is required.' });
        }

        const apiKey = process.env.OPENROUTER_API_KEY;
        const model = process.env.OPENROUTER_MODEL || '~openai/gpt-latest';

        if (!apiKey || apiKey === 'your_openrouter_api_key_here') {
            console.error('[Chat] OPENROUTER_API_KEY is not configured.');
            return res.status(500).json({ error: 'AI service is not configured. Please set OPENROUTER_API_KEY in .env.' });
        }

        // Forward the request to OpenRouter
        const openRouterRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://mtalk.onrender.com',
                'X-OpenRouter-Title': 'MTALK'
            },
            body: JSON.stringify({
                model: model,
                max_tokens: 1024,
                messages: chatMessages
            })
        });

        // Handle non-OK responses from OpenRouter
        if (!openRouterRes.ok) {
            const errorBody = await openRouterRes.text();
            console.error(`[Chat] OpenRouter error ${openRouterRes.status}:`, errorBody);

            const statusMessages = {
                401: 'Authentication failed. Please check your OpenRouter API key.',
                402: 'Insufficient credits on OpenRouter. Please add credits at https://openrouter.ai/settings/credits.',
                429: 'Rate limit exceeded. Please wait a moment and try again.',
            };

            return res.status(502).json({
                error: statusMessages[openRouterRes.status] || 'AI service returned an error. Please try again later.',
                details: openRouterRes.status
            });
        }

        const data = await openRouterRes.json();

        // Extract the assistant's reply
        const reply = data?.choices?.[0]?.message?.content;

        if (!reply) {
            console.error('[Chat] Unexpected OpenRouter response structure:', JSON.stringify(data));
            return res.status(502).json({ error: 'Received an unexpected response from the AI service.' });
        }

        res.json({ reply });

    } catch (err) {
        console.error('[Chat] Internal error:', err.message);
        res.status(500).json({ error: 'Internal server error. Please try again.' });
    }
});

module.exports = router;
