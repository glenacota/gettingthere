# Project plan

Web game to learn giving directions. A cartoon Town is drawn on a canvas; the player writes Directions in the target language (German first). Pure HTML + CSS + vanilla JS, no assets, no build step.

## Decisions

- Towns are hand-authored graphs (ADR 0004). 1 to 3 in the MVP; tasks are picked at random (`?seed=`) from landmark pairs within a difficulty band.
- Map is fixed, north up; the start shows an avatar arrow with the heading. "Turn around" is accepted, never required.
- Landmarks are anchored to a junction or one side of a street segment. Bridges are special segments. Labels come from the language pack by landmark kind; proper names stay untranslated.
- Verification is parse-and-simulate (ADR 0001). Correct = the walk ends at the destination; any valid parse counts.
- Instruction set (closed): `TURN {left|right|around}`, `STRAIGHT`, `TAKE_NTH {n, side}`, `TURN_AT {landmark, side}`, `UNTIL {landmark|junction}`, `PASS {landmark}`, `CROSS {bridge|street}`, `ALONG {river}`, `ARRIVE`. Additions need an ADR.
- One street-counting rule: count side streets branching off on that side along the current straight run, excluding the one you stand at. The Town validator flags ambiguous tasks.
- Simplest route = fewest turns, then shortest distance. A longer valid route is a full pass with a "simpler way exists" hint, both routes drawn, model sentence on request.
- Language packs are code behind one contract (ADR 0002). German v1: formal imperative only; the pack stores noun + gender and derives zum/zur.
- Answer modes: gap-fill (generated from the canonical route via `render`; distractors from the same slot type), then free text (single multi-sentence box split on `.`, `,`, `und`, `dann`, `danach`, `;`).
- Free-text tolerance: case, ä/ae, ß/ss, fillers, edit-distance-1 typos with "did you mean…". Wrong article/case is accepted with a language note.
- Scoring: 2 points for the simplest route, 1 for a valid longer route, minus 1 per hint. Streak and language choice persist in `localStorage`.
- English interface in v1, in a `ui` dictionary separate from the packs.
- Mobile-first, HiDPI canvas, keyboard operable, text description of each task, no red/green-only cues.

## Out of v1

Text-to-speech (v2 candidate), custom maps, map editor, backend/accounts, multi-route choice mode, informal du-forms, "opposite" phrasing, label toggle, difficulty levels beyond the band (v1.1).

## Layout

```
index.html
src/core        graph, routing, simulation, counting rule
src/render      canvas drawing, landmark sprites as functions
src/languages   one folder per language (de first)
src/maps        Town data and validator
src/ui          screens, input modes, scoring
tests/          node --test
```

## Milestones

- **M0 Setup**: repo, glossary, ADRs, plan, static server, test runner. (done)
- **M1 Core**: graph, simplest route, simulator, counting rule, with tests.
- **M2 Rendering**: Town on canvas with streets, river, bridges, landmark drawing functions.
- **M3 German pack**: render, parse, round-trip contract tests.
- **M4 Gameplay**: gap-fill, then free text, scoring, simpler-route feedback.
- **M5 Polish**: hints, vocabulary panel, responsive design, accessibility, localStorage.
- **M6 Second language** (Italian or English): exit gate for v1, proving the architecture.

## Commands

- Run: `python3 -m http.server 8000`, then open http://localhost:8000
- Test: `npm test` (runs `node --test`)
