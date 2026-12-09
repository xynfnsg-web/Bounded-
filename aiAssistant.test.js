const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const { createChatCompletion } = require('./aiAssistant');

const originalApiKey = process.env.OPENAI_API_KEY;
const originalModel = process.env.BOTHOSTING_AI_MODEL;

after(() => {
    if (originalApiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalApiKey;

    if (originalModel === undefined) delete process.env.BOTHOSTING_AI_MODEL;
    else process.env.BOTHOSTING_AI_MODEL = originalModel;
});

test('requires an OpenAI API key', () => {
    delete process.env.OPENAI_API_KEY;
    process.env.BOTHOSTING_AI_MODEL = 'test-model';

    assert.throws(() => createChatCompletion('Hello'), /OPENAI_API_KEY is not configured/);
});

test('requires a configured model', () => {
    process.env.OPENAI_API_KEY = 'test-key';
    delete process.env.BOTHOSTING_AI_MODEL;

    assert.throws(() => createChatCompletion('Hello'), /BOTHOSTING_AI_MODEL is not configured/);
});
