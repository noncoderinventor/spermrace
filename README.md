# Sperm Race — Branching Route Prototype

A browser-based 3D arcade prototype built with Three.js and Vite.

## Features in this starter

- Procedurally generated branching route graph for each race.
- Manual left / straight / right junction choices.
- Partial route clues without revealing the destination.
- 19 independently routed AI competitors.
- Speed boost and stamina abilities with recharge meters.
- Four terminal destinations: toilet, mouth, egg, and condom.
- Victory only when the player reaches the egg.
- Race HUD, timer, results screen, and restart controls.
- Responsive layout for desktop and mobile browsers.

The destinations are currently represented by abstract, non-graphic 3D shapes. The project is structured so you can replace them with custom 3D models, textures, sound, and cinematic animations.

## Requirements

- Node.js 18 or newer
- npm
- A modern browser with WebGL support

## Run locally

```bash
npm install
npm run dev
```

Vite prints a local URL, usually `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

The production website is generated in the `dist/` directory.

## Publish to GitHub

1. Create a new empty repository on GitHub.
2. Extract this project ZIP.
3. Open a terminal in the extracted project folder.
4. Run:

```bash
git init
git add .
git commit -m "Initial Sperm Race prototype"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Replace the remote URL with your own GitHub repository URL.

## Deploy with GitHub Pages

For a quick deployment, use a static hosting provider that supports Vite builds, such as GitHub Actions, Netlify, or Vercel. For GitHub Pages, configure the Vite `base` option to match your repository name and add a Pages workflow that runs `npm ci` and `npm run build`, then deploys `dist/`.

## Project structure

```text
sperm-race-game/
├── index.html
├── package.json
├── README.md
└── src/
    ├── main.js
    └── style.css
```

## Important prototype notes

- This is a playable starter, not a finished commercial game.
- Route generation, race movement, choices, AI, abilities, and the four ending states are implemented as a foundation.
- AI racers use independent random route choices.
- The stamina ability currently provides a temporary speed/endurance boost; it can be redesigned as a proper stamina drain/recovery mechanic.
- The current graph renderer draws route connections as visible lines/tubes. A later art pass can turn these into enclosed organic tunnels.
- The ending sequences are represented by simple props and text. Replace these with your final character art and animated scenes.
- For reliable multiplayer, server-authoritative race logic and networking would need to be added; this starter is single-player against local AI.
