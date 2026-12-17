# Peak Energy Operations

A demo operations console for a fictional UK energy retailer, run on simulated data: 5,000 households and about
3,500 business sites, run by a fleet of AI agents with people handling the exceptions. Built by Indicium AI.

It ships as one self-contained HTML page, published as a claude.ai artifact. This repo is its source, and the
pilot app for the software factory.

## Run it

```bash
npm ci
```

```bash
npm run preview
```

Then open http://127.0.0.1:4173/preview/ (AI features answered by a deterministic stub) or
http://127.0.0.1:4173/ (the production build; outside claude.ai it falls back to simulated replies).

## Test it

```bash
npm run check
```

That runs lint, the Vitest unit tests and the Playwright smoke suite (one test per view, plus the AI paths).
If Playwright has no browser on your machine, run `npx playwright install chromium` once.

## Publish

The production build, `dist/index.html`, is the page. CI uploads it on every run as
`peak-energy-ops-build-<sha>`.

- **GitHub Pages (automatic):** after every green CI run on `main`, the `pages` workflow builds the same commit
  and deploys it to https://davidwing-alt.github.io/peak-energy-ops/. There is no claude.ai runtime there, so
  chat uses the canned answers ("AI simulated"). Run the workflow by hand from the Actions tab to redeploy.
- **claude.ai artifact (manual):** the version with live Claude chat. Republish `dist/index.html` to the
  existing artifact URL from a Claude session (Artifact tool, publish with that URL).

## Notes

- The simulation engine, `src/vendor/peaksim.min.js`, is a compiled bundle copied from the artifact. Its source
  is not in this repo, so it is read-only: lint and a unit test fail if it changes.
- `baseline/artifact.html` is the original artifact as served. The first production build was checked against it
  view by view, and all 16 views rendered identically.
- See `CLAUDE.md` for layout and conventions.

## Feature records

- Each feature built by the software factory leaves its records in `specs/<issue>-<slug>/`, named after the
  GitHub issue it came from.
- The folder holds the approved plan, `plan-<slug>.md`, which sets out the intent, the boundaries and the
  acceptance criteria the change was built against.
- It also holds the factory's JSON records under `factory/`, such as the triage, build and quality results. Not
  every folder holds every record.
- The feature's pull request links back to its issue.
- For an example, see [`specs/10-customers-search-result-count/`](specs/10-customers-search-result-count/).
