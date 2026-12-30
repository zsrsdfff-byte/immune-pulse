// IMMUNE PULSE v5.0 — Unified Minimalist Vector SVG Icon System
// Crisp thin-stroke (1.8px) icons replacing inconsistent system emojis.

const wrap = (body, cls = 'svg-ico') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  heart: wrap('<path d="M12 20.5s-7.5-4.7-9.3-9C1.2 7.9 3.6 4.5 7.2 4.5c2 0 3.7 1.1 4.8 2.7 1.1-1.6 2.8-2.7 4.8-2.7 3.6 0 6 3.4 4.5 7-1.8 4.3-9.3 9-9.3 9z"/>'),
  kill: wrap('<circle cx="12" cy="12" r="5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>'),
  soundOn: wrap('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  soundOff: wrap('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M21 9l-6 6M15 9l6 6"/>'),
  pause: wrap('<rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/>'),
  play: wrap('<path d="M7 4.5l12.5 7.5L7 19.5V4.5z"/>'),
  bolt: wrap('<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12l1-8z"/>'),
  dash: wrap('<path d="M4 12h11M11 6l6 6-6 6M17 6l3 6-3 6"/>'),
  dna: wrap('<path d="M7 3c0 4.5 10 4.5 10 9s-10 4.5-10 9M17 3c0 4.5-10 4.5-10 9s10 4.5 10 9M8.5 6.5h7M8.5 17.5h7"/>'),
  microscope: wrap('<path d="M6 19.5h12M9 19.5v-2.5M14 4.5l3 3-6.5 6.5-3-3L14 4.5zM9 12.5a5.5 5.5 0 0 0 8 4.8"/>'),
  campaign: wrap('<path d="M4 19.5V5.5l6 2.5 5-2.5 5 2v12l-5-2-5 2.5-6-2.5z"/><path d="M10 8v12M15 5.5v12"/>'),
  endless: wrap('<path d="M18.2 8.5c-2.6 0-4.2 3.5-6.2 3.5S8.4 8.5 5.8 8.5a3.5 3.5 0 0 0 0 7c2.6 0 4.2-3.5 6.2-3.5s3.6 3.5 6.2 3.5a3.5 3.5 0 0 0 0-7z"/>'),
  graduation: wrap('<path d="M12 4L2.5 9 12 14l9.5-5L12 4z"/><path d="M6 11v5c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5"/>'),
  lock: wrap('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
  check: wrap('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  flame: wrap('<path d="M12 2.5c1.5 3.2 5 5.2 5 9.5a5 5 0 0 1-10 0c0-2 .8-3.8 2-5.2.3 1.4 1.2 2.4 2 2.7-.3-2.5 0-5 1-7z"/>'),
  shield: wrap('<path d="M12 3l7.5 3.2v5.3c0 4.5-3.2 8.4-7.5 9.8-4.3-1.4-7.5-5.3-7.5-9.8V6.2L12 3z"/>'),
  settings: wrap('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>'),
  back: wrap('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  joystick: wrap('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.8"/><path d="M12 4.5v2M12 17.5v2M4.5 12h2M17.5 12h2"/>')
};
