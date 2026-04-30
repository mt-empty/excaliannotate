/**
 * SVG icon components sourced from Excalidraw's icon set.
 * Original icons: https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/components/icons.tsx
 * Licensed under MIT License.
 */

type IconProps = { className?: string; size?: number };

const base = (size = 20) => ({
  width: size,
  height: size,
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

// tabler-icons based (24×24 viewBox)
const tabler = (size = 20) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

/** Hand / pan / read tool */
export function HandIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path strokeWidth="1.25" d="M8 13v-7.5a1.5 1.5 0 0 1 3 0v6.5" />
      <path strokeWidth="1.25" d="M11 5.5v-2a1.5 1.5 0 1 1 3 0v8.5" />
      <path strokeWidth="1.25" d="M14 5.5a1.5 1.5 0 0 1 3 0v6.5" />
      <path
        strokeWidth="1.25"
        d="M17 7.5a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1 -6 6h-2 .208a6 6 0 0 1 -5.012 -2.7 69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47"
      />
    </svg>
  );
}

/** Selection / cursor tool (tabler selection) */
export function SelectionIcon({ className, size = 20 }: IconProps) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.25"
      className={className}
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M6 6l4.153 11.793a0.365.365 0 0 0 .331.207a0.366.366 0 0 0 .332-.207l2.184-4.793l4.787-1.994a0.355.355 0 0 0 .213-.323a0.355.355 0 0 0-.213-.323l-11.787-4.36z" />
      <path d="M13.5 13.5l4.5 4.5" />
    </svg>
  );
}

/** Freehand pen / pencil */
export function FreedrawIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className} strokeWidth="1.25">
      <path
        clipRule="evenodd"
        d="m7.643 15.69 7.774-7.773a2.357 2.357 0 1 0-3.334-3.334L4.31 12.357a3.333 3.333 0 0 0-.977 2.357v1.953h1.953c.884 0 1.732-.352 2.357-.977Z"
      />
      <path d="m11.25 5.417 3.333 3.333" />
    </svg>
  );
}

/** Rectangle / box tool */
export function RectangleIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <rect x="4" y="4" width="16" height="16" rx="2" strokeWidth="1.5" />
    </svg>
  );
}

/** Arrow tool */
export function ArrowIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <line x1="5" y1="12" x2="19" y2="12" strokeWidth="1.5" />
      <line x1="15" y1="16" x2="19" y2="12" strokeWidth="1.5" />
      <line x1="15" y1="8" x2="19" y2="12" strokeWidth="1.5" />
    </svg>
  );
}

/** Eraser tool */
export function EraserIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path
        strokeWidth="1.5"
        d="M19 20h-10.5l-4.21 -4.3a1 1 0 0 1 0 -1.41l10 -10a1 1 0 0 1 1.41 0l5 5a1 1 0 0 1 0 1.41l-9.2 9.3"
      />
      <path strokeWidth="1.5" d="M18 13.3l-6.3 -6.3" />
    </svg>
  );
}

/** Highlighter / marker */
export function HighlightIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path strokeWidth="1.5" d="M3 19l1.5 -1.5" />
      <path strokeWidth="1.5" d="M7 15l-3 3" />
      <path
        strokeWidth="1.5"
        d="M14 4l-11 11l3 3l11 -11l-3 -3z"
      />
      <path strokeWidth="1.5" d="M17 7l-3 -3" />
    </svg>
  );
}

/** Undo */
export function UndoIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className} strokeWidth="1.25">
      <path d="M7.5 10.833 4.167 7.5 7.5 4.167M4.167 7.5h9.166a3.333 3.333 0 0 1 0 6.667H12.5" />
    </svg>
  );
}

/** Redo */
export function RedoIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className} strokeWidth="1.25">
      <path d="M12.5 10.833 15.833 7.5 12.5 4.167M15.833 7.5H6.667a3.333 3.333 0 1 0 0 6.667H7.5" />
    </svg>
  );
}

/** Trash / delete */
export function TrashIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className} strokeWidth="1.25">
      <path d="M3.333 5.833h13.334M8.333 9.167v5M11.667 9.167v5M4.167 5.833l.833 10c0 .92.746 1.667 1.667 1.667h6.666c.92 0 1.667-.746 1.667-1.667l.833-10M7.5 5.833v-2.5c0-.46.373-.833.833-.833h3.334c.46 0 .833.373.833.833v2.5" />
    </svg>
  );
}

