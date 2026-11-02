# Design DNA: YouTube Playlist Organizer

## Design Philosophy

Clean, bright, and approachable interface that feels familiar to YouTube users while maintaining clear visual distinction to prevent confusion. The design should feel like a professional companion tool, not a YouTube clone.

## Color Palette

### Primary Colors

- **Brand Primary**: `#3B82F6` (blue-500) - Main actions, links, primary buttons
- **Brand Secondary**: `#8B5CF6` (violet-500) - Accents, highlights, AI-related features
- **Success**: `#10B981` (emerald-500) - Completed actions, success states
- **Warning**: `#F59E0B` (amber-500) - Cost estimates, caution states
- **Error**: `#EF4444` (red-500) - Errors, destructive actions

### Neutral Colors

- **Background**: `#FFFFFF` (white) - Main background
- **Surface**: `#F9FAFB` (gray-50) - Cards, elevated surfaces
- **Border**: `#E5E7EB` (gray-200) - Dividers, borders
- **Text Primary**: `#111827` (gray-900) - Headings, primary text
- **Text Secondary**: `#6B7280` (gray-500) - Supporting text, metadata

### YouTube Distinction

- Avoid YouTube red (`#FF0000`) as primary color
- Use blue/violet instead of red for primary actions
- Maintain bright, clean aesthetic but with different accent colors

## Typography

### Font Stack

- **Primary**: `Inter, system-ui, -apple-system, sans-serif` - Clean, modern, readable
- **Monospace**: `'Geist Mono', 'Fira Code', monospace` - Code, API keys, technical data

### Scale

- **Heading 1**: `text-3xl font-bold` (30px) - Page titles
- **Heading 2**: `text-2xl font-semibold` (24px) - Section headers
- **Heading 3**: `text-xl font-semibold` (20px) - Card titles
- **Body**: `text-base` (16px) - Default text
- **Small**: `text-sm` (14px) - Metadata, captions
- **Tiny**: `text-xs` (12px) - Labels, badges

## Spacing & Layout

### Container Widths

- **Max Width**: `max-w-7xl` (1280px) - Main content container
- **Card Width**: `max-w-sm` to `max-w-2xl` - Context-dependent
- **Form Width**: `max-w-md` (448px) - Input forms, dialogs

### Spacing Scale

- Use Tailwind's spacing scale consistently: `2, 3, 4, 6, 8, 12, 16, 24`
- **Tight**: `gap-2` (8px) - Related items
- **Normal**: `gap-4` (16px) - Default spacing
- **Relaxed**: `gap-6` (24px) - Section spacing
- **Loose**: `gap-8` (32px) - Major sections

### Padding

- **Cards**: `p-6` (24px) - Standard card padding
- **Buttons**: `px-4 py-2` - Default button padding
- **Page**: `px-4 md:px-6 lg:px-8` - Responsive page padding

## Component Patterns

### Cards

```tsx
// Standard card pattern
<Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
  <CardHeader>
    <CardTitle className="text-xl font-semibold text-gray-900">Title</CardTitle>
  </CardHeader>
  <CardContent className="text-gray-700">Content</CardContent>
</Card>
```

### Buttons

- **Primary**: Solid blue background, white text, medium shadow
- **Secondary**: White background, gray border, gray text
- **Destructive**: Red background, white text
- **Ghost**: Transparent, hover background
- Use consistent sizing: `sm`, `default`, `lg`
- Always include hover and focus states

### Forms

- Labels above inputs, `text-sm font-medium text-gray-700`
- Input borders: `border-gray-300`, focus: `ring-2 ring-blue-500`
- Error states: Red border, red text below
- Helper text: `text-sm text-gray-500` below input

### Progress Indicators

- Use linear progress bars for multi-step processes
- Show percentage and current/total counts
- Color-code by status: blue (in progress), green (complete), amber (warning)
- Include status text and icons

### Badges

- Rounded pills: `rounded-full px-3 py-1 text-xs font-medium`
- Color-coded by type: blue (info), green (success), amber (warning), red (error)
- Use sparingly for status indicators

## Layout Patterns

