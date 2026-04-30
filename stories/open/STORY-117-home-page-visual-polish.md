# STORY-117: Home Page Visual Polish (Excalidraw-Aligned)

## Summary

Update the landing page to authentically match Excalidraw's hand-drawn, organic aesthetic. Excalidraw is known for its warm, friendly, sketch-like UI — not sterile minimalism. The landing page should feel welcoming, with subtle sketchy elements, warm colors, generous spacing, and a conversational tone.

## Acceptance Criteria

### Visual Design & Layout
- [ ] Use a warm, slightly off-white background: `#FAFAFA` or `#F8F8F6` (warm cream tone, not pure white)
- [ ] Center content with `max-w-2xl` constraint
- [ ] Add subtle, warm shadow to card: `0 1px 3px rgba(0,0,0,0.08)` (soft, not harsh)
- [ ] Card background: `#FFFFFF` (pure white for clarity, but sits on warm bg)
- [ ] Card border: very subtle `#E8E6E1` or `#EAE7E3` (warm gray, not cold)
- [ ] Padding: generous `p-8` or `p-10` (Excalidraw favors breathing room)
- [ ] Consider very subtle hand-drawn CSS border effect (optional but authentic to Excalidraw feel)

### Hero Section
- [ ] Headline: Warm, inviting tone. Example: "Sketch your ideas on the web" or "Annotate. Draw. Collaborate."
- [ ] Font: Use system serif or handwriting-inspired font if available (Excalidraw uses `Caveat` or similar for warmth). Fallback: `system-ui` with increased letter-spacing
- [ ] Headline size: `text-5xl` or `text-6xl` (bold presence)
- [ ] Headline color: warm dark gray `#4A4A4A` or `#5C5C5C` (not harsh black)
- [ ] Subtitle: 2–3 lines explaining the value prop (capture snapshots, highlight text, draw shapes, share instantly)
- [ ] Subtitle size: `text-lg` with line-height `leading-relaxed`
- [ ] Subtitle color: warm medium-gray `#7A7A7A` or `#6B6B6B`

### Form Input & Styling
- [ ] Input border: warm, soft border `#D9D5D0` or `#DDD8D3` (warm tan, not gray)
- [ ] Input border-radius: `rounded-lg` (Excalidraw uses moderate rounding, ~8px)
- [ ] Input padding: `py-3 px-4` (comfortable, not cramped)
- [ ] Input placeholder: warm light gray `#AEA9A2`
- [ ] Focus ring: warm accent color (e.g., `#BFDBFE` soft warm gold or `#FED7AA` warm peach), NO harsh blue
- [ ] Focus ring style: `ring-2 ring-offset-2` with warm offset (`ring-offset-[#FAFAFA]`)
- [ ] Background on focus: very subtle warm tint, almost imperceptible
- [ ] Error message styling:
  - Background: warm red tint `#FFE5E5` or `#FFEAEA` (not harsh red-50)
  - Border: warm red `#E8A5A5` or `#E0A0A0`
  - Text: warm dark red `#A84A4A` or `#B84242`
  - Icon: use emoji (❌) or simple icon, not harsh warning symbol
  - Smooth fade-in transition

### Button & CTA
- [ ] Primary button background: warm accent (Excalidraw uses warm gold/tan: `#F0E4D4` or soft blue `#E3F2FD`). Match brand but keep warm.
- [ ] Button text color: warm dark `#4A4A4A` or slightly lighter depending on background contrast
- [ ] Button border: optional subtle `1px solid #E0D5C8` for definition
- [ ] Border-radius: `rounded-lg` (~8px, consistent with inputs)
- [ ] Padding: `py-3 px-6` (generous, Excalidraw prioritizes click targets)
- [ ] Hover state: slightly deeper warm tone (add `0 2px 4px rgba(0,0,0,0.1)` shadow, not darkening)
- [ ] Focus ring: warm accent ring
- [ ] Disabled state: `opacity-60` (not 50, remain visible but de-emphasized)
- [ ] Loading state:
  - Text becomes "Capturing snapshot..." with animated spinner
  - Spinner is warm-toned SVG (not harsh blue)
  - Button remains clickable=false during load

### Quick-Start / Example Links
- [ ] Label: "Try these examples:" in warm medium-gray `#6B6B6B`
- [ ] Example buttons styled as subtle chips:
  - Background: very light warm `#F5F3F0` or `#F0EFED`
  - Text: warm dark `#5A5A5A`
  - Border: optional `1px solid #E8E3DC` for definition
  - Border-radius: `rounded-md` (~6px)
  - Hover state: slightly warmer/deeper `#EAE5DD`, add subtle shadow
  - Padding: `px-4 py-2` (comfortable, not cramped)
  - Transition: smooth 150ms
- [ ] Include 3–4 examples (wider variety, e.g., example.com, github.com, wikipedia.org, news.ycombinator.com)

### Footer / Additional Info
- [ ] "Powered by SingleFile" text at bottom in warm light gray `#AEAEA8` or `#A89F97`
- [ ] Font size: `text-xs` or `text-sm`
- [ ] Optional: Add a "Documentation" or "Help" link in the same warm light gray
- [ ] Generous top margin to separate from form

### Responsive Design
- [ ] Mobile (375px): Full-width with `p-6` padding, headline scales to `text-3xl`
- [ ] Tablet (768px): Headline `text-4xl`, inputs/buttons full-width
- [ ] Desktop (1024px+): Headline `text-5xl`, max-width enforced

### Accessibility
- [ ] Focus rings must be clearly visible (use warm contrasting color, not thin)
- [ ] WCAG AA color contrast: warm grays at `#4A4A4A` on `#FAFAFA` pass (>7:1)
- [ ] Form labels explicitly associated with `<label htmlFor>`
- [ ] Error messages wrapped in `aria-live` region for screen readers
- [ ] Disabled button has `aria-disabled` and reduced but visible opacity

## Implementation Notes

- Use Tailwind CSS with custom color palette (Excalidraw warmth: `#FAFAFA`, `#F5F3F0`, `#D9D5D0`, `#4A4A4A`)
- If Tailwind doesn't have warm colors, use `bg-[#FAFAFA]` inline hex values
- Maintain Zod schema validation logic
- Warm color palette is critical — it's the main difference from sterile minimalism
- No bright neon colors or harsh blues
- No dark mode in this story

## Testing

- [ ] Visual regression: compare against Excalidraw.com landing page in browser (warm tones, not harsh colors)
- [ ] Form validation: test empty, invalid, and valid URL submissions
- [ ] Error states: verify warm red error message appears with good contrast
- [ ] Loading state: spinner animates, button disabled, "Capturing snapshot..." text displays
- [ ] Keyboard navigation: Tab through all elements, focus rings visible
- [ ] Responsive: Test mobile (375px), tablet (768px), desktop (1024px+)
- [ ] Color contrast: Warm grays pass WCAG AA (use WebAIM contrast checker)
- [ ] Example buttons: Clicking populates input field and maintains warm styling
- [ ] Warm color palette verification: Compare hex values (`#FAFAFA`, `#D9D5D0`, `#4A4A4A`) against screenshots
