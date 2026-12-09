const OpenAI = require('openai');

let client;

function createChatCompletion(prompt) {
    const apiKey = process.env.OPENAI_API_KEY;
    const model = process.env.BOTHOSTING_AI_MODEL;

    if (!apiKey) throw new Error('OPENAI_API_KEY is not configured.');
    if (!model) throw new Error('BOTHOSTING_AI_MODEL is not configured.');

    if (!client) {
        client = new OpenAI({
            apiKey,
            timeout: 45000,
            maxRetries: 1
        });
    }

    return client.chat.completions.create({
        model,
        messages: [{ role: 'user', content: prompt }]
    });
}

module.exports = { createChatCompletion };