### Dashboard Grid

```tsx
// Responsive grid for playlist cards
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  {/* Cards */}
</div>
```

### Two-Column Layout

```tsx
// Main content + sidebar pattern
<div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
  <div className="lg:col-span-2">{/* Main content */}</div>
  <div>{/* Sidebar */}</div>
</div>
```

### Modal/Dialog

- Centered overlay with backdrop blur
- Max width: `max-w-2xl`
- Padding: `p-6`
- Close button in top-right corner
- Actions aligned right at bottom

## Iconography

### Icon Library

- Use Lucide React icons consistently
- Size: `w-5 h-5` (20px) for inline icons, `w-6 h-6` (24px) for standalone
- Color: Match text color or use semantic colors

### Common Icons

- **YouTube**: `Youtube` icon (only for YouTube-specific actions)
- **Playlist**: `ListVideo`, `List`
- **Category**: `FolderOpen`, `Tag`
- **AI/Analysis**: `Sparkles`, `Brain`, `Wand2`
- **Success**: `CheckCircle2`, `Check`
- **Error**: `XCircle`, `AlertCircle`
- **Loading**: `Loader2` with `animate-spin`

## Animation & Transitions

### Principles

- Subtle and purposeful, never distracting
- Duration: 150-300ms for most transitions
- Use `transition-all` or specific properties

### Common Transitions

- **Hover**: `hover:shadow-md transition-shadow duration-200`
- **Button**: `transition-colors duration-150`
- **Modal**: `transition-opacity duration-200`
- **Loading**: `animate-spin` for spinners, `animate-pulse` for skeletons

## Accessibility

### Requirements

- Minimum contrast ratio: 4.5:1 for normal text, 3:1 for large text
- All interactive elements keyboard accessible
- Focus indicators: `focus:ring-2 focus:ring-blue-500 focus:ring-offset-2`
- ARIA labels for icon-only buttons
- Semantic HTML: `<button>`, `<nav>`, `<main>`, `<article>`

### Screen Reader Support

- Descriptive button text or `aria-label`
- Status announcements with `aria-live` regions
- Skip links for navigation

## Responsive Design

### Breakpoints

- **Mobile**: `< 768px` - Single column, stacked layout
- **Tablet**: `768px - 1024px` - Two columns where appropriate
- **Desktop**: `> 1024px` - Full multi-column layouts

### Mobile-First Approach

- Start with mobile layout, enhance for larger screens
- Touch targets: Minimum 44x44px
- Readable text without zooming
- Avoid horizontal scrolling

## YouTube Distinction Guidelines

### What to Avoid

- ❌ Red as primary brand color
- ❌ YouTube's exact header/navigation patterns
- ❌ YouTube's thumbnail aspect ratios (use cards instead)
- ❌ YouTube's dark theme as default
- ❌ Mimicking YouTube's player interface

### What to Embrace

- ✅ Familiar card-based layouts
- ✅ Clear hierarchy and information density
- ✅ Thumbnail + metadata patterns (but styled differently)
- ✅ Grid-based content organization
- ✅ Clean, minimal chrome

## Special UI Patterns

### Cost Estimation Display

- Prominent card with amber accent
- Show token count, estimated cost, and breakdown
- Include "Proceed" and "Cancel" actions
- Use monospace font for numbers

### Category Review Interface

- Drag-and-drop enabled cards
- Visual feedback on hover and drag
- Inline editing for category names
- Merge/split/rename actions easily accessible

### Progress Tracking

- Multi-step indicator at top
- Current step highlighted in blue
- Completed steps in green with checkmark
- Real-time progress bar during AI analysis

### Snapshot/Backup UI

- List view with metadata (date, video count, size)
- Download and restore actions
- Validation status indicators
- Preview before restore

## Error States

### Patterns

- Inline errors: Below input with red text and icon
- Toast notifications: Top-right corner, auto-dismiss
- Error pages: Centered message with action button
- Empty states: Illustration + helpful text + CTA

### Tone

- Friendly and helpful, not technical jargon
- Suggest next steps or solutions
- Provide contact/support option for critical errors
