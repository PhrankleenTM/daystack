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
- Icons: no icon library. Current UI is text-labeled buttons only. Adding an
  icon set (e.g. Phosphor/Heroicons) is a pending decision; no emoji as icons.

## Status semantics

| Status | Meaning | Token |
|---|---|---|
| `done` | task completed | `text-done` / dot `bg-done` |
| `carry` | task scheduled but carried into today | `text-carry` / badge `bg-carry-bg` |
| `pending` | task not started | default/muted, outlined |
| `skipped` | task skipped by user | amber |

## Layout rules

- App shell: left nav (logo + links), content max-width per page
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
  buttons; streak line under the heading.
- **Calendar**: month grid/list of day rows with status chip.
- **Progress**: stat cards (current streak, best streak, phase progress with
  progress bar, completed x of y) + phase breakdown list.
- **Settings/Admin**: forms and tables on `card`.

## Pending decisions (awaiting user)

1. Icon set (none installed today).
2. Dark mode.
3. Animations/motion beyond existing 120ms color transitions.
4. Admin task edit form redesign (current inline form duplicates the create form).
