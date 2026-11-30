// LEARNING NOTE: MODEL ADAPTER
// A shared adapter isolates the AI provider from application logic.
// Local Ollama requests do not require paid API credentials.

const BASE_URL = 'http://127.0.0.1:11434';

async function request(endpoint, body, timeout = 60000) {
    const response = await fetch(BASE_URL + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout)
    });

    if (!response.ok) {
        throw new Error(`Local AI provider HTTP ${response.status}`);
    }

    return response.json();
}

async function chat(messages, tools, model =
    process.env.CONCIERGE_MODEL || 'qwen3:4b') {
    return request('/api/chat', {
        model,
        messages: messages.map(message =>
            message.role === 'system'
                ? {
                    ...message,
                    content: message.content +
                        (model === 'qwen3:4b' ? '\n/no_think' : '')
                }
                : message
        ),
        ...(tools ? { tools } : {}),
        stream: false,
        keep_alive: '30m',
        think: false,
        options: {
            temperature: 0.1,
            num_ctx: 4096,
            num_predict: model === 'qwen3:4b' ? 1024 : 512
        }
    });
}

module.exports = { request, chat };
