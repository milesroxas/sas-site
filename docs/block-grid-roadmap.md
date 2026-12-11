# Block layout grid roadmap

Status: contract defined, Phase 1 (Section heading) and Phase 2 (Media and content + Statement) shipped 2026-09-02. Rich text (2026-09-03), FAQ (2026-09-03) and Insight list (2026-09-04, the first block to use a `BlockGrid` subgrid) were born on the contract. Tabs (2026-09-04) was migrated onto it as it joined the run (reorg B5). Phase 3 (Pair offset, Caption) pending. Zero schema: this is presentational only, no migrations, no admin changes. Agents: read this doc before any block layout/grid task instead of re-auditing the block system. Companion to [blocks-reorg-roadmap.md](blocks-reorg-roadmap.md), which owns taxonomy, Sections, and admin naming; this doc owns how the same blocks lay out horizontally.

Scope: the nine reorganized blocks (Section heading, Media and content, Media groups) plus Rich text (Text group, added 2026-09-03 straight onto the contract), Story beats (Text group, 2026-09-20, likewise, Work and Lab Pages only), FAQ (Interactive group, 2026-09-03, likewise), Insight list (Lists group, 2026-09-04, likewise) and Tabs (Interactive group, moved onto the grid 2026-09-04). Carousel entered the taxonomy with FAQ (reorg Phase B3) but is not a grid block: an embla track is a bespoke shell, so it keeps its own layout (G5). Blocks outside the reorg (heroes, featured work, galleries, forms) keep their bespoke layouts until they enter the taxonomy.

---

## 1. Ground truth (audited 2026-09-02)

Before this work there was no shared horizontal system. Five competing truths across nine blocks:

| Truth | Blocks | Example |
|---|---|---|
| 12-column grid, `lg` mount | Standard (Split layout), Offset | `lg:grid-cols-12 lg:gap-24`, `col-span-6` + `col-span-4 col-start-9` (pattern duplicated verbatim in both files) |
| Bespoke fraction tracks | Standard (Left), Stacked, Pair, Pair offset | `md:grid-cols-[12.9%_minmax(0,61%)_1fr]` (Paper-frame pixels as percentages), `[1fr_1fr_0.5fr]`, `[2fr_1fr]`, `[minmax(0,1fr)_minmax(0,0.5fr)_minmax(0,0.25fr)]` |
| Fixed rem track | Split narrow | `md:grid-cols-[minmax(0,1fr)_17rem]` |
| Even halves + max-width clamp | Split | `md:grid-cols-2` with `max-w-xl` on the text cell |
| Flex + measure | Statement, Caption, Standard (Centered, Statement) | `flex justify-end` + `max-w-2xl`; `mx-auto max-w-3xl` |

Supporting symptoms of the same disease:

- Gap zoo: `gap-4`, `gap-6`, `gap-8`, `gap-12`, `gap-24`, mixed per breakpoint per block.
- Breakpoint zoo: side-by-side layout mounts at `md` in some blocks, `lg` in others.
- Width by three unrelated mechanisms: column spans, `max-w-*` clamps, and `w-4/5` fractions, sometimes two of them on the same element (Pair: `max-w-80 md:max-w-lg` inside a `1fr` track, plus `pr-8 md:pr-24` as air).
- Offsets by four mechanisms: spacer `<div aria-hidden>`, trailing phantom tracks (`0.5fr`, `0.25fr`), `ml-auto`, and padding.
- Container inconsistency: `Container` component (Standard, Stacked), raw `div.container` (Offset, Split, Split narrow, Pair, Caption), raw `px-gutter lg:pe-0` (Pair offset).
- `eyebrowClassName` restated locally in `StandardView` instead of imported from `shared/typography` (tracking value differs: `0.2em` vs the shared one).

None of this is authorable; it is all presentational code, so it can change block by block with no schema or content impact.

---

## 2. The contract

One grid, stated once, everywhere:

