# STORY-119: Annotation Page Toolbar & UI Polish

## Summary

Refactor the annotation page toolbar and main UI to match Excalidraw's polished visual design. Improve toolbar organization, icon consistency, status indicators clarity, and overall spatial layout. The page should feel cohesive, professional, and intuitive to power users.

## Acceptance Criteria

### Toolbar Organization & Layout
- [ ] Reorganize toolbar into clear logical sections:
  - **Section 1 (Left)**: Tool selection buttons (Read, Select, Pen, Rect, Arrow, Erase, Highlight)
  - **Section 2 (Center-Left)**: Color pickers (draw color, highlight color) — positioned near relevant tools
  - **Section 3 (Center)**: History controls (Undo, Redo) with keyboard shortcut hints on hover
  - **Section 4 (Center-Right)**: Viewport controls (Top, Mid, Bottom, Reset) with labels below
  - **Section 5 (Right)**: Status indicators (participant count, collab status, local draft status), Save button, Help toggle
- [ ] Use separator lines (e.g., `border-l border-gray-200`) between sections for visual clarity
- [ ] Toolbar background should be clean and neutral (`bg-white` with `border-b border-gray-100`)

### Button Styling & Icons
- [ ] All tool buttons should use consistent styling:
  - Rounded corners (`rounded-md`)
  - Light gray background by default (`bg-gray-100`)
  - Darker gray on hover (`hover:bg-gray-200`)
  - Blue background when active/selected (`bg-blue-500 text-white`)
  - Adequate padding for touch targets (`px-3 py-2` or similar)
  - Focus ring for keyboard navigation (`focus:ring-2 focus:ring-blue-400`)
- [ ] Button icons should be consistent in size (e.g., 20x20px or 24x24px)
- [ ] Consider using a consistent icon set (e.g., Feather icons, Heroicons) instead of mixed SVG styles
- [ ] Add subtle tooltips on hover for quick reference (e.g., "Pen (P)" shows shortcut)

### Color Pickers
- [ ] Draw color picker:
  - Label or icon to indicate it's for drawing
  - Current color swatch visible
  - Click to open palette of predefined colors
  - Styling consistent with toolbar buttons
- [ ] Highlight color picker:
  - Positioned near or with highlight tool
  - Label or visual distinction from draw color picker
  - Same palette/UX as draw color picker

### History Controls (Undo/Redo)
- [ ] Undo button:
  - Visible only if undo history exists
  - Disabled state (reduced opacity, not clickable) if no undo available
  - Keyboard shortcut hint on hover (e.g., "Ctrl+Z")
- [ ] Redo button:
  - Visible only if redo history exists
  - Disabled state if no redo available
  - Keyboard shortcut hint on hover (e.g., "Ctrl+Shift+Z")

### Viewport Controls
- [ ] Display 4 buttons in a grouped section: Top, Mid (Middle), Bottom, Reset
- [ ] Each button should have:
  - Icon + label below or to the side (e.g., "Top")
  - Same styling as tool buttons
  - Keyboard shortcut on hover (1, 2, 3, 0)
- [ ] Consider a small tooltip showing viewport description (e.g., "Jump to top of page")

### Quick Action Buttons (Duplicate, Front, Back, Delete)
- [ ] These buttons should only appear when Select mode is active AND a shape is selected
- [ ] Styling:
  - Grouped together (visual separation from main tool buttons)
  - Icons consistent with toolbar
  - Disabled state when no selection
  - Keyboard shortcut hints on hover (e.g., "Ctrl+D for duplicate")
- [ ] Button labels or hover tooltips should clearly identify actions

### Status Indicators
- [ ] **Participant Count**: Display current participant count in the room (e.g., "2 online")
  - Icon + number
  - Light gray styling
- [ ] **Collaboration Status**: Show connection state (Connected, Connecting, Resynced, Error)
  - Icon indicator (green dot for connected, yellow for connecting, orange for resynced, red for error)
  - Tooltip on hover showing detailed status
- [ ] **Local Draft Status**: Show if there's a local draft (clean/dirty/recovered)
  - Small badge with status (e.g., "Draft" badge if dirty or recovered)
  - Light gray or accent color depending on state
- [ ] All status elements should be right-aligned at the end of the toolbar
- [ ] Use consistent, small icon sizes (16–20px)

### Save Button
- [ ] Prominent save button with:
  - Clear label ("Save" or "Save Annotations")
  - Icon (e.g., disk/download icon)
  - Status text or icon:
    - "Saving..." during save
    - Checkmark or "Saved" after successful save
    - Error indicator if save fails
  - Disabled state when no changes or during save
  - Focus ring for accessibility

