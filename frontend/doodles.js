// Hand-drawn SVG doodles with imperfect, organic coordinates
const DOODLES = {
    star: `<svg viewBox="0 0 100 100" class="doodle-svg" style="transform: rotate(\${randomRotation()}deg);">
        <path d="M 50 10 L 62 38 L 92 40 L 68 58 L 76 88 L 50 70 L 24 88 L 32 58 L 8 40 L 38 38 Z" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`,
    
    lightbulb: `<svg viewBox="0 0 100 100" class="doodle-svg">
        <!-- Bulb outline -->
        <path d="M 50 20 C 30 20, 25 45, 35 60 C 40 68, 40 75, 42 80 L 58 80 C 60 75, 60 68, 65 60 C 75 45, 70 20, 50 20 Z" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
        <!-- Base threads -->
        <path d="M 42 80 L 58 80 M 44 85 L 56 85 M 46 90 L 54 90" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="3" stroke-linecap="round" />
        <!-- Filament -->
        <path d="M 45 60 L 48 45 L 52 45 L 55 60" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="2.5" stroke-linecap="round" />
        <!-- Glowing rays -->
        <path d="M 50 10 L 50 5 M 20 35 L 14 31 M 80 35 L 86 31 M 22 60 L 15 63 M 78 60 L 85 63" 
              fill="none" stroke="var(--yellow-highlighter)" stroke-width="3" stroke-linecap="round" />
    </svg>`,

    arrow_right: `<svg viewBox="0 0 100 50" class="doodle-svg">
        <path d="M 10 25 C 30 22, 50 27, 85 24 M 65 10 C 72 17, 82 23, 88 25 C 80 27, 72 35, 68 42" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`,

    arrow_curved: `<svg viewBox="0 0 100 100" class="doodle-svg">
        <path d="M 20 20 C 50 10, 80 30, 75 70 M 60 60 C 65 68, 70 78, 73 83 C 76 75, 84 66, 92 62" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`,

    checkmark: `<svg viewBox="0 0 100 100" class="doodle-svg">
        <path d="M 20 55 C 28 62, 35 72, 42 82 C 55 58, 68 35, 85 15" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`,

    smiley: `<svg viewBox="0 0 100 100" class="doodle-svg" style="transform: rotate(\${randomRotation()}deg);">
        <!-- Face Outline -->
        <path d="M 50 10 C 28 10, 10 28, 10 50 C 10 72, 28 90, 50 90 C 72 90, 90 72, 90 50 C 90 28, 72 10, 50 10 Z" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="3" stroke-linecap="round" />
        <!-- Eyes -->
        <circle cx="38" cy="40" r="4" fill="var(--blue-doodle)" />
        <circle cx="62" cy="40" r="4" fill="var(--blue-doodle)" />
        <!-- Smile -->
        <path d="M 32 60 C 40 72, 60 72, 68 60" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="3.5" stroke-linecap="round" />
    </svg>`,

    circle_highlight: `<svg viewBox="0 0 120 120" class="doodle-absolute">
        <path d="M 60 10 C 90 8, 112 30, 110 60 C 108 90, 85 112, 55 110 C 25 108, 8 85, 12 55 C 15 25, 40 8, 70 12 C 85 15, 105 32, 102 52" 
              fill="none" stroke="var(--red-marker)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="350" stroke-dashoffset="0" />
    </svg>`,

    box_highlight: `<svg viewBox="0 0 120 80" class="doodle-absolute" preserveAspectRatio="none">
        <path d="M 5 8 C 35 5, 75 8, 112 6 C 115 25, 112 55, 114 74 C 80 77, 45 73, 8 76 C 5 55, 7 30, 6 12 M 2 10 C 40 7, 80 10, 118 7" 
              fill="none" stroke="var(--red-marker)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`,

    underline_wavy: `<svg viewBox="0 0 200 20" class="doodle-underline" preserveAspectRatio="none">
        <path d="M 5 10 Q 30 18, 55 8 T 105 12 T 155 8 T 195 12" 
              fill="none" stroke="var(--red-marker)" stroke-width="3" stroke-linecap="round" />
    </svg>`,

    underline_double: `<svg viewBox="0 0 200 20" class="doodle-underline" preserveAspectRatio="none">
        <path d="M 5 5 C 60 3, 120 7, 195 4 M 8 12 C 65 10, 130 14, 192 11" 
              fill="none" stroke="var(--red-marker)" stroke-width="2.2" stroke-linecap="round" />
    </svg>`,

    book: `<svg viewBox="0 0 100 100" class="doodle-svg">
        <path d="M 50 85 C 35 78, 15 80, 10 82 L 10 25 C 15 23, 35 21, 50 30 C 65 21, 85 23, 90 25 L 90 82 C 85 80, 65 78, 50 85 Z" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M 50 30 L 50 85" fill="none" stroke="var(--blue-doodle)" stroke-width="3.5" />
        <!-- Pages lines -->
        <path d="M 18 38 C 28 36, 40 37, 44 40 M 18 50 C 28 48, 40 49, 44 52 M 18 62 C 28 60, 40 61, 44 64" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="2" stroke-linecap="round" />
        <path d="M 82 38 C 72 36, 60 37, 56 40 M 82 50 C 72 48, 60 49, 56 52 M 82 62 C 72 60, 60 61, 56 64" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="2" stroke-linecap="round" />
    </svg>`,

    warning: `<svg viewBox="0 0 100 100" class="doodle-svg">
        <!-- Triangle -->
        <path d="M 50 12 L 88 82 C 90 85, 87 88, 83 88 L 17 88 C 13 88, 10 85, 12 82 Z" 
              fill="none" stroke="var(--red-marker)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
        <!-- Exclamation -->
        <path d="M 50 35 L 50 62" fill="none" stroke="var(--red-marker)" stroke-width="5" stroke-linecap="round" />
        <circle cx="50" cy="74" r="3.5" fill="var(--red-marker)" />
    </svg>`,

    heart: `<svg viewBox="0 0 100 100" class="doodle-svg">
        <path d="M 50 85 C 45 78, 10 50, 10 32 C 10 18, 25 10, 38 20 C 44 25, 48 30, 50 32 C 52 30, 56 25, 62 20 C 75 10, 90 18, 90 32 C 90 50, 55 78, 50 85 Z" 
              fill="none" stroke="var(--blue-doodle)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`
};

function randomRotation() {
    return (Math.random() * 12 - 6).toFixed(1); // -6deg to +6deg
}

// Get a random doodle SVG string
function getRandomDoodle() {
    const pool = ['star', 'lightbulb', 'checkmark', 'smiley', 'book', 'heart'];
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return DOODLES[chosen];
}

// Get specific doodle
function getDoodle(name) {
    return DOODLES[name] || '';
}

// Render a doodle wrapped in absolute positioning
function renderDoodleWrapper(name, style = {}) {
    const svgStr = getDoodle(name);
    if (!svgStr) return '';
    
    const styleStr = Object.entries(style)
        .map(([k, v]) => `${k}:${v}`)
        .join(';');
        
    return `<div class="margin-doodle-container" style="${styleStr}">${svgStr}</div>`;
}
