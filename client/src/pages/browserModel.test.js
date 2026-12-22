import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateGuidance, modelAvailability, modelEnabled, setModelEnabled } from './browserModel.js';

function setup(t, status = 'available') {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const store = new Map();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: key => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key),
    } });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, 'localStorage', original);
        else delete globalThis.localStorage;
    });
    const controller = new AbortController();
    const session = { prompt: t.mock.fn(async () => '<script>plain text</script>'), destroy: t.mock.fn() };
    const api = { availability: t.mock.fn(async () => status), create: t.mock.fn(async () => session) };
    const run = (options = {}) => generateGuidance('private input', { signal: controller.signal, ...options }, api);
    return { store, controller, session, api, run };
}

test('off by default; disabled and blank inputs never touch the model', async t => {
    const { run, api, controller, store } = setup(t);
    assert.equal(modelEnabled(), false);
    assert.equal((await run()).status, 'off');
    assert.equal(setModelEnabled(true), true);
    await generateGuidance('  ', { signal: controller.signal }, api);
    setModelEnabled(false);
    assert.equal(store.size, 0);
    assert.equal(api.availability.mock.callCount(), 0);
    assert.equal(api.create.mock.callCount(), 0);
});

test('missing, blocked and unknown APIs fail closed', async t => {
    const { api, run } = setup(t, 'unknown');
    setModelEnabled(true);
    assert.equal(await modelAvailability(null), 'unsupported');
    assert.equal(await modelAvailability({ availability() {} }), 'unsupported');
    assert.equal((await run({ allowDownload: true })).status, 'unavailable');
    api.availability = async () => { throw new Error('blocked'); };
    assert.equal((await run()).status, 'unavailable');
    assert.equal(api.create.mock.callCount(), 0);
});

for (const status of ['downloadable', 'downloading']) {
    test(`${status}: require explicit consent and report progress`, async t => {
        const { api, run, session, controller, store } = setup(t, status);
        setModelEnabled(true);
        assert.equal((await run()).status, status);
        assert.equal(api.create.mock.callCount(), 0);
        const updates = [];
        api.create = async ({ monitor, signal }) => {
            assert.equal(signal, controller.signal);
            const target = new EventTarget();
            monitor(target);
            target.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded: 0.4 }));
            return session;
        };
        const result = await run({ allowDownload: true, onStatus: message => updates.push(message) });
        assert.match(updates[0], /40%/);
        assert.equal(result.text, '<script>plain text</script>');
        assert.deepEqual(session.prompt.mock.calls[0].arguments, ['private input', { signal: controller.signal }]);
        assert.equal(session.destroy.mock.callCount(), 1);
        assert.deepEqual([...store.values()], ['on']);
    });
}

test('available model: discard a late response after cancellation and destroy the session', async t => {
    const { run, controller, session } = setup(t);
    setModelEnabled(true);
    session.prompt = async () => { controller.abort(); return 'stale'; };
    await assert.rejects(run(), { name: 'AbortError' });
    assert.equal(session.destroy.mock.callCount(), 1);
});

test('cancel during creation prevents prompting even if creation resolves', async t => {
    const { run, controller, session, api } = setup(t);
    setModelEnabled(true);
    api.create = async () => { controller.abort(); return session; };
    await assert.rejects(run(), { name: 'AbortError' });
    assert.equal(session.prompt.mock.callCount(), 0);
    assert.equal(session.destroy.mock.callCount(), 1);
});

test('failed prompts release the model without a retry', async t => {
    const { run, session, api } = setup(t);
    setModelEnabled(true);
    session.prompt = async () => { throw new Error('failed'); };
    await assert.rejects(run(), /failed/);
    assert.equal(api.create.mock.callCount(), 1);
    assert.equal(session.destroy.mock.callCount(), 1);
});
