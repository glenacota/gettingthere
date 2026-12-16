# Getting There 🧭🗺️

[![Built with Claude](https://vibecoded.fyi/badges/flat/llms/claude.svg)](https://vibecoded.fyi/)
[![Coded with GitHub Copilot](https://vibecoded.fyi/badges/flat/agents/github-copilot.svg)](https://vibecoded.fyi/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A cartoon town is drawn on a map. A stranger asks how to get from one landmark to another. You answer in the language you are learning, starting with German.

[[**Getting There**]](https://lab.glenacota.me/gettingthere) is a small web game for practicing how to give directions.

> 🚨 _**DISCLAIMER**: Pure vibe coding. I wanted to play this, not showcase a well-designed web game._

## 🕹️ Gameplay

Every task has a start, a destination and a start heading. The map is fixed with north at the top. An arrow marks where you start and which way you face. A ring marks the destination.

1. **Gap-fill.** Complete a model route with one dropdown per instruction. Any choice list that reaches the destination unlocks the next stage.
2. **Free text.** Write the directions yourself (e.g., in formal German). The completed gap-fill stays available under *Show completed gap-fill*, and a **Phrase pocket** offers complete, editable instructions to insert.
3. **Feedback.** Parse errors, typo suggestions ("Meinten Sie …?") and the place where the walker got stuck are shown without wiping your answer.

Scoring is session-only:

| Result                                                   | Points |
| -------------------------------------------------------- | ------ |
| Route with the fewest turns, then the shortest distance  | 2      |
| Any other valid route to the destination                 | 1      |
| Skipped task                                             | 0      |

Add `?seed=anything` to the URL to reproduce the same sequence of tasks, headings and gap choices. Without it, a random session seed is generated and displayed at the top of the page.

## ⌨️ The map

- Drag to pan, scroll, pinch or double-tap to zoom, and use the arrow keys to pan.
- **Fit task** frames the start and destination. Off-screen markers become edge buttons that take you back to them.
- Hover, focus or tap a landmark to highlight its illustration, label and street marker. Labels too small to read get a caption.
- The canvas has a text description for screen readers, and every control works from the keyboard.

## 🗣️ How answers are checked

Directions are parsed into a small, closed set of language-independent instructions. The engine then simulates them on the town graph.

| Instruction                      | Example (German)                          |
| -------------------------------- | ----------------------------------------- |
| `TURN {left, right, around}`     | Biegen Sie links ab.                      |
| `STRAIGHT`                       | Gehen Sie geradeaus.                      |
| `TAKE_NTH {n, side}`             | Nehmen Sie die 2. Straße rechts.          |
| `TURN_AT {landmark, side}`       | Biegen Sie an der Schule rechts ab.       |
| `UNTIL {landmark or junction}`   | Gehen Sie bis zum Bahnhof.                |
| `PASS {landmark}`                | Gehen Sie am Markt vorbei.                |
| `CROSS {bridge, street}`         | Überqueren Sie die Brücke.                |
| `ALONG {river}`                  | Gehen Sie am Fluss entlang.               |
| `ARRIVE`                         | Sie sind angekommen.                      |

The German parser accepts case and `ä/ae`, `ß/ss` variants, a leading *bitte*, and separators such as `.`, `,`, `und`, `dann` and `danach`. A wrong article or case is accepted with a note, and one unambiguous edit-distance-one typo gets a suggestion. Informal *du* forms are not accepted. Parsing is all-or-nothing, so a partly understood answer is never executed.

## 🧱 Tech stack

- Plain HTML, CSS and vanilla JavaScript.
- Native ES modules, with no bundler, no dependencies and no image assets.
- Canvas for the map. Landmarks, the river and the traveler portraits are drawn by code.
- Node's built-in test runner.
- ESLint for linting, as a dev dependency only.

The reasons are in `docs/adr/`.

## 🚀 Running

The game uses `<script type="module">`, so it will not work from `file://`. Serve it:

```sh
npm start     # python3 -m http.server 8000
```

Then open http://localhost:8000.

## 🧪 Tests

```sh
npm test      # node --test
npm run lint  # eslint .
```

GitHub Actions runs both on every push and pull request to `main` (`.github/workflows/ci.yml`).

Pure logic is tested in Node with a mock canvas and DOM, so no browser is needed. Test files in `tests/` cover:

- the town graph, validation, routing, side-street counting and simulation
- the playable-town contract and the Riverside Grid data
- the canvas renderer, landmark artwork and map navigation
- the language-pack contract, German parsing and rendering, and gap-fill templates
- task generation, seeded selection and scoring

Rendering and accessibility changes should also be checked in a browser at desktop and narrow widths.

## 🗂️ Project layout

```
index.html
src/core        graph, routing, simulation, counting rule, task generation
src/render      canvas drawing, landmark artwork as functions
src/languages   one folder per language (de first)
src/maps        Town data and validators
src/ui          screens, map navigation, phrase pocket, portraits
tests/          node --test
docs/           ADRs, specs, glossary, plan
.github/        CI workflow (lint and tests)
```

## 📜 Extend it

### Add a language

1. Create `src/languages/<code>/` and export `labels`, `normalize`, `parse`, `render` and `gapFillTemplates`. `src/languages/de/` is the worked example.
2. `labels` needs a string for every street ID and landmark kind, plus `signs` text for illustrations that show a sign. Missing or blank values throw instead of being skipped.
3. Add the pack to `languagePacks` in `tests/language-pack.contract.test.js`. `render` followed by `parse` must round-trip for every instruction form.

### Add a Town

A Town is a hand-authored graph in `src/maps/`: junctions, cardinal street segments, named streets, an open river path and anchored landmarks. Check it with `validatePlayableTown`. It needs at least 20 landmarks with unique anchors, both junction and street-side anchors, and a unique proper name for each repeated landmark kind. See `src/maps/riverside-grid.js` for the current town.

## 📚 Docs

- `GLOSSARY.md` for the terms: Town, Junction, Landmark, Task, Directions and others.
- `docs/adr/` for the decisions: parse-and-simulate, language packs as code, no build step, graph-based towns.
- `docs/PLAN.md` for the milestones and rules, and `docs/specs/` for the design notes.
- `AGENTS.md` for conventions when working on the code with an AI agent.

## 🤗 OSS!

Forged under the MIT License.
