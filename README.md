# Bellwake: The Ashen Chime

[![CI](https://github.com/joeypshell/bellwake-the-ashen-chime/actions/workflows/ci.yml/badge.svg)](https://github.com/joeypshell/bellwake-the-ashen-chime/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/joeypshell/bellwake-the-ashen-chime/actions/workflows/pages.yml/badge.svg)](https://github.com/joeypshell/bellwake-the-ashen-chime/actions/workflows/pages.yml)

**Play the public version:** https://joeypshell.github.io/bellwake-the-ashen-chime/

An original browser-based 2D pixel-art party JRPG with a complete three-act campaign. The game runs entirely on your computer: no account, server database, or internet connection is needed after dependencies are installed. Saves use the browser's local storage.

## Play locally

Requirements: Node.js 22.13 or newer and npm.

```powershell
npm install
npm run dev
```

Open **http://localhost:3000/** in a browser. Leave the terminal window running while you play. Press `Ctrl+C` in that terminal when finished.

For a production build:

```powershell
npm run build
npm run start
```

The local production server uses the same address unless the terminal reports a different port.

## Controls

| Action | Keyboard |
|---|---|
| Move / select | Arrow keys or WASD |
| Confirm / interact / advance dialogue | Z or Enter |
| Cancel / back | X or Escape |
| Open or close party menu | M or Escape |
| Focus a specific menu button | Tab, then Enter |

Touch controls appear automatically on narrower screens.

## Campaign contents

- Four heroes with individual conflicts, development, and resolved arcs
- Six changeable jobs and 24 learnable job abilities
- 24 regular enemies, four pre-final bosses, and a three-phase final boss
- Four regions, four towns, three dungeons, optional NPC dialogue, treasure, inns, shops, items, and equipment
- Status effects, elemental weaknesses/resistances, levels, XP, and per-character job progression
- A consequential optional side quest with two choices, different final-battle advantages, and three ending variants (including the skipped-quest outcome)
- Scripted in-game cutscenes covering all three acts, the midpoint reversal, foreshadowing, party reconciliation, and epilogue
- Versioned browser-local save/load with backup of the previous valid save

The intended first playthrough is approximately 45–60 minutes. No grinding is required; exploring side paths and learning enemy weaknesses makes the later bosses easier.

## Validation

```powershell
npm test
```

This creates the production build, verifies the rendered game page, checks every content reference and campaign count, and confirms all map spawns, exits, NPCs, story events, bosses, and treasures are reachable.
