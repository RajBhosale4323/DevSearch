// The miniature paths show the character of each movement, even with motion off.
export const motionPresets = [
    { label: 'Page turn', effect: 'turn', path: 'M3 5l7 2v13l-7-2zM10 7l10-3v14l-10 2' },
    { label: 'Float', effect: 'float', path: 'M3 16c4-12 6-12 10-5s6 4 8-3M5 20l4-1' },
    { label: 'Spring', effect: 'spring', path: 'M2 18Q7 -6 12 18Q15 6 18 18Q20 13 22 18' },
    { label: 'Flip', effect: 'flip', path: 'M5 8h14l-3 8H8zM3 5Q12 0 21 5M3 19q9 5 18 0' },
    { label: 'Stamp', effect: 'stamp', path: 'M5 15h14v3H5zM7 15l4-6a3 3 0 1 1 2 0l4 6M4 21h16' },
    { label: 'Swing', effect: 'swing', path: 'M12 3L5 15m7-12 6 12M3 17q9 7 18 0M10 3h4' },
    { label: 'Slide', effect: 'slide', path: 'M2 9h6m-4 6h4m-2-3h15m-5-5 5 5-5 5' },
    { label: 'Unfold', effect: 'unfold', path: 'M3 6l6-2 6 3 6-2v13l-6 2-6-3-6 2zM9 4v13m6-10v13' },
    { label: 'Orbit', effect: 'orbit', path: 'M14 10a3 3 0 1 1-4 4 3 3 0 0 1 4-4M4 19C-4 15 17-1 21 6S9 23 4 19Z' },
    { label: 'Swoop', effect: 'swoop', path: 'M2 7c11 20 12-4 19-2m-6 1 6-1-1 6' },
    { label: 'Zoom', effect: 'zoom', path: 'M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6M9 9h6v6H9z' },
    { label: 'Ink fade', effect: 'fade', path: 'M3 11v2m4-5v8m5-11v14m5-12v10m4-7v4' },
];

// Choosing a style explicitly enables a short entrance. Until then the old
// immediate opening default and all saved speeds are respected.
export const presetSpeed = speed => speed === 'none' ? '2x' : speed;
