import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize, settings, apply, save, preferences } from '../preferences.js';
import { presetSpeed, motionPresets } from './motionPresets.js';

test('existing motion, notebook and opening-speed choices survive the new picker', () => {
    const previous = normalize({ motion: 'Off', ink: 'Berry', batch: '60' });
    assert.equal(previous.motion, 'Off');
    assert.equal(previous.batch, '60');
    assert.equal(previous.ink, 'Berry');
    assert.equal(previous.turn, 'Page turn');
    assert.equal(normalize({ turn: 'unrecognized' }).turn, 'Page turn');
    assert.equal(presetSpeed('none'), '2x');
    assert.equal(presetSpeed('0.5x'), '0.5x');
    assert.equal(normalize().motion, 'System');
    assert.deepEqual(settings.turn.slice(1), motionPresets.map(p => p.label));
});

test('each selectable style has a distinct CSS effect and uses only composite properties', () => {
    const css = readFileSync(new URL('../motion.css', import.meta.url), 'utf8');
    assert.ok(motionPresets.length >= 12);
    assert.equal(new Set(motionPresets.map(p => p.effect)).size, motionPresets.length);
    for (const { effect } of motionPresets) {
        const block = css.split(`@keyframes ${effect} {`)[1]?.split(/\n\}/)[0];
        assert.ok(block, effect);
        assert.doesNotMatch(block, /\b(?:height|width|margin|top|left|filter|background|box-shadow)\s*:/);
    }
    assert.doesNotMatch(css, /animation\s*:[^;]*(?:infinite|settle-tape)/);
    assert.match(css, /prefers-reduced-motion: reduce/);
});

test('settings apply immediately, persist only known options and recover if storage is blocked', t => {
    const dataset = {};
    let saved;
    globalThis.document = { documentElement: { dataset } };
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        setItem(_, data) { saved = JSON.parse(data); },
    } });
    t.after(() => {
        delete globalThis.document;
        if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
        else delete globalThis.localStorage;
    });
    for (const { label, effect } of motionPresets) {
        assert.ok(save({ turn: label, hover: 'Tilt', accent: 'Marker', unsafe: 'anything' }));
        assert.equal(saved.turn, label);
        assert.equal(saved.unsafe, undefined);
        assert.equal(dataset.effect, effect);
        assert.equal(dataset.hover, 'Tilt');
        assert.equal(dataset.accent, 'Marker');
    }
    globalThis.localStorage.setItem = () => { throw Error('private window'); };
    assert.equal(save({ motion: 'Off' }), false);
    assert.equal(dataset.motion, 'Off');
    apply(normalize());
    assert.deepEqual(preferences(), normalize());
});
