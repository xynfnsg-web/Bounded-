const assert = require('node:assert/strict');
const test = require('node:test');
const pingSystem = require('./pingSystem');

const waitForNextTick = () => new Promise(resolve => setTimeout(resolve, 10));

test('a session sends one ping, reports its count, and can be stopped by the recipient', async () => {
    const sent = [];
    const channel = {
        send: async payload => {
            sent.push(payload);
            return {};
        }
    };

    const started = pingSystem.startSession({
        guildId: 'test-guild-one',
        targetUserId: 'test-target-one',
        starterUserId: 'test-starter-one',
        channel,
        intervalMinutes: 60
    });

    assert.equal(started.ok, true);
    await waitForNextTick();
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].allowedMentions, { parse: [], users: ['test-target-one'] });

    const [status] = pingSystem.getSessionsForUser('test-guild-one', 'test-target-one');
    assert.equal(status.status, 'active');
    assert.equal(status.pingCount, 1);

    const stopped = pingSystem.stopSessionsForUser('test-guild-one', 'test-target-one');
    assert.equal(stopped.length, 1);
    assert.equal(stopped[0].status, 'stopped');
});

test('a second active session for the same target is rejected', () => {
    const channel = { send: async () => ({}) };
    const first = pingSystem.startSession({
        guildId: 'test-guild-two',
        targetUserId: 'test-target-two',
        starterUserId: 'test-starter-two',
        channel,
        intervalMinutes: 60
    });
    const duplicate = pingSystem.startSession({
        guildId: 'test-guild-two',
        targetUserId: 'test-target-two',
        starterUserId: 'another-starter',
        channel,
        intervalMinutes: 60
    });

    assert.equal(first.ok, true);
    assert.deepEqual(duplicate, { ok: false, reason: 'target_active' });
    pingSystem.stopSessionsForUser('test-guild-two', 'test-starter-two');
});

test('intervals outside the configured safe range are rejected', () => {
    const result = pingSystem.startSession({
        guildId: 'test-guild-three',
        targetUserId: 'test-target-three',
        starterUserId: 'test-starter-three',
        channel: { send: async () => ({}) },
        intervalMinutes: 1
    });

    assert.deepEqual(result, { ok: false, reason: 'invalid_interval' });
});

test('stopping immediately prevents the scheduled first ping', async () => {
    let sendCount = 0;
    const started = pingSystem.startSession({
        guildId: 'test-guild-four',
        targetUserId: 'test-target-four',
        starterUserId: 'test-starter-four',
        channel: {
            send: async () => {
                sendCount += 1;
                return {};
            }
        },
        intervalMinutes: 60
    });

    assert.equal(started.ok, true);
    pingSystem.stopSessionsForUser('test-guild-four', 'test-starter-four');
    await waitForNextTick();

    assert.equal(sendCount, 0);
    const [status] = pingSystem.getSessionsForUser('test-guild-four', 'test-starter-four');
    assert.equal(status.status, 'stopped');
});
