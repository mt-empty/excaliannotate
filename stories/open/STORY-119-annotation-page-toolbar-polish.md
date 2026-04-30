# STORY-119: Annotation Page Toolbar & UI Polish (Excalidraw-Aligned)

## Summary

Redesign the annotation page toolbar and main UI with Excalidraw's warm, organic aesthetic. The toolbar should feel approachable and intuitive, with hand-drawn styling, warm colors, and clear visual hierarchy. Prioritize usability while maintaining the friendly, sketchy vibe Excalidraw is known for.

## Acceptance Criteria

### Overall Color Palette
- [ ] Background: `#FAFAFA` or `#F8F8F6` (warm off-white)
- [ ] Toolbar: `#FFFFFF` (pure white) with warm border `#E8E3DC` or `#DDD8D3`
- [ ] Buttons default: light warm gray `#F5F3F0` or `#EAE5DD`
- [ ] Buttons active/hover: warm tan `#E8D7C3` or soft accent
- [ ] Text: warm dark `#4A4A4A`, not harsh black
- [ ] Accents: warm gold/tan `#D9A574`, `#C19A6B`

### Toolbar Organization & Layout
- [ ] **Sections** (left-to-right):
  1. Navigation (Home button, URL link, counts)
  2. Tool buttons (Read, Select, Pen, Box, Arrow, Erase)
  3. Color pickers (draw colors + highlight colors)
  4. Divider line (subtle `#E8E3DC` border)
  5. History (Undo, Redo)
  6. Viewport controls (Top, Mid, Bot, Reset)
  7. Quick actions (Duplicate, Front, Back, Delete - only in Select mode)
  8. Save button (prominent)
  9. Help (?)
- [ ] Dividers: subtle warm borders `#E8E3DC`, not harsh gray
- [ ] Padding: generous `py-3 px-4` (breathing room)
- [ ] Overall: feels spacious, not cramped

### Button Styling
- [ ] **Default state**:
  - Background: `#F5F3F0` (warm light gray)
  - Border: optional subtle `1px solid #DDD8D3`
  - Text: `#4A4A4A`
  - Border-radius: `rounded-md` (~6px)
  - Padding: `px-3 py-2`
- [ ] **Active/Selected state**:
  - Background: warm tan `#E8D7C3` or `#DCC8B0`
  - Ring: optional subtle warm ring
  - Text: `#5A4A3A` (slightly darker)
- [ ] **Hover state**:
  - Slight shadow: `shadow-sm`
  - Background slightly warmer: +5% saturation
  - Transition: smooth 150ms
- [ ] **Disabled state**:
  - Opacity: 50%
  - Cursor: `not-allowed`
- [ ] **Keyboard focus**:
  - Ring: warm golden ring `ring-2 ring-[#D9A574]`
  - Visible and prominent (not subtle)

### Color Pickers
- [ ] Draw color swatch:
  - Show current color circle
  - Label: "Color" in small text
  - Swatches: 5-6 warm colors (reds, blues, greens, yellows in warm tones)
  - Grouped together, visual separation from highlight colors
- [ ] Highlight color swatch:
  - Show current color circle
  - Separated from draw colors by visual space
  - Same palette approach

### History & Viewport Controls
- [ ] Undo/Redo buttons: show keyboard shortcuts on hover (Ctrl+Z, Ctrl+Shift+Z)
- [ ] Viewport (Top, Mid, Bot, Reset):
  - Compact labels
  - Grouped together
  - Optional small icons or text

### Quick Actions (Select Mode Only)
- [ ] Buttons appear grouped: Duplicate, Front, Back, Delete
- [ ] Duplicate: `Ctrl+D` hint
- [ ] Delete: warm red tint on hover (but not jarring) `#FFE5D0` or similar
- [ ] Only visible when in Select mode with selection

### Status Indicators
- [ ] Participant count: icon + number (e.g., "👥 2")
- [ ] Collab status:
  - Connected: green dot + "Connected"
  - Resynced: blue dot + "Resynced"
  - Connecting: gray dot + "Connecting..."
  - Error: red dot + "Offline"
- [ ] Local draft badge:
  - "Draft" (amber/warm orange)
  - "Recovered" (blue)
  - Only show if dirty/recovered

### Save Button
- [ ] Prominent placement (right side, before Help)
- [ ] Warm accent background `#E8D7C3` or slightly warmer than default buttons
- [ ] States:
  - Idle: "Save" text
  - Saving: "Saving…" + spinner (warm colored)
  - Saved: "✓ Saved" (green tint or warm accent)
  - Error: "Error" (warm red background)

### Help Panel
- [ ] Background: warm off-white with border
- [ ] Grid layout with 4 columns (Tools, Drawing, Edit, View)
- [ ] Keyboard shortcuts in monospace font
- [ ] Friendly, non-technical tone
- [ ] Smooth fade-in/fade-out

### Accessibility
- [ ] All buttons have text labels or `aria-label`
- [ ] Focus rings visible and warm-toned (golden/tan)
- [ ] WCAG AA color contrast:
  - Warm dark text on warm light background: >7:1
  - Disabled buttons: >3:1
- [ ] Status indicators with text fallback (not just color)
- [ ] Keyboard navigation works smoothly

### Responsive Design
- [ ] Mobile (375px): toolbar may wrap or scroll horizontally, buttons 44x44px minimum
- [ ] Tablet (768px): full toolbar visible, slight spacing reduction
- [ ] Desktop (1024px+): full toolbar with comfortable spacing

## Implementation Notes

- Refactor `AnnotateToolbar.tsx` with proper warm color palette
- Use Tailwind custom colors for warm tones (`bg-[#FAFAFA]`, `text-[#4A4A4A]`, etc.)
- Consider a custom `@keyframes` for button transitions (smooth, not jarring)
- Ensure warm aesthetic throughout (critical difference from sterile UI)
- No harsh blues or cold grays
- Organic, sketchy feel where possible (shadows, borders, transitions)

## Testing

- [ ] **Visual**: Compare against Excalidraw.com toolbar (warm colors, organic feel)
- [ ] **Modes**: All tool modes (Read, Select, Pen, etc.) show active states clearly
- [ ] **Colors**: Draw color picker shows all swatches, apply correctly
- [ ] **History**: Undo/Redo disabled states work, shortcuts appear on hover
- [ ] **Viewport**: Top/Mid/Bot/Reset buttons work, keyboard shortcuts (1/2/3/0) function
- [ ] **Quick actions**: Only visible in Select mode, disabled when no selection
- [ ] **Status**: Participant count, collab status, draft status update correctly
- [ ] **Save**: All states (idle/saving/saved/error) display correctly
- [ ] **Help**: Opens/closes smoothly, shortcuts displayed clearly
- [ ] **Keyboard**: Tab through all controls, focus rings visible (warm-toned)
- [ ] **Mobile**: Toolbar responsive, buttons touch-friendly (44x44px)
- [ ] **Contrast**: Warm grays pass WCAG AA (WebAIM checker)
- [ ] **Accessibility**: Lighthouse score 95+, screen reader friendly
