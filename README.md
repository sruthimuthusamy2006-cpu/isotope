# Isotope Pantograph

A polished, four-zone 2D platform adventure built with vanilla HTML, CSS, and JavaScript Canvas. No package installation or build step is required.

## Play locally

1. Download the repository ZIP from GitHub and extract it.
2. Open the extracted folder.
3. Double-click `index.html` to launch the game in a modern browser.

You can also serve the folder with a local static web server. The game has no build dependencies.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move left | Left arrow / A | Left button |
| Move right | Right arrow / D | Right button |
| Jump | Space / Up / W | Jump button |
| Pause / resume | Escape | Pause button |

## Objective

Explore each research zone, collect the required isotope cells, gather optional golden bonus crystals, avoid moving security drones, and reach the exit portal. The portal remains locked until the isotope target is met. Each zone has three lives. Completing a zone grants a 500-point bonus and unlocks the next zone.

## Research zones

1. **Neon Lab — Beginner:** introductory platform route and slower drones.
2. **Cryo Vault — Intermediate:** tighter jumps, more patrols, and a higher isotope target.
3. **Solar Reactor — Advanced:** longer platform route, additional drones, and more bonus crystals.
4. **Quantum Core — Expert:** final route, fastest patrols, and the largest isotope requirement.

Each zone has its own palette, platform arrangement, collectible layout, patrol routes, and difficulty settings.

## Features

- Main menu, zone selection, instructions, settings, pause, restart, game-over, zone-complete, and final-victory screens.
- Platform collision and gravity-based jumping.
- Four progressively challenging levels with locked/unlocked progression.
- Isotope collection, bonus crystals, score, lives, and local best-score saving.
- Keyboard and touch controls.
- Synthesized sound effects with a sound toggle.
- Responsive layout and reduced-motion support.
- No external game engine, package manager, or downloaded assets required.

## Project structure

- `index.html` — accessible page structure, HUD, canvas, and touch controls.
- `style.css` — responsive visual system, menus, buttons, and HUD.
- `game.js` — level data, physics, collisions, rendering, UI state, progression, persistence, and sound.

## Progress storage

Best score, unlocked zones, and sound preference are saved in the browser's local storage on the current device. Clearing browser site data resets this local progress.

## Publish with GitHub Pages

1. Open the repository **Settings** tab.
2. Select **Pages**.
3. Choose **Deploy from a branch**.
4. Select `main` and `/(root)`, then save.
5. Wait for the Pages deployment to finish.

---
Built with HTML, CSS, and JavaScript Canvas.
