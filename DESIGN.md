# MOTO Webcomic: Design System

The site is the home of the *Mind of Their Own* webcomic. Everything is built from the comic's own art and Bran's **Text and Panelling Bible**: black gutters, landscape 4:3 pages, black typewriter text sitting on white highlight bars, a little robot icon telling you who is speaking, and red annotation ink. The poster trilogy (teal, magenta, amber) supplies the chapter colours.

## Sites compared

UXKIN was not connected, so these were compared from direct familiarity rather than pulled systems.

| Site | What we took | What we left |
|---|---|---|
| GlobalComix reader | Horizontal page mode, page counter, thumbnail strip, keyboard arrows | Busy chrome around the page |
| MANGA Plus reader | Full black stage, tap left or right halves to turn, chrome hides while reading | Vertical default |
| Webtoon episode lists | Big chapter cards with a cover and a number | Vertical scroll reading |
| Spider-Verse marketing sites | Halftone, misregistration, comic SFX as interface | Overloaded colour |

## Look and feel: the comic's own style

The site is drawn the way the pages are drawn. Three textures from the art carry it:

* **Gouache dusk**: the painted pages sit in bruised indigo and violet with a warm lamp glow (the wrecked room page). Backgrounds are layered washes, never flat fills.
* **Hand inked line**: every frame, divider and button outline wobbles slightly, made with an SVG displacement filter so nothing looks ruled with a computer.
* **Pencil rough**: sections that explain or instruct (the Studio, credits) use the rough sketch look: paper, graphite lines, loose hatching.

The bible's rules stay on top: black gutters around pages, typewriter text on white highlight bars, a robot icon for who is speaking, red notes.

## Colour (single dark theme, on purpose: comics read on black per the bible)

| Token | Value | Role |
|---|---|---|
| `--ink` | `#0b0a0f` | Stage and gutters |
| `--dusk` | `#211d31` | Gouache wash, deep |
| `--dusk-2` | `#3a3352` | Gouache wash, mid; cards |
| `--dusk-3` | `#5a5078` | Wash highlights, hover |
| `--lamp` | `#f1d48c` | Lamp glow: focus, highlights, links |
| `--bolt` | `#a8344a` | Crimson from the bolt: secondary accent |
| `--steel` | `#5873a6` | Blue steel from the bolt: info |
| `--paper` | `#efe8d8` | Caption bars, rough paper sections, primary text |
| `--graphite` | `#2b2a2e` | Pencil line on paper |
| `--paper-dim` | `#b3ab9b` | Secondary text |
| `--signal` | `#e5262e` | Bible red: notes, live states, primary action |
| `--amber` `--teal` `--magenta` | `#e3a23b` `#2e9ca3` `#d43ba2` | Poster chapter colours only |
| `--ok` | `#4fbf7c` | Studio saved and published states |

Rules: red is for actions and notes. Lamp is for focus and glow. Chapter colours only tag chapters and posters. Text on paper bars is always `--ink`.

## Typography

| Role | Face | Notes |
|---|---|---|
| Display and SFX | Special Elite | Worn typewriter ink. Echoes the bible's typed text but with the grit of the painted pages. SFX get a roughen filter |
| Captions and dialogue | Courier Prime (bold for dialogue) | The bible's voice, black on paper highlight bars |
| Interface and body | Atkinson Hyperlegible | Chosen for the Studio so Bran can read every control quickly |

Scale (rem): 0.75, 0.875, 1, 1.25, 1.5, 2, 3, 4.5, clamp(3rem, 10vw, 8rem) for hero. Uppercase labels get 0.12em tracking.

## Signature components

* **Caption bar**: Courier Prime on a `--paper` highlight with a robot speaker icon. Used for section intros, exactly like the bible's dialogue.
* **Red note**: small Courier text in `--signal`, used the way Bran annotates.
* **Inked panel**: black gutter, wobbly paper keyline drawn through the ink filter, square corners.
* **Wash card**: dusk gouache gradient with paper grain on top.
* **Hatching**: diagonal pencil hatching for empty states and dividers.

## Spacing and shape

4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Side gutter `clamp(16px, 4vw, 56px)`. Pages are always displayed at 4:3 unless a page is marked as a spread (8:3).

## Motion

* Intro: radio static, typed caption, speed line burst, panels slam in, panels fly into 3D space, logo stamp. Skippable, plays once per visit, replaced by a still for reduced motion.
* Page turn: 3D leaf rotating around the spine, 700ms, follows the finger or mouse when dragged.
* Everything else: 200 to 300ms ease out.

## Decisions left to Kyle and Bran

1. Reading direction is left to right (the bible's gutter examples read that way). It is one switch in the Studio if Bran wants manga style right to left.
2. Chapter 1 is seeded with the six pages in the redesign folder, including two roughs. Swap or hide them in the Studio.
3. Only one video (the animatic) was on the old site. Bran can add the other MOTO videos from the Studio's Videos tab with a YouTube link.
