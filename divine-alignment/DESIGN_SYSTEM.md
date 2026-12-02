# Design system

Editorial, quiet luxury, in the family of The Simpli Edit. All tokens are CSS custom properties in `src/app/globals.css`.

## Color

| Token | Value | Use |
|---|---|---|
| `--cream` | #F5F0E8 | Page background |
| `--warm-white` | #FAF9F6 | Surfaces, inputs, sidebar |
| `--gold` | #C9A96E | Rules, progress fill, active markers. Decorative only, never body text |
| `--obsidian` | #0D0D0D | Primary text, primary buttons |
| `--taupe` | #B5A596 | Decorative details only |
| `--ink-soft` | #4A433C | Secondary text (about 8.9:1 on cream) |
| `--ink-faint` | #6B6158 | Tertiary text (about 5.6:1 on cream) |
| `--gold-ink` | #7A5F30 | Gold-toned text such as eyebrows (about 5.3:1 on cream) |
| `--alert-ink` / `--alert-wash` | #7D3B2A / #F6E6DF | Gentle attention. Never alarm red |

Gold and taupe fail contrast for text, so text that should read as gold uses `--gold-ink`.

## Type

- **Cormorant Garamond** for headlines, numbers and italic editorial moments (affirmations, empty states).
- **Jost** for interface, body, labels and navigation. Labels are small caps-style: uppercase, 0.12 to 0.24em tracking.
- Both fonts are bundled from `@fontsource`, so the app makes no requests to Google.

## Layout and details

- Thin 1px gold rules under section headings. Generous negative space. Content max width 1120px.
- Desktop: fixed left sidebar. Under 1024px: top bar plus a five-item bottom bar (Today, Goals, Tasks, Dates, More) with a full-screen menu.
- Cards are used sparingly; most content sits on the page with rules between items.
- Progress is a 2px line. Unknown progress is a dashed line with the reason in words, never 0%.
- Badges: thin outlined capsules. Gold outline for proposed, target, tentative. Green wash for approved. Solid for completed.
- Countdowns are large Cormorant numerals, only for confirmed exact dates.
- Focus rings are a gold ring offset by warm white. Touch targets are at least 40px.

## Copy

- No em dashes. Calm, warm, specific. No banned words from the parent repo's list.
- Empty states say what is true ("Not yet measurable") and what will make it measurable.
- Overdue work is "past due" with "reschedule, release or finish". Cancelled tasks are labeled "Released".

## Not yet built

Visual Action Board collage, charts (a restrained charting approach will follow the dataviz rules in a later phase), print and PDF styling beyond basic print rules, dark mode.
