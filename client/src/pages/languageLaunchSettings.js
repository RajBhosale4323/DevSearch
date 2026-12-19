export const LAUNCH_SPEED_KEY = 'devsearch_launch_speed_v1';
export const DEFAULT_LAUNCH_SPEED = 'none';
export const LAUNCH_EXIT_DURATION = 160;
export const LAUNCH_SPEEDS = [
    { value: 'none', label: 'No animation', description: 'Opens immediately', duration: 0 },
    { value: '2x', label: '2x', description: '230 ms', duration: 230 },
    { value: '1x', label: '1x', description: '460 ms', duration: 460 },
    { value: '0.75x', label: '0.75x', description: '613 ms', duration: 613 },
    { value: '0.5x', label: '0.5x', description: '920 ms', duration: 920 },
    { value: '0.25x', label: '0.25x', description: '1840 ms', duration: 1840 },
];
const VALID_VALUES = new Set(LAUNCH_SPEEDS.map(({ value }) => value));
const LEGACY_VALUES = new Map([[300, '2x'], [460, '1x'], [700, '0.75x']]);

export function readLaunchSpeed(storage) {
    try {
        const source = storage === undefined ? globalThis.localStorage : storage;
        const stored = source?.getItem(LAUNCH_SPEED_KEY);
        if (VALID_VALUES.has(stored)) return stored;
        const legacy = LEGACY_VALUES.get(Number(stored));
        return legacy || DEFAULT_LAUNCH_SPEED;
    } catch {
        return DEFAULT_LAUNCH_SPEED;
    }
}

export function writeLaunchSpeed(value, storage) {
    if (!VALID_VALUES.has(value)) return false;
    try {
        const source = storage === undefined ? globalThis.localStorage : storage;
        source?.setItem(LAUNCH_SPEED_KEY, value);
        return true;
    } catch { return false; }
}

export function getLaunchDuration(value) {
    return LAUNCH_SPEEDS.find(({ value: option }) => option === value)?.duration ?? 460;
}

export function shouldSkipLaunchAnimation(value, reducedMotion = false) {
    return reducedMotion || getLaunchDuration(value) === 0;
}
