import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LAUNCH_SPEED, LAUNCH_EXIT_DURATION, LAUNCH_SPEEDS, getLaunchDuration, readLaunchSpeed, shouldSkipLaunchAnimation, writeLaunchSpeed } from './languageLaunchSettings.js';

function memoryStorage(initial = null) {
    let value = initial;
    return { getItem: () => value, setItem: (_key, next) => { value = next; }, value: () => value };
}

describe('language launch settings', () => {
    it('provides all supported choices with exact durations', () => {
        assert.deepEqual(LAUNCH_SPEEDS.map(({ value, duration }) => [value, duration]), [['none', 0], ['2x', 230], ['1x', 460], ['0.75x', 613], ['0.5x', 920], ['0.25x', 1840]]);
    });
    it('persists and reloads every choice', () => {
        for (const { value } of LAUNCH_SPEEDS) { const storage = memoryStorage(); assert.equal(writeLaunchSpeed(value, storage), true); assert.equal(readLaunchSpeed(storage), value); }
    });
    it('falls back for invalid values and maps legacy values', () => {
        assert.equal(readLaunchSpeed(memoryStorage('wat')), DEFAULT_LAUNCH_SPEED);
        assert.deepEqual([300, 460, 700].map((n) => readLaunchSpeed(memoryStorage(String(n)))), ['2x', '1x', '0.75x']);
    });
    it('survives storage failures and invalid writes', () => {
        const broken = { getItem() { throw Error(); }, setItem() { throw Error(); } };
        assert.equal(readLaunchSpeed(broken), DEFAULT_LAUNCH_SPEED);
        assert.equal(writeLaunchSpeed('bad', broken), false);
        assert.equal(writeLaunchSpeed('1x', broken), false);
    });
    it('uses immediate navigation for no animation and exact timers otherwise', () => {
        assert.equal(getLaunchDuration('none'), 0);
        assert.equal(getLaunchDuration('2x'), 230);
        assert.equal(getLaunchDuration('1x'), 460);
        assert.equal(getLaunchDuration('0.75x'), 613);
        assert.equal(getLaunchDuration('0.5x'), 920);
        assert.equal(getLaunchDuration('0.25x'), 1840);
    });
    it('keeps the exit phase brief and separate from the selected opening duration', () => {
        assert.equal(LAUNCH_EXIT_DURATION, 160);
        assert.equal(getLaunchDuration('1x') + LAUNCH_EXIT_DURATION, 620);
    });
    it('skips the opening overlay for no-animation and reduced-motion preferences', () => {
        assert.equal(shouldSkipLaunchAnimation('none'), true);
        assert.equal(shouldSkipLaunchAnimation('1x', true), true);
        assert.equal(LAUNCH_SPEEDS.filter(({ value }) => !shouldSkipLaunchAnimation(value)).length, 5);
    });
});
