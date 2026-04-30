# STORY-118: Loading Page Spinner & Status Polish (Excalidraw-Aligned)

## Summary

Replace the generic loading skeleton with an Excalidraw-inspired loading experience. Focus on warm, organic aesthetics with a hand-drawn feel. The loading state should feel friendly and reassuring, not mechanical. Use subtle animations and warm colors to match Excalidraw's visual language.

## Acceptance Criteria

### Loading State Container
- [ ] Background: warm off-white `#FAFAFA` or `#F8F8F6` (consistent with landing page)
- [ ] Centered overlay filling viewport
- [ ] Remove harsh `animate-pulse`; use gentle fade animations instead
- [ ] Z-index: `z-20` to sit above page
- [ ] Flex centering: `flex flex-col items-center justify-center`

### Loading Spinner / Indicator
- [ ] **Color**: Warm gold/tan, NOT cold blue
  - Primary: `#D9A574` (warm tan) or `#C19A6B` (golden brown)
  - Accent: `#E8A76F` (warm orange-tan)
- [ ] **Style**: Organic, hand-drawn feel
  - Animated SVG spinner (rotating pencil/pen/sketchy circle in warm tones)
  - OR: 3 animated dots in warm color with staggered timing
  - OR: Custom sketchy circle spinner with wavy/organic edges
- [ ] Size: 56–64px
- [ ] Animation: smooth 2-second rotation (`animation-duration: 2s`)
- [ ] Respects `prefers-reduced-motion` (static fallback)

### Status Message
- [ ] Text color: warm dark gray `#4A4A4A` or `#5C5C5C`
- [ ] Friendly, conversational tone:
  - "Capturing your snapshot..." (not "Capturing snapshot...")
  - "Processing page..." or "Just a moment..."
  - "Restoring your annotations..."
- [ ] Font-size: `text-lg` or `text-xl`
- [ ] Font-weight: `font-medium` (not bold)

### Secondary Status
- [ ] Optional subtext: "This usually takes 5–10 seconds"
- [ ] Color: warm medium-gray `#7A7A7A` or `#6B6B6B`
- [ ] Font-size: `text-sm`

### Skeleton Elements (Optional)
- [ ] If skeleton shown:
  - Warm light gray `#F5F3F0` for blocks
  - Gentle fade animation (not harsh pulse): opacity 0.6 → 0.3 over 2 seconds
  - De-emphasized (secondary to main spinner)
- [ ] Or skip skeleton entirely (spinner + text sufficient)

### Accessibility
- [ ] `aria-label="Loading page"` on container
- [ ] `aria-live="polite"` on status message
- [ ] Respects `prefers-reduced-motion` media query
- [ ] Color contrast: `#4A4A4A` on `#FAFAFA` = >7:1 ✓

## Implementation Notes

- Modify `AnnotateSkeleton.tsx`
- Use Tailwind custom colors: `bg-[#FAFAFA]`, `text-[#4A4A4A]`
- Animate with CSS `@keyframes` or `animate-spin` (2-second duration)
- GPU-friendly animations (use `transform`, `opacity`, not `width`/`height`)

## Testing

- [ ] Visual: Warm spinner animates smoothly (all browsers)
- [ ] Message is readable and friendly tone
- [ ] Network throttle test (Slow 3G): no stuttering
- [ ] `prefers-reduced-motion`: spinner becomes static
- [ ] Mobile (375px): centered, visible, no overflow
- [ ] Contrast check: WCAG AA pass
- [ ] Loading exits cleanly (no visual glitches)