### Help & Shortcuts Panel
- [ ] Help button (e.g., "?" or "Help" text) to toggle a shortcuts panel
- [ ] Shortcuts panel should display:
  - Keyboard shortcuts for all tools (P for Pen, R for Rect, etc.)
  - Shortcuts for viewport (1, 2, 3, 0)
  - Shortcuts for history (Ctrl+Z, Ctrl+Shift+Z)
  - Shortcuts for drawing object quick actions (Ctrl+D, arrows, Shift+arrows)
  - Shortcuts for space-pan
  - Clear, readable list format
- [ ] Panel should be dismissible (close button, ESC key, or click outside)
- [ ] Use dark background (`bg-gray-900 text-white`) or light background with good contrast
- [ ] Smooth appearance/dismissal (fade-in/fade-out)

### Main Content Area
- [ ] Iframe container should be clean and unobstructed:
  - Use neutral background (`bg-gray-50`)
  - Ensure proper spacing between toolbar and canvas
- [ ] Canvas overlay should not have visible borders or frame
- [ ] Title/metadata section above canvas (if included) should be minimal and non-intrusive

### Color Scheme
- [ ] Use a unified color palette inspired by Excalidraw:
  - Primary blue: `#5B8DEE` or similar (for active states, CTAs)
  - Backgrounds: white/light gray (`bg-white`, `bg-gray-50`, `bg-gray-100`)
  - Text: dark gray (`text-gray-900`, `text-gray-700`)
  - Borders: light gray (`border-gray-200`, `border-gray-300`)
  - Accent: subtle green/orange for status indicators
- [ ] Avoid harsh blacks or bright colors; maintain soft, professional look

### Responsive Design
- [ ] Toolbar should stack or scroll horizontally on narrow screens (mobile)
- [ ] Button sizes should remain touch-friendly on mobile (at least 44x44px tap targets)
- [ ] Text labels may be hidden on mobile, with tooltips on hover
- [ ] Status indicators may collapse into a single "..." menu on very narrow screens

### Accessibility
- [ ] All buttons have descriptive labels or `aria-label` attributes
- [ ] Color-coded status indicators (green/yellow/red) also include icon or text fallback
- [ ] Keyboard navigation works smoothly (Tab through all controls)
- [ ] Focus indicators are visible on all interactive elements
- [ ] Tooltips and help text are accessible to screen readers
- [ ] Color contrast ratios meet WCAG AA standards (4.5:1 for normal text, 3:1 for UI components)

## Implementation Notes

- Refactor `AnnotateToolbar.tsx` to organize sections more clearly (consider sub-components for each section)
- Update CSS classes for consistent button styling (consider extracting button styles to a utility component)
- Ensure icon consistency across toolbar (replace any mismatched SVG icons)
- Keep animation smooth for panel appearances (use Tailwind's transition utilities)
- Consider using `@headlessui/react` or similar for accessible dropdown/menu components if needed
- Test with keyboard-only navigation to ensure all controls are reachable

## Testing

- [ ] Render annotation page and verify toolbar layout is organized as per AC
- [ ] Test all tool mode buttons (Read, Select, Pen, etc.) — verify active state styling
- [ ] Test color pickers (draw and highlight) — verify colors apply correctly
- [ ] Test Undo/Redo buttons — verify disabled states when no history
- [ ] Test viewport control buttons (Top/Mid/Bottom/Reset) — verify labels and shortcuts
- [ ] Test quick action buttons (Duplicate, Front, Back, Delete) — verify they only show in Select mode
- [ ] Test status indicators:
  - Participant count displays correctly
  - Collab status icon matches connection state
  - Local draft badge shows/hides appropriately
- [ ] Test Save button:
  - Shows "Saving..." during save
  - Shows success state after save
  - Shows error state if save fails
  - Disabled appropriately
- [ ] Test Help panel:
  - Opens/closes smoothly
  - Displays all shortcuts correctly
  - Dismissible via close button, ESC, or click outside
- [ ] Test keyboard navigation:
  - Tab through all toolbar controls
  - All buttons are reachable and activatable
  - Focus indicators are visible
- [ ] Test responsive layout:
  - Mobile (375px): toolbar remains functional, icons/text scale appropriately
  - Tablet (768px): layout adjusts but remains organized
  - Desktop (1024px+): full layout with all labels visible
- [ ] Test accessibility:
  - Axe DevTools passes (0 violations)
  - Lighthouse accessibility score is 90+
  - Color contrast is sufficient (WebAIM contrast checker: 4.5:1 for text, 3:1 for UI)
  - Screen reader can navigate and announce all controls
- [ ] Visual comparison with Excalidraw toolbar reference image (if provided by user)