- **`BlockGrid`** (`src/blocks/shared/grid.tsx`) is the only place the grid is defined: `grid grid-cols-1 gap-grid md:grid-cols-8`.
- **8 equal columns** (`minmax(0, 1fr)` via `grid-cols-8`), mounting at **`md`**; a single column stack below.
- **Two gap tokens** in `globals.css` `@theme`: `--spacing-grid-column`, the column gap, fluid from `2rem` at 768px to `3rem` (the outer page gutter) at 1440px, consumed as `gap-x-grid-column`; and `--spacing-grid`, the row/stack gap, fixed `2rem`, consumed as `gap-grid`. `BlockGrid` writes `gap-grid gap-x-grid-column`. Anything that restates column geometry (Poster list's `--poster-col`, Split's `-ms-grid-column`) reads the column token. Tune the tokens, never a call site. (2026-11-24: one fixed `2rem` left the inner gap narrower than the page margin, and columns read as touching on wide screens.)
- The grid sits **inside the page column** (`container`, 96rem + gutters), so column 1 begins at the page gutter. At the 1440px inner width a column is 152px.
- Blocks place children with plain Tailwind utilities: `md:col-start-*` and `md:col-span-*`. That is the whole API.
- A cell that holds a run of its own cells (a list beside a heading) is `<BlockGrid subgrid>`: it adopts the columns it spans from the parent, so its children place on the same tracks with the same gap and nothing is restated. Below `md` it stacks like any grid. `as` picks the element (`ol`/`ul` for lists, `li` for a row of lanes inside one). A subgrid may hold a subgrid when a cell of the run is itself lanes on page columns (the Insight list ledger row); both adopt the page tracks.

Division of labor (each concern has exactly one owner):

| Concern | Owner |
|---|---|
| Track list, column count, gaps, mount breakpoint | `BlockGrid` + `--spacing-grid-column` / `--spacing-grid` |
| Horizontal width of a thing | its column span |
| Horizontal offset of a thing | its start column |
| Vertical rhythm inside a text cluster | `text-stack` (em ladder, globals.css) |
| Vertical rhythm between grid cells | the grid's row gap (same token) |
| Vertical rhythm of the block itself | `Section` / `SectionBand` (`BAND_SPACING`, blocks-reorg doc) |
| Reading measure of centered prose | `max-w-*` (allowed only where the layout is measure-based, not grid-based; see rules) |

Rules (Tailwind philosophy: utilities compose at call sites, systems live once):

