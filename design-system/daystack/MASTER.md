# Daystack Design System — MASTER

## Source of truth for visual decisions

This file records the design decisions for Daystack and supersedes the generic
design-system search output (which was filtered out for this product).

## Brand identity (existing, kept)

Daystack already ships its own brand assets and tokens in
`client/public/brand` (logo SVGs, mark) and `client/src/styles/index.css`
CSS variables. Decisions:

- Colors: indigo/violet primary (`--violet: #5b4bdb`), green done (`--done`),
  amber carry (`--carry`, `--carry-bg`), muted text, line borders,
  paper background. These are semantic tokens mapped into Tailwind via
  `@theme inline` (e.g. `text-violet`, `bg-done`, `border-line`).
- Fonts: headings `Space Grotesk`, body `Inter` (already loaded in
  `client/index.html`).
- Radius: cards `12px` (`--radius-card`).
- Spacing rhythm: 4/8 multiples; page gutters 16px; card padding 16/20px.
- Icons: `@phosphor-icons/react` (installed, full package). No emoji as icons.
  Usage: Nav (`ClipboardText`, `CalendarDots`, `ChartBar`, `Gear`, `Database`,
  `Users`, `SignOut`), Today Check/Skip (`CheckCircle`, `SkipForward`),
  Admin task Edit/Delete (`Pencil`, `Trash`), Admin users Ban/Unban
  (`UserMinus`, `UserPlus`) and test reminder (`Envelope`), Calendar
  prev/next (`CaretLeft`, `CaretRight`).

## Status semantics

| Status | Meaning | Token |
|---|---|---|
| `done` | task completed | `text-done` / dot `bg-done` |
| `carry` | task scheduled but carried into today | `text-carry` / badge `bg-carry-bg` |
| `pending` | task not started | default/muted, outlined |
| `skipped` | task skipped by user | amber |

## Layout rules

- App shell: top nav (logo + links), content max-width per page
  (3xl for lists, 5xl for tables).
- Cards: `card` class + spacing rhythm; no shadows (flat design).
- Buttons: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`,
  `.btn-danger`, `.btn-link`; min height 44px.
- Forms: label above input, error text uses `text-danger`.
- Auth pages: centered card (`flex min-h-screen items-center justify-center`).
- Loading/empty/error states: explicit text, no skeletons.

## Page patterns

- **Landing**: hero (eyebrow, headline, one paragraph, two CTAs) + feature
  cards.
- **Today**: task cards with Week/Phase eyebrow, carried-days note, Check/Skip
  buttons (with `CheckCircle`/`SkipForward` icons); streak line under the heading.
- **Calendar**: month grid (Sun–Sat weekday header, prev/next month buttons,
  day cells with status dots, today highlighted, click a day for its tasks).
- **Progress** (dashboard): stat cards (current streak, best streak, phase
  progress with progress bar, completed x of y); phase progress ring (SVG),
  per-phase completion bars, and a last-7-days activity bar chart. The API
  now returns `phases` as `{ done, total }` per phase and a `last7` array.
- **Settings/Admin**: forms and tables on `card`.

## Pending decisions (awaiting user)

1. Dark mode.
2. Animations/motion beyond existing 120ms color transitions.
3. Admin task edit form redesign (current inline form duplicates the create form).
