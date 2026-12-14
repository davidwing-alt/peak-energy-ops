# Peak Energy Operations

A demo operations console for a fictional UK energy retailer, run on simulated data. One self-contained HTML
page, published as a claude.ai artifact. Dark theme on purpose (an operations room). Built by Indicium AI.

## Stack

- Plain browser JavaScript in classic `<script>` blocks that share globals: `PeakSim`, `AGENTS`, `AGENT_KINDS`,
  `PeakAI`, `PE`. There are no ES modules, no framework and no bundler.
- `scripts/build.mjs` inlines `src/` into one HTML file, in the order `src/index.html` lists them.
  The order matters: each script uses globals defined by the ones before it.
- Node 22. Tests: Vitest (unit, `tests/unit/`) and Playwright (smoke, `tests/smoke/`).

## Commands

| Task | Command |
| --- | --- |
| Install | `npm ci` |
| Lint | `npm run lint` |
| Unit tests | `npm test` |
| Smoke tests (builds first) | `npm run test:smoke` |
| One view's smoke test | `npx playwright test --grep "@smoke view customers "` (after both builds) |
| Production build | `npm run build` → `dist/index.html` |
| Preview build (AI stub) | `npm run build:preview` → `dist/preview/index.html` |
| Serve both builds | `npm run preview` → `http://127.0.0.1:4173/` and `/preview/` |
| Everything CI runs | `npm run check` |

## Layout

| Path | What it is |
| --- | --- |
| `src/index.html` | Page markup and the include order |
| `src/styles/app.css` | All styles and the theme tokens |
| `src/vendor/peaksim.min.js` | The simulation engine. **Compiled bundle, no source here. Never edit.** |
| `src/shared/agents.js` | Agent catalogue: `AGENTS`, `AGENT_KINDS`, used by the architecture view and the sims |
| `src/shared/ai.js` | The AI seam. The only file that may touch `window.claude` |
| `src/shared/ai-stub.js` | Deterministic AI stand-in, in preview builds only |
| `src/shared/core.js` | `PE`: boot, clock, segment switch, rail, helpers, charts, decision-trace drawer |
| `src/views/*.js` | Views, grouped as in the original artifact (see below) |
| `src/boot.js` | `PE.boot()` |
| `baseline/artifact.html` | The original artifact as served, for comparison. Never edit. |

## Views

Each view is an object on `PE.views` with `mount(el)` and optional `update()` and `resize()`. The rail lists
them in `RAILS` in `src/shared/core.js`; a view's id is also its URL hash (`#customers`, `#b-desk`).

| File | Views |
| --- | --- |
| `src/views/ops.js` | `mission`, `runs`, `desk` |
| `src/views/customers.js` | `customers` (Customer 360 and live chat), `journeys`, `agents`, `arch` |
| `src/views/flex.js` | `flex` (replaces an older `flex` defined in `customers.js`, which is dead code) |
| `src/views/business.js` | `b-mission`, `b-quotes`, `b-accounts`, `b-billing`, `b-trading`, `b-desk`, `b-agents` |
| `src/views/business-flex.js` | `b-flex` |

To add a view: define it on `PE.views` in the right file, add it to `RAILS` in `core.js`, and add a smoke test
line to `VIEWS` in `tests/smoke/views.spec.js` and its file to `views:` in `.factory/factory.yml`.

## Conventions

- Match the surrounding code: 2-space indent, double quotes, arrow functions, template-literal HTML.
- Escape every value you put in HTML with `esc()` from `PE`. Format money with `gbp()`/`gbpk()`, counts with `num()`.
- Use the theme tokens in `:root` (`--bg`, `--panel*`, `--fg`, `--muted`, `--blue*`, `--aqua`, `--ok`, `--warn`,
  `--bad`, the `--k-*` agent-kind colours). No new hard-coded colours.
- UK English in all copy. The retailer and its data are fictional; say so where data is shown.
- AI features go through `PE.ask()` and must have a non-AI fallback (see `reply`/`fallback` in `customers.js`).
- The simulation is deterministic for a seed (`Simulation` seed 7, `BizSim` seed 11 in `core.js`). Do not add
  `Math.random()` or wall-clock time to anything the simulation or tests depend on.

## Tests

- Unit tests load the PeakSim bundle in a Node `vm` context (`tests/helpers/peaksim.js`).
- `tests/unit/sim.test.js` has a snapshot of a seeded run. If it changes, the simulation's behaviour changed;
  only update it (`npx vitest run -u`) when that is the point of the change.
- Smoke tests fail on any page error or console error, and stub the Google Fonts requests.
- New UI behaviour gets a smoke test tagged `@smoke`.

## Do not

- Edit `src/vendor/`, `baseline/`, `.github/`, `.factory/` or this file in a factory feature.
- Call `window.claude` outside `src/shared/ai.js`, or put a real model call in tests.
- Add runtime dependencies or external scripts. The page must stay one self-contained file.