1. Never restate `grid-cols-8`, the gap, or the breakpoint at a call site. If a block cannot express its layout on `BlockGrid`, that is a contract conversation (open decision below), not a local override.
2. No `max-w-*` on grid cells. A cell's width is its span. `max-w-*` survives only in measure-based layouts (centered stacks), inside prose, and as the reading column's 624px measure in `readingColumnClassName` (the one grid cell with a cap, decided 2026-12-11).
3. No spacer cells, phantom tracks, `ml-auto`, or padding-as-offset. Offsets are `col-start-*`.
4. No arbitrary track values (`grid-cols-[...]`) in the nine blocks.
5. Asymmetry is columns: a 2:1 split is span 5 + span 3 (media heavy) or span 4 + span 3 with a rest column, never `2fr/1fr`.
6. Vertical art direction (the Offset block's `md:pt-24` drop) stays a call-site utility; the grid does not own it.

### Section heading defaults

The default Standard arrangement (Layout: Offset) on the 8-column grid:

- Heading cluster (eyebrow + heading): starts column 2, spans 4 (columns 2-5).
- Body: spans 3, under the heading, same start (columns 2-4).

Layout: Left (added 2026-09-04) is the same stack flush with the page column: heading columns 1-4, body columns 1-3. Offset was stored as `left` until 2026-09-04; rows migrate `left` -> `offset` so nothing re-renders.

Layout: Prose (added 2026-09-20) borrows the Story beats reading column so a heading can open a passage of beats without the copy stepping sideways: the whole cluster (eyebrow, heading, deck) is one cell on the reading column, spaced by `text-stack`.

Prose sizes its heading on the shared prose ladder (`proseHeadingClassNames` in `src/blocks/shared/typography.ts`, the same ladder Rich text's prose headings use): `text-subheading` / `text-lead` medium / `text-body` medium for the `headingLevel` select (h2 / h3 / h4, shown only for Prose), with the deck at `text-body`. It also owns the gap below it: `pb-10 -mb-16 md:pb-14 md:-mb-24` cancels the following band's `normal` top step and restates two body lines (56px; 40px below `md`), so the heading binds to its passage instead of sitting 96px off it. The pull is on the block's own root, not the `Section`, because a Prose heading nested in a Section renders `bare`.

---

## 3. Per-block migration map

| Block (admin name) | Component | Before | After (8-col) | Status |
|---|---|---|---|---|
| Standard, Offset (stored `left` before 2026-09-04) | `section-heading/standard/StandardView.tsx` | `md:grid-cols-[12.9%_minmax(0,61%)_1fr]` + spacer div + `max-w-120` body inside `text-stack` | heading cols 2-5, body cols 2-4 as its own cell | DONE 2026-09-02 |
| Standard, Left | same file | new 2026-09-04 | heading cols 1-4, body cols 1-3 | DONE 2026-09-04 |
| Standard, Prose | same file | new 2026-09-20 | one cell on the reading column; prose ladder by `headingLevel`, deck `text-body`, bottom pull onto the passage; same column as a Story beat (`text/story-beats/Component.tsx`) | DONE 2026-09-20 |
| Standard, Split | same file | `lg:grid-cols-12 lg:gap-24`, span 6 + span 4 start 9 | heading cols 1-4, body cols 6-8; mounts `md` (was `lg`) | DONE 2026-09-02 |
| Standard, Centered / Statement | same file | centered `text-stack` + reading measures (`max-w-3xl` / `max-w-160` / `max-w-xl`) | unchanged: measure-based by design, exempt per rule 2 | DONE (no change) |
| Offset | `section-heading/offset/Component.tsx` | duplicated 12-col pattern, `lg` mount, `lg:pt-24` | heading cols 1-4, body cols 6-8 + `md:pt-24`; mounts `md` | DONE 2026-09-02 |
| Stacked (`fullMedia`) | `media-and-content/stacked/StackedView.tsx` | content row `md:grid-cols-[1fr_1fr_0.5fr]` then `lg:max-w-3xl lg:grid-cols-2` + `lg:ml-auto` | heading cols 1-3, body cols 4-6 (right layout: heading 4-5, body 6-8, per design); contained media spans all 8 on the same grid, full-width media stays edge to edge with the content re-entering the page column | DONE 2026-09-02 |
| Split (`mediaContentSplit`) | `media-and-content/split/SplitView.tsx` | `md:grid-cols-2` + `max-w-xl` text clamp | side by side from `lg` (stacked below: at `md` the half beside the media set 34-42 characters a line); media cols 1-4 (mirrored 5-8) on the grid; the content cell runs from the media edge to the screen edge (`-ms-grid` plus `-me-(--container-inset)` inside a `container-bleed` wrapper, `px-gutter`) and the text stack is centered in it, capped at `max-w-lg` at every width (about 60 characters of `text-body`), so the copy sits midway between the media and the browser edge (2026-11-24, user call). Cells center on each other vertically (`lg:items-center`) | DONE 2026-09-02 |
| Split narrow | `media-and-content/split-narrow/SplitNarrowView.tsx` | `md:grid-cols-[minmax(0,1fr)_17rem]` | media spans 5 at `md` and 6 from `lg`, text takes the rest (3, then 2): the `lg` pair matches the old 17rem column at the design width, and holding 3 columns at `md` keeps the copy readable where 2 would be too tight | DONE 2026-09-02 |
| Pair (`imagePair`) | `media-and-content/pair/PairView.tsx` | `md:grid-cols-[2fr_1fr]` + `max-w-80`/`max-w-lg` + `pr-8 md:pr-24` | landscape 5 cols, portrait 3; text in row 2 spanning 3 from its figure's start column; `pr` and `max-w` air hacks gone | DONE 2026-09-02 |
| Pair offset (`splitImageOffset`) | `media-and-content/pair-offset/PairOffsetView.tsx` | `px-gutter lg:pe-0` + `[1fr_0.5fr_0.25fr]` tracks + `w-4/5` | hardest: right-bleed is a container concern (`container-bleed-e` family), not a grid concern; separate the bleed shell from an inner 8-col placement | Phase 3 |
| Statement | `media/statement/Component.tsx` | flex `justify-start/end` + `max-w-2xl` | caption cols 1-4 (left) / 5-8 (right); contained media spans all 8 on the same grid, full-bleed media edge to edge with the caption re-entering the page column | DONE 2026-09-02 |
| Caption (`mediaBlock`) | `media/caption/Component.tsx` | `mx-auto max-w-3xl` / `max-w-md` per `size` | candidate to stay measure-based (centered figure); decide with D7 of the reorg doc (its `size` field redesign) | Phase 3 |
| Rich text (`richText`) | `text/rich-text/Component.tsx` | new block (2026-09-03) | body on the reading column (`readingColumnClassName`: from col 3, up to col 8, capped at 624px since 2026-12-11); prose mode, `text-body`. Insights added from the editor (2026-09-04) split the body into cells: each prose run on the reading column, an insight run is a subgrid at col 3 spanning 4 (one insight fills it, two share it) or 6 (three or more, three per row, out to col 8). A Pill list (2026-09-04) is a cell on the reading column like the prose | DONE 2026-09-03 |
| Story beats (`storyBeats`) | `text/story-beats/Component.tsx` | new block (2026-09-20) | body on the reading column (`readingColumnClassName`: from col 3, up to col 8, capped at 624px since 2026-12-11), the same as Rich text, so a resolved story beat and an authored passage sit on the same line. Copy is `text-body`; the `variant` type-size select was retired 2026-11-20 (hidden, ignored, column awaits a migration). An optional editor `heading` (never resolved from the story record) sits on the same column at the Prose heading scale (`proseHeadingClassNames`, `headingLevel` h2 / h3 / h4, default h3), spaced by `text-stack`. Work and Lab Pages only: the copy is the page's canonical story record | DONE 2026-09-20 |
| FAQ (`faq`) | `interactive/faq/Component.tsx` + `Component.client.tsx` | new block (2026-09-03, Paper `Block=FAQ, Layout=Compact`) | header row: heading cluster cols 1-4, contact prompt + link cols 5-8 right-set (`justify-self-end`), bottoms aligned; question columns on a second `BlockGrid` as two span-4 cells (656px each at the design width, exactly the frame), `gap-y-0` so the two cells stack into one continuous list below `md` (the second drops its top rule there). Inside a row, the glyph is a fixed-width flex slot (`w-5`), not a track; the answer keeps the question lane with scale padding (`pe-11`). The two-digit index lane was removed 2026-11-24 | DONE 2026-09-03 |
| Tabs (`featureTabs`) | `interactive/tabs/Component.tsx` | `grid gap-12 lg:grid-cols-3 lg:gap-8`, copy in one track and a `min-h-80 lg:min-h-[390px]` fill plate in two; raw `div.container`; caption card `max-w-[283px]` | strip of centered heading-sized triggers, then one `BlockGrid` per panel: from `lg` copy column cols 1-3 (`justify-between` pins the statement to the plate's top and the included list to its bottom, since cells stretch to the row) and media plate cols 4-8 at 16:9; at `md` both cells span all eight and stack (three columns of a 768px page cannot hold a heading, and a 16:9 plate there is shallower than its caption card), the plate at 3:2 below `lg`; strip and panels stack on a flex column `gap-12 md:gap-16` (G6; a `gap` rather than `space-y` since 2026-09-08, because the small tab size's rail carries a layout-neutral `-my-1 / py-1` pair that a `space-y` margin would lose to); `tabSize: small` (2026-09-08) steps the triggers down to `text-lead` on one non-wrapping row that bleeds to the gutter and pans (`overflow-x-auto`, `scroll-fade-x`, `justify-center-safe`) for five or more tabs; caption card `max-w-72` | DONE 2026-09-04, small 2026-09-08 |
| Carousel (`carousel`) | `interactive/carousel/Component.tsx` | bespoke embla track, `Container` for the contained width | not a grid block; joined the Section run (reorg B3) via `bare` only | exempt (G5) |
| Insight list (`insightList`) | `lists/insight-list/Component.tsx` | new block (2026-09-04, Paper "featureStatementGrid v2 proposal", both frames; `ledger` 2026-09-06 from "featureStatementGrid v2 compact ledger") | one grid, three arrangements. The list is always a `BlockGrid subgrid` cell in columns 3-8 (an `ol`), so each insight spans real page columns. `side`: heading cluster cols 1-2, two insights per row at span 3 (484px at the design width against the frame's 477). `stacked`: heading cols 1-4, the list drops to the next row with three insights at span 2 (312px against 299). Insight rows are separated by the grid's row gap (the frame's 32px bottom padding is exactly the token, so the cell carries only `border-t pt-5`); the mark sits above the copy with its box sized by `markSize` (`size-7`/`10`/`14`); the two-digit ordinal beside it was removed 2026-11-24. `ledger`: heading cols 1-2, one insight per row at span 6, each row itself a `BlockGrid subgrid` (`li`) of two span-3 lanes: mark + title (cols 3-5, 484px against the frame's 40 + 24 + 372) and description (cols 6-8; the frame's trailing ordinal was dropped 2026-11-24, the rules already count the rows). The list closes its row gap (`gap-y-0`) and each row carries `border-t py-5`, so rows meet at their rules like the frame. Lanes align on first baseline (`items-baseline`) so the description reads level with the title at any mark size; the title is the title lane's only baseline participant (`self-baseline`, so the lane's baseline is the title's, not the empty mark box's) with a `min-h` matching the mark size (`MARK_SIZE_CLASS[size].line`) and its text centered, so a one-line title centers on the mark and a wrapped one hangs beside it | DONE 2026-09-04, ledger 2026-09-06 |
| Media showcase (`caseStudyMediaShowcase`, Work shell) | `media/media-showcase/Component.tsx` + `MediaShowcaseGrid.tsx` | `container mx-auto`, heading `mb-6`, introduction centered by prose `mx-auto max-w-3xl` off the heading's edge, figures on `grid gap-6 md:grid-cols-2`, credits `text-xs opacity-70` | one `BlockGrid`: heading cols 1-4 (`text-heading`: a shell opens its own band), introduction cols 1-3 at `text-body`, media cell all 8 as a subgrid; `grid` layout puts figures on 4 columns each, the other stacked layouts on all 8; `horizontal` stays a snap rail (a shell, like Carousel) on the column gap token; captions and credits on `captionClassName` | DONE 2026-12-11 |

Phase 3 column proposals are starting points to be tuned visually per block, the same way Left was specified. The contract (section 2) is the fixed part; spans are art direction, and the shipped Phase 2 spans remain tunable per block.

Placement gotcha learned in Phase 2: auto-placement only moves forward. In a mirrored layout the media cell stays first in source order (mobile stacks media first) but sits in later columns, so the following cell would wrap to the next row. Pin both cells with `md:row-start-1` whenever a later-column cell precedes an earlier-column one.

Learned with Insight list: a heading beside a multi-row list cannot be one row of cells (the heading would size row 1) and cannot be a nested eight-column grid (its columns would not line up). `grid-cols-subgrid` on the list cell is the mechanism the contract wanted: the cell spans six columns and its children place on those same six tracks. Tailwind-merge lets `md:grid-cols-subgrid` replace `md:grid-cols-8`, which is what the `subgrid` prop does.

Gotcha learned with the Insight list ledger: a flex lane's baseline is its first item's when nothing in it participates in baseline alignment, and Chromium takes the visually first item under `flex-row-reverse`, so an empty mark box (which has no baseline) leading the lane drags cross-lane `items-baseline` to the box's bottom edge. Give the text item `self-baseline` instead: the lane's baseline becomes that item's regardless of source or visual order.

Gotcha learned with FAQ: two cells that must read as one continuous stack below `md` (a list split across two columns) cannot share a grid with cells that need the row gap (the header row). Give them their own `BlockGrid` with `gap-y-0` and stack the grids with a scale `space-y-*` on the container; the row gap is moot from `md`, where they sit on one row. Independent columns of variable-height rows also cannot be placed cell-per-row, since a grid row sizes to its tallest cell and the columns would lock heights together.

---

## 4. Rollout

### Phase 1: system + Section heading. DONE 2026-09-02

- [x] `--spacing-grid: 2rem` token in `globals.css` `@theme` (single gap value, `gap-grid` utility).
- [x] `src/blocks/shared/grid.tsx`: `BlockGrid`, the one grid definition.
- [x] Standard Left rebuilt per the default spec (heading 2-5, body 2-4). Spacer div and `max-w-120` gone; body is a grid cell, so the heading-to-body gap is now the grid token instead of `text-stack`'s 1em step.
- [x] Standard Split and Offset mapped from 12-col to 8-col (4 + 3 with one rest column; proportions match the old 6/12 + 4/12 start 9). Mount moved `lg` to `md`.
- [x] Centered and Statement layouts left measure-based on purpose.

Visual deltas accepted in Phase 1: side-by-side from `md` instead of `lg` on Split/Offset; stack gap on mobile now `2rem` (was `3rem`); Left heading narrower per the new spec (spans 4 of 8, was 61%).

### Phase 2: Media and content + Statement. DONE 2026-09-02

- [x] Stacked, Split, Split narrow, Pair, Statement onto `BlockGrid` per the map above. Spans follow the proposals; tune visually per block as needed.
- [x] Container usage unified: all five now use the `Container` component (raw `div.container` gone from the seven grid-compliant blocks) and the local width/air hacks (`max-w-xl`, `max-w-3xl`, `max-w-2xl`, `max-w-80`/`max-w-lg`, `pr-8`/`pr-24`, `ml-auto`) are deleted.

Visual deltas accepted in Phase 2:

- Every gap standardized to the token: Split's `md` gap was 3rem, Pair's 1.5rem, Statement's media-to-caption 1.5rem, Stacked's mobile heading-to-body 1rem; all now 2rem.
- Pair figures no longer resolve to exactly equal heights: the old `2fr/1fr` tracks made 16:10 and 4:5 match; 5+3 columns approximate it and the portrait runs a little taller. If equal bottoms matter, that is a span/aspect tuning conversation, not a grid exception.
- Statement caption width is now span 4 (~656-704px in the page column) instead of `max-w-2xl` (672px); near-identical at the design width.
- Split narrow text column is wider at `md` (3 columns) than the old fixed 17rem, converging from `lg`.

### Phase 3: the holdouts

- [ ] Pair offset: split the right-bleed shell from the inner grid, then place on `BlockGrid`.
- [ ] Caption: decide grid vs measure with reorg D7.
- [ ] `StandardView` local `eyebrowClassName` reconciled with `shared/typography` (one tracking value).

### Phase 4: enforcement (after all nine comply)

- [ ] Grep gate or lint rule: no `grid-cols-[` arbitrary tracks and no `grid-cols-12` inside `src/blocks/` for the nine block directories.
- [ ] Remove the `@source inline("lg:col-span-*")` safelist entries in `globals.css` if the 12-col consumers are gone (they exist for rich-text column embeds; verify before deleting).

---

## 5. Open decisions

| # | Decision | Recommendation |
|---|---|---|
| G1 | `--spacing-grid` value | `2rem` shipped. Revisit once against a media-heavy page; candidates are `1.5rem` (denser media grids) or `var(--spacing-gutter)` (locks gap to the page gutter, makes it responsive 1rem/3rem, but also makes the mobile stack gap 1rem, too tight) |
| G2 | Row gap = column gap | Shipped as one token both axes. If media rows need more air than columns, add `gap-y-*` at the call site per block (art direction), not a second token |
| G3 | Should Centered/Statement snap to the grid (e.g. span 6 centered = cols 2-7)? | No for now: centered prose is measure-driven; a 6-column span at 2xl is wider than the reading measure. Revisit only if the two systems visibly disagree on a page |
| G4 | Full-bleed media inside grid blocks (Stacked `width: full`, Statement `imageWidth: full`) | Bleed stays a container/shell concern; the grid only ever lives inside the page column. Media escapes the container, content re-enters it and the grid |
| G5 | Do blocks outside the nine adopt `BlockGrid`? | Only when they enter the taxonomy (reorg Phase E), and only if their layout is placement, not a shell. Carousel entered the taxonomy in B3 and stays exempt: an embla track owns its own geometry. Do not migrate heroes/galleries opportunistically |
| G6 | More than one `BlockGrid` in a block | Allowed when two regions need different row gaps (FAQ: header row on the token, list with `gap-y-0`). Stack them with a scale `space-y-*`; never nest a second eight-column grid inside a cell (see G7 for the one nesting that is right) |
| G7 | A cell that is itself a run of cells | `<BlockGrid subgrid>` on the cell (Insight list). The subgrid adopts the parent's tracks and column gap, so spans inside it are page columns. Its row gap is the same token. A subgrid is the only grid a cell may contain, at any depth: a row of the run that is itself lanes on page columns is a subgrid too (Insight list ledger `li`), never a fresh track list |

---

## Appendix: how to lay out a block on the grid

```tsx
import { BlockGrid } from '@/blocks/shared/grid'

// inside the block's container:
<BlockGrid>
  <div className="text-stack md:col-span-4 md:col-start-2">
    {/* eyebrow + heading */}
  </div>
  <div className="md:col-span-3 md:col-start-2">
    {/* body */}
  </div>
</BlockGrid>
```

- Width = span. Offset = start. Nothing else.
- A list beside a heading: `<BlockGrid as="ol" className="md:col-span-6 md:col-start-3" subgrid>` as the cell, items inside with `md:col-span-*` only.
- Below `md` cells stack in source order with the same gap; order cells for the mobile reading order and use `md:order-*` only if the desktop placement must differ.
- The block still owes its band to `Section` (spacing/theme) and its copy rhythm to `text-stack`; the grid owns only horizontal placement.
