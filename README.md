# FLi-Guide Recipe Calculator

A recipe calculator for **Fantasy Life i: The Girl Who Steals Time**. Add the recipes you want to craft and it lists every crafted intermediate and base material you need, with where to find each one.

It's a static site: all game data ships with the app as JSON and the calculation runs in the browser, so there is no backend or database.

## Features

- Recipe search with quantities, and totals for every crafted and base material
- Material sources (shops, gathering spots, monsters) for each result
- Presets for Life quest ranks and Marco's Shop upgrades
- Search by material to add every recipe that uses it

## Getting started

Requires Node.js 22 or newer.

```bash
cd fli-guide-react
npm install
npm run dev
```

## Scripts

Run from `fli-guide-react/`:

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the calculator tests (Vitest) |
| `npm run validate:data` | Check the game data for broken references, duplicates and crafting loops |
| `npm run typecheck` | Type-check the TypeScript files |
| `npm run lint` | Lint the project |

## Project structure

```
fli-guide-react/
├── scripts/validate-data.ts     # Game data validator
└── src/
    ├── data/game/               # Game data (JSON) and its types
    ├── lib/calculator.ts        # Breakdown, search and preset logic
    ├── components/              # UI components
    └── pages/RecipeCalculator.jsx
```

## Editing game data

All game data lives in `fli-guide-react/src/data/game/`:

| File | Contents |
|---|---|
| `recipes.json` | Each recipe with its Life, category, rank and materials |
| `materials.json` | Each material, the recipe that crafts it (if any) and where to find it |
| `presets.json` | Recipes for each Life quest rank and Marco's Shop rank |
| `meta.json` | Lives, quest ranks, recipe ranks and categories |

Each record is on its own line so diffs show exactly what changed. After editing, run `npm run validate:data` and `npm test` before committing.

## Deploying

The build output is plain static files, so any static host works (Cloudflare Pages, Netlify, GitHub Pages and so on). Use these settings:

- **Root directory:** `fli-guide-react`
- **Build command:** `npm run build`
- **Output directory:** `dist`

## License

- Code: [MIT](./fli-guide-react/LICENSE)
- Game guide content and data: [CC BY-NC-SA 4.0](./fli-guide-react/LICENSE-content.txt)

See [CONTRIBUTING.MD](./fli-guide-react/CONTRIBUTING.MD) for the contributor agreement.

FLi-Guide is a fan project and is not affiliated with or endorsed by LEVEL-5. Fantasy Life and related marks are trademarks of their respective owners.
