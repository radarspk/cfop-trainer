# CFOP Trainer

A complete Rubik's Cube speedcubing trainer for the CFOP method. Learn and practise Cross, F2L, OLL and PLL — all in a single HTML file with no dependencies.

**[Live Demo](https://radarspk.github.io/cfop-trainer/)**

## Features

### Learn
- **Guided learning path** — from beginner 2-look (16 algorithms) to full CFOP (119 algorithms)
- **Interactive 3D cube** — drag to rotate, step through algorithms move-by-move
- **F2L** — all 41 cases with two solutions each (shortest + intuitive)
- **OLL** — 57 cases grouped by yellow-sticker shape, with 2-look subset
- **PLL** — 21 cases with arrow diagrams and colour recognition tips
- **Trigger patterns** — algorithms broken down into named finger tricks (sexy move, sledgehammer, etc.)

### Practise
- **Timer** — scramble generator, solve times, Ao5/Ao12 averages, optional 15s inspection and stage splits (Cross/F2L/OLL/PLL)
- **Recall drill** — random case recognition under time pressure with spaced repetition (smart review)
- **Attack mode** — run every PLL or OLL back-to-back against the clock with random colourings
- **Per-algorithm timer** — "Time it" on every case card tracks your speed for that specific algorithm
- **Progress dashboard** — solve time graphs, stage breakdown, slowest algorithms, most missed cases

### Tools
- **Case finder** — colour in stickers to identify any F2L, OLL or PLL case
- **CFOP Solver** — enter your cube (paint stickers or type a scramble) and get a full CFOP solution
- **Cross trainer** — plan the cross blindfolded, compare with the optimal solution
- **Pair trainer** — practise finding and inserting F2L pairs from scrambled positions

### Design
- **15 colour themes** — Light, Dark, Midnight, Mint, Sunset, Contrast, Neon, Aurora, Ocean, Forest, Terminal, Sakura, Lavender, Paper + system auto
- **Responsive** — works on desktop and mobile
- **Offline-ready** — single HTML file, no server needed
- **Local storage** — progress, learned cases and times saved in the browser

## Getting Started

No build step required. Just open `index.html` in a browser.

```bash
# Clone and open
git clone https://github.com/radarspk/cfop-trainer.git
cd cfop-trainer
open index.html
```

Or deploy to GitHub Pages — the repo is a single `index.html` and works as-is.

## Tech Stack

- **Single HTML file** (~300 KB) — all CSS, JavaScript and SVG inline
- **3D cube rendering** — custom Canvas/WebGL renderer
- **No frameworks or dependencies** — vanilla HTML/CSS/JS
- **Fonts** — Barlow Condensed, IBM Plex Sans, IBM Plex Mono, IBM Plex Sans Thai (loaded from Google Fonts)

## Algorithm Coverage

| Stage | Cases | Beginner (2-look) |
|-------|------:|-------------------:|
| Cross | — | intuitive |
| F2L | 41 | intuitive |
| OLL | 57 | 10 |
| PLL | 21 | 6 |
| **Total** | **119** | **16** |

## License

MIT

---

Made by [Radar](https://github.com/radarspk)
