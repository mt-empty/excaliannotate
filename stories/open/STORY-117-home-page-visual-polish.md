# STORY-117: Home Page Visual Polish

## Summary

Update the landing page to match Excalidraw's clean, minimalist aesthetic with improved visual hierarchy, better typography, refined input styling, and a more prominent call-to-action. The page should feel inviting, professional, and aligned with the annotation tool's capabilities.

## Acceptance Criteria

### Visual Design & Layout
- [ ] Replace gradient background with a clean, light neutral background (e.g., `bg-gray-50` or `bg-white`)
- [ ] Center the main content card with appropriate max-width constraint (e.g., `max-w-2xl`)
- [ ] Add subtle drop shadow to the main card (e.g., `shadow-sm` or `shadow-md`)
- [ ] Use neutral card background (`bg-white`) with light border (`border border-gray-100`)
- [ ] Ensure consistent padding and spacing throughout (`p-6` or `p-8`)

### Hero Section
- [ ] Replace "Excaliannote" with a more descriptive hero headline (e.g., "Annotate Web Pages with Ease" or similar)
- [ ] Remove or repurpose the subtitle to focus on key value props (ability to capture, highlight, draw, and share)
- [ ] Use typography hierarchy: large, bold headline (`text-4xl font-bold`) and smaller subtitle (`text-lg text-gray-600`)

### Form Input & Styling
- [ ] Style input field to match Excalidraw conventions:
  - Rounded corners (`rounded-lg`)
  - Light gray border (`border border-gray-200`)
  - Subtle focus ring (e.g., `focus:ring-2 focus:ring-blue-400`)
  - Adequate padding for touch targets (`py-3 px-4`)
  - Placeholder text in light gray
  - Disabled state reduces opacity without losing visibility
- [ ] Error message styling:
  - Light red background (`bg-red-50`)
  - Red border (`border border-red-200`)
  - Red text (`text-red-700`)
  - Clear icon or indicator (e.g., ⚠️ emoji or icon prefix)
  - Smooth appearance with transition

### Button & CTA
- [ ] Primary button (submit) styling:
  - Blue background (`bg-blue-500` or `bg-blue-600`)
  - White text with strong contrast
  - Rounded corners matching input (`rounded-lg`)
  - Hover state darkens slightly (`hover:bg-blue-700`)
  - Focus ring for accessibility (`focus:ring-2 focus:ring-blue-400`)
  - Full width and adequate height (`py-3`)
  - Disabled state reduces opacity and disables cursor (`disabled:opacity-50 disabled:cursor-not-allowed`)
- [ ] Loading state in button:
  - Replace text with "Capturing snapshot..." or similar
  - Show spinning icon (or animated dots)
  - Maintain button disabled state during load

### Quick-Start / Example Links
- [ ] Organize quick-start examples in a clear section below the form
- [ ] Style as small, clickable chips or buttons:
  - Light gray background (`bg-gray-100`)
  - Dark gray text (`text-gray-700`)
  - Rounded small corners (`rounded-md`)
  - Hover state slightly darker (`hover:bg-gray-200`)
  - Adequate padding for touch targets
- [ ] Add a label above (e.g., "Try these examples:")
- [ ] Include 2–3 relevant example URLs

### Footer / Additional Info
- [ ] Move "Powered by SingleFile" text to a footer section at the bottom
- [ ] Use smaller, lighter text (`text-sm text-gray-500`)
- [ ] Consider adding a help link or link to documentation

### Responsive Design
- [ ] Input and buttons remain full-width on mobile with proper padding
- [ ] Typography scales appropriately on smaller screens
- [ ] Card maintains appropriate max-width on desktop and adjusts on mobile

### Accessibility
- [ ] All interactive elements have visible focus indicators (via `focus:ring`)
- [ ] Color contrast ratios meet WCAG AA standards (4.5:1 for normal text)
- [ ] Labels clearly associated with inputs
- [ ] Error messages are announced to screen readers
- [ ] Disabled button state is properly communicated

## Implementation Notes

- Use Tailwind CSS utility classes (no new CSS files unless necessary)
- Maintain current form validation logic (Zod schema)
- Ensure error handling and loading states work correctly
- Focus on Excalidraw's clean, light aesthetic (avoid bright gradients, use subtle shadows instead)
- Consider dark mode support in a future story (not included in this AC)

## Testing

- [ ] Render the page in a browser and verify visual alignment with provided Excalidraw reference
- [ ] Test form submission with valid/invalid URLs
- [ ] Verify all error states (empty URL, invalid URL format, network errors)
- [ ] Test loading state and disable behavior
- [ ] Test responsive layout on mobile (375px), tablet (768px), and desktop (1024px+)
- [ ] Verify focus rings appear correctly on all interactive elements (keyboard navigation)
- [ ] Check color contrast ratios with axe DevTools or Lighthouse
- [ ] Test that quick-start example buttons populate the input correctly