/** Duplicate / copy */
export function DuplicateIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className} strokeWidth="1.25">
      <path d="M14.375 6.458H8.958a2.5 2.5 0 0 0-2.5 2.5v5.417a2.5 2.5 0 0 0 2.5 2.5h5.417a2.5 2.5 0 0 0 2.5-2.5V8.958a2.5 2.5 0 0 0-2.5-2.5Z" />
      <path
        clipRule="evenodd"
        d="M11.667 3.125c.517 0 .986.21 1.325.55.34.338.55.807.55 1.325v1.458H8.333c-.485 0-.927.185-1.26.487-.343.312-.57.75-.609 1.24l-.005 5.357H5a1.87 1.87 0 0 1-1.326-.55 1.87 1.87 0 0 1-.549-1.325V5c0-.518.21-.987.55-1.326.338-.34.807-.549 1.325-.549h6.667Z"
      />
    </svg>
  );
}

/** Bring to front */
export function BringToFrontIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className} strokeWidth="1.25">
      <path d="M8.333 10.833H5a1.667 1.667 0 0 0-1.667 1.667V15A1.667 1.667 0 0 0 5 16.667h3.333A1.667 1.667 0 0 0 10 15v-3.333a1.667 1.667 0 0 0-1.667-1.667Z" />
      <path d="M15 3.333h-3.333A1.667 1.667 0 0 0 10 5v3.333A1.667 1.667 0 0 0 11.667 10H15a1.667 1.667 0 0 0 1.667-1.667V5A1.667 1.667 0 0 0 15 3.333Z" />
      <path d="M6.667 10v-1.25a2.083 2.083 0 0 1 2.083-2.083H10" />
    </svg>
  );
}

/** Send to back */
export function SendToBackIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className} strokeWidth="1.25">
      <path d="M8.333 10.833H5a1.667 1.667 0 0 0-1.667 1.667V15A1.667 1.667 0 0 0 5 16.667h3.333A1.667 1.667 0 0 0 10 15v-3.333a1.667 1.667 0 0 0-1.667-1.667Z" />
      <path d="M15 3.333h-3.333A1.667 1.667 0 0 0 10 5v3.333A1.667 1.667 0 0 0 11.667 10H15a1.667 1.667 0 0 0 1.667-1.667V5A1.667 1.667 0 0 0 15 3.333Z" opacity=".5" />
      <path d="M6.667 10v-1.25a2.083 2.083 0 0 1 2.083-2.083H10" opacity=".5" />
    </svg>
  );
}

/** Help / question circle */
export function HelpIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <circle cx="12" cy="12" r="9" strokeWidth="1.5" />
      <line x1="12" y1="17" x2="12" y2="17.01" strokeWidth="1.5" />
      <path d="M12 13.5a1.5 1.5 0 0 1 1 -1.5a2.6 2.6 0 1 0 -3 -4" strokeWidth="1.5" />
    </svg>
  );
}

/** Save / floppy disk (FontAwesome path, 448×512 viewBox) */
export function SaveIcon({ className, size = 20 }: IconProps) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.25"
      className={className}
    >
      {/* simplified floppy */}
      <path d="M14.167 16.667H5.833A1.667 1.667 0 0 1 4.167 15V5A1.667 1.667 0 0 1 5.833 3.333h7.084l2.917 2.917V15a1.667 1.667 0 0 1-1.667 1.667Z" />
      <path d="M7.5 3.333V7.5h5V3.333" />
      <rect x="6.667" y="11.667" width="6.667" height="5" rx=".833" />
    </svg>
  );
}

/** Home arrow */
export function HomeIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path strokeWidth="1.5" d="M5 12l-2 0l9 -9l9 9l-2 0" />
      <path strokeWidth="1.5" d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7" />
      <path strokeWidth="1.5" d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6" />
    </svg>
  );
}

/** Vertical scroll top */
export function ScrollTopIcon({ className, size = 16 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path strokeWidth="1.5" d="M12 5l0 14" />
      <path strokeWidth="1.5" d="M16 9l-4 -4l-4 4" />
      <path strokeWidth="1.5" d="M4 19l16 0" />
    </svg>
  );
}

/** Vertical scroll to middle */
export function ScrollMiddleIcon({ className, size = 16 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path strokeWidth="1.5" d="M4 12l16 0" />
      <path strokeWidth="1.5" d="M8 8l-4 4l4 4" />
      <path strokeWidth="1.5" d="M16 8l4 4l-4 4" />
    </svg>
  );
}

/** Vertical scroll bottom */
export function ScrollBottomIcon({ className, size = 16 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path strokeWidth="1.5" d="M12 19l0 -14" />
      <path strokeWidth="1.5" d="M16 15l-4 4l-4 -4" />
      <path strokeWidth="1.5" d="M4 5l16 0" />
    </svg>
  );
}

/** Reset / zoom reset */
export function ResetIcon({ className, size = 16 }: IconProps) {
  return (
    <svg {...tabler(size)} className={className}>
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path strokeWidth="1.5" d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" />
      <path strokeWidth="1.5" d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />
    </svg>
  );
}
