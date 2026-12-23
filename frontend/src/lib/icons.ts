const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icons = {
  home: svg('<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>'),
  read: svg('<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13C17 4 14 4.5 12 6z"/><path d="M12 6v13"/>'),
  select: svg('<path d="M6 4l12 7-5.5 1.5L10 18z"/>'),
  highlight: svg('<path d="M14 4l6 6-8 8H6v-6z"/><path d="M4 21h8"/>'),
  pen: svg('<path d="M4 20l1-4L16 5a2.1 2.1 0 013 3L8 19z"/><path d="M14 7l3 3"/>'),
  rect: svg('<rect x="4" y="6" width="16" height="12" rx="2"/>'),
  arrow: svg('<path d="M5 19L19 5"/><path d="M9 5h10v10"/>'),
  erase: svg('<path d="M8 20h11"/><path d="M5 15l8-9 6 6-6 8H9z"/>'),
  undo: svg('<path d="M9 8L5 12l4 4"/><path d="M5 12h9a5 5 0 010 10"/>'),
  redo: svg('<path d="M15 8l4 4-4 4"/><path d="M19 12h-9a5 5 0 000 10"/>'),
  save: svg('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>'),
};

export type IconName = keyof typeof icons;
