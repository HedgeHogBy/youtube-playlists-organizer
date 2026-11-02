# UI Design System Specification

## Purpose

Codifies the Design DNA, visual aesthetics, color palette, typography scales, layout patterns, and accessibility standards for the YouTube Playlist Organizer application.

## Requirements

### Requirement: 11.1 Brand Identity and YouTube Distinction

The user interface SHALL employ a distinctive brand color palette (Primary Blue `#3B82F6`, AI Accent Violet `#8B5CF6`, Success Emerald `#10B981`, Warning Amber `#F59E0B`, Error Red `#EF4444`) and SHALL strictly avoid YouTube red (`#FF0000`) as a primary action color to prevent user confusion.

#### Scenario: Visual brand styling

- **GIVEN** primary UI components (buttons, links, active tabs)
- **WHEN** rendered on screen
- **THEN** primary actions SHALL use blue `#3B82F6` and AI features SHALL use violet `#8B5CF6`
- **AND** YouTube red SHALL ONLY be used for official YouTube logo icons.

### Requirement: 11.2 Typography Hierarchy

The application SHALL use `Inter` for primary body/headings and monospace (`Geist Mono` or `Fira Code`) for API keys, token numbers, and technical data.

Scale:

- Heading 1: `text-3xl font-bold` (30px)
- Heading 2: `text-2xl font-semibold` (24px)
- Heading 3: `text-xl font-semibold` (20px)
- Body: `text-base` (16px)
- Small: `text-sm` (14px)
- Tiny / Badge: `text-xs` (12px)

#### Scenario: Text readability

- **GIVEN** headings and body text on any page
- **WHEN** rendered in the browser
- **THEN** font sizes and line heights SHALL adhere strictly to the typography scale.

### Requirement: 11.3 Accessibility (WCAG 2.1 AA Compliance)

The system SHALL ensure:

1. Minimum contrast ratio of 4.5:1 for normal text and 3:1 for large text.
2. All interactive elements (buttons, inputs, category drop targets) are keyboard navigable.
3. Accessible focus indicators (`focus:ring-2 focus:ring-blue-500 focus:ring-offset-2`).
4. Proper ARIA attributes for dynamic components (`role="alert"`, `aria-live`, `aria-label`).

#### Scenario: Keyboard navigation across UI

- **GIVEN** a user navigating using Tab, Shift+Tab, Enter, and Space
- **WHEN** interacting with playlist cards, buttons, and modals
- **THEN** all elements SHALL receive visible focus rings and respond to standard keystrokes.
