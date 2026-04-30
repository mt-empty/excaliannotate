# STORY-118: Loading Page Spinner & Status Polish

## Summary

Replace the generic pulse skeleton with a polished loading experience inspired by Excalidraw. Add animated loading indicators, clear status messaging, and estimated time feedback. The loading experience should feel smooth, professional, and reassuring to users.

## Acceptance Criteria

### Loading State Container
- [ ] Use a clean, centered overlay that fills the viewport
- [ ] Light background (`bg-white` or `bg-gray-50`) instead of pure white
- [ ] Remove or reduce the `animate-pulse` global effect; use targeted animations instead
- [ ] Appropriate z-index to sit above page content (`z-20` or similar)

### Loading Spinner / Indicator
- [ ] Replace generic gray skeleton blocks with a more polished spinner:
  - Option 1: Animated SVG icon (e.g., a rotoscope drawing icon or canvas icon)
  - Option 2: Animated dots (3 dots that scale/fade in sequence)
  - Option 3: Custom spinner that references drawing/annotation theme
- [ ] Spinner should be centered horizontally and positioned in upper-middle of screen
- [ ] Animation should be smooth and continuous (not jarring)
- [ ] Size should be noticeable but not overwhelming (e.g., 48–64px)

### Status Message / Label
- [ ] Display a primary status message above or below the spinner:
  - "Capturing snapshot..." during initial fetch
  - "Processing page..." during processing
  - "Loading annotations..." during annotation restoration
  - (Dynamically update based on actual stage if backend provides it)
- [ ] Message should be large enough to read comfortably (`text-lg` or `text-xl`)
- [ ] Use neutral, dark gray text (`text-gray-700` or `text-gray-800`)
- [ ] Font should be semi-bold for clarity (`font-medium`)

### Secondary Status / Substatus
- [ ] Optional substatus line below primary message:
  - e.g., "This usually takes 5–10 seconds"
  - e.g., "Preparing your annotations..."
- [ ] Smaller text (`text-sm`)
- [ ] Light gray color (`text-gray-500`)
- [ ] Non-intrusive, informational tone

### Skeleton Elements (if used)
- [ ] If skeleton content is shown below the spinner, use subtle pulse animations instead of global `animate-pulse`:
  - Target only the skeleton blocks (not the entire container)
  - Use a gentle, slow pulse (`animation-duration: 2s`)
  - Consider reducing opacity of skeleton to de-emphasize it in favor of the spinner
- [ ] Skeleton hierarchy:
  - Top section (smaller): document title skeleton
  - Middle section (medium): toolbar/header skeleton
  - Bottom section (larger): content area skeleton

### Progress Indication (Optional Enhancement)
- [ ] If backend provides progress percentage (optional):
  - Display a subtle progress bar or percentage text
  - e.g., "50% complete" below the primary message
  - Use a calm color (`text-gray-600`)
- [ ] Do NOT add progress bar UI if backend doesn't support it; keep simple

### Estimated Time (Optional Enhancement)
- [ ] Display "Usually takes 5–10 seconds" or similar estimate
- [ ] Update estimate if backend provides actual duration info
- [ ] Use light gray, smaller text (`text-xs text-gray-400`)

### Accessibility
- [ ] Add `aria-label="Loading page"` or similar to the container
- [ ] Spinner animation should be respectful to users with motion preferences:
  - Check `prefers-reduced-motion` and use a gentler animation if enabled
  - Fallback: static loader icon if motion is disabled
- [ ] Status messages should be visible and readable (sufficient color contrast)

### Responsive Design
- [ ] Loading overlay should work on all viewport sizes (mobile, tablet, desktop)
- [ ] Spinner and text should remain centered and visible
- [ ] Text should not overflow on narrow screens (wrap if necessary)

## Implementation Notes

- Modify `AnnotateSkeleton.tsx` to export the new loading UI
- Update `AnnotatePage.tsx` to show appropriate status message based on loading stage
- Use CSS animations or Tailwind's animation utilities (e.g., `animate-spin`)
- Consider using a library like `react-spinners` if a custom SVG spinner is too complex (or implement simple CSS-based spinner)
- Keep animations GPU-friendly (use `transform` and `opacity` rather than width/height changes)
- Test across browsers for consistent animation performance

## Testing

- [ ] Render loading page during actual session creation (observe for 5–10 seconds)
- [ ] Verify spinner animation is smooth and doesn't stutter
- [ ] Confirm status messages are clear and update correctly at each stage
- [ ] Test with network throttling (simulate slow 3G) to verify loading feel is good
- [ ] Test `prefers-reduced-motion` preference (should show static or minimal animation)
- [ ] Verify loading state exits cleanly when annotations load (no visual glitches)
- [ ] Test on mobile viewport (375px) and ensure spinner/text remain visible and centered
- [ ] Confirm accessibility: spinner is announced (via aria-label), messages are readable
- [ ] Check lighthouse accessibility score (should be 90+)
- [ ] Verify no infinite load state (add a timeout test or manual verification)
