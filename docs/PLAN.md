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
- Italian accepts informal tu with a note; this is an exception to "informal forms out of v1" and does not apply to German.
- Answer modes: gap-fill (generated from the canonical route via `render`; distractors from the same slot type), then free text (single multi-sentence box split on `.`, `,`, `und`, `dann`, `danach`, `;`). A route-neutral Phrase pocket offers complete editable instructions during free text.
- Free-text tolerance: case, ä/ae, ß/ss, fillers, edit-distance-1 typos with "did you mean…". Wrong article/case is accepted with a language note.
- Scoring: 2 points for the simplest route, 1 for a valid longer route, minus 1 per hint. Phrase pocket is reference material, not a hint, and has no penalty. Streak and language choice persist in `localStorage`.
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
- **M1 Core**: graph, simplest route, simulator, counting rule, with tests. (done)
- **M2 Rendering**: Town on canvas with streets, river, bridges, landmark drawing functions.
- **M3 German pack**: complete the language-pack contract, German parsing/rendering, gap-fill templates, and contract tests. (done)
- **M4 Gameplay**: gap-fill, then free text, scoring, simpler-route feedback. (implemented; learner playtest pending)
- **M5 Polish**: hints, vocabulary panel, responsive design, accessibility, localStorage.
- **M6 Second language** (Italian): exit gate for v1, proving the architecture. Design and work plan: [2026-12-14-m6-italian-design.md](specs/2026-12-14-m6-italian-design.md). (done)

## M1 design and work plan

### Intent

Build the tested engine that represents hand-authored Towns, finds simplest routes, and simulates abstract direction instructions. This gives later language packs and gameplay a stable core without adding UI or language parsing to M1.

### Goals

- Represent and validate Town graphs, junctions, street segments, landmarks, and walker positions.
- Find deterministic simplest routes between junctions or landmark locations.
- Count side streets with one shared rule.
- Simulate the closed instruction set and return explicit, structured results.
- Cover graph, routing, counting, and simulation behavior with `node:test`.

### Non-goals

- Canvas rendering, production Towns, task selection, UI, language parsing, or language rendering.
- One-way streets, diagonal segments, curved segments, or user-authored maps.
- Adding instructions to the closed instruction set.

### Constraints and domain rules

- Use plain JavaScript data and ES modules. Keep graph helpers in `src/core/graph.js` and Town validation in `src/maps/validate.js`; do not add dependencies or a build step.
- Junctions have stable IDs and 2D coordinates. Segments connect junction IDs and have positive finite authored lengths. Length controls route distance and stays independent of drawing scale.
- Town data uses `junctions`, `segments`, and `landmarks` arrays. A segment has `id`, `from`, `to`, `length`, and `kind`; `riverAdjacent` is an optional boolean. Landmark anchors use either `{ type: "junction", junctionId }` or `{ type: "segment", segmentId, position, side }`.
- M1 Towns use bidirectional, cardinal segments. Keep those restrictions in validation, not in the general graph operations, so later map rules can change without replacing the graph model.
- A segment is either an ordinary street or a bridge. Bridges count as side streets for `TAKE_NTH`. A bridge may cross another segment without a shared junction; other geometric crossings need a shared junction. For `CROSS`, `street` means ordinary non-bridge segment.
- Landmarks attach to a junction or to a point strictly inside a segment. A segment landmark has a normalized position between its endpoints and a side relative to the segment's stored endpoint order.
- Each segment may be marked river-adjacent. `ALONG river` follows only river-adjacent segments in the current heading; it does not turn and stops at the first junction without one matching continuation.
- Reject duplicate IDs, invalid references, nonpositive or nonfinite segment lengths, disconnected graphs, non-cardinal segments, multiple exits in one cardinal direction, invalid landmark positions, geometric crossings without a junction or bridge, and Towns with ambiguous side-street counts. Allow dead ends.
- Walker position is a junction or a position along a segment, plus heading. A street-side start must face along its segment and initially move in that heading; a route may reverse only at a junction. A junction start may face any cardinal direction.
- A route minimizes turn count, then distance, then stable segment-ID sequence. Count a left, right, or around turn as one, including a turn at the start; straight travel and final facing add no turns. Return segment traversal with exact start and end positions. Matching endpoints produce a zero-distance route.
- `findSimplestRoute(town, start, destination, startHeading)` accepts `{ type: "junction", junctionId }` or `{ type: "segment", segmentId, position }` locations. It returns turn count, distance, and traversals with normalized segment positions. It rejects invalid Towns and invalid locations explicitly.
- `TAKE_NTH` counts branches on the requested side at each junction encountered while continuing straight, including bridge branches. Exclude the starting junction; include the terminal junction. Require a positive integer `n`.
- Simulation executes abstract instructions directly; language packs remain out of scope. `TURN` changes heading at a junction without moving. `STRAIGHT` moves to the next junction. `TAKE_NTH` enters the selected branch and continues to its next junction. `TURN_AT` changes heading at a landmark junction without moving.
- `TURN_AT` uses left/right relative to the current heading and only works when the requested exit exists at the landmark's junction. `UNTIL` stops at a landmark, including when already there, or at the next junction. `PASS` passes its landmark and continues to the next junction. `CROSS bridge/street` traverses the matching next segment along the current heading from a junction.
- `ALONG river` cannot loop in a valid M1 Town: it keeps the same cardinal heading, and each junction permits at most one exit in that direction.
- `ARRIVE` is optional. If present, it must be final and at the destination. Preserve [ADR 0001](./adr/0001-parse-and-simulate.md): a walk that ends at the destination is correct even without `ARRIVE`.
- `simulateInstructions(town, start, destination, startHeading, instructions)` accepts a junction or segment location for `start`, and a location or landmark ID for `destination`. Instruction objects use `type`; `TURN` uses `turn`, `TAKE_NTH` uses `n` and `side`, `TURN_AT` and `PASS` use `landmark`, `UNTIL` uses `landmark` or `target: "junction"`, `CROSS` uses `kind`, and `ALONG` uses `feature: "river"`.
- Simulation returns `success`, `status`, final or partial `state`, visited-junction `path`, `traversedSegments`, `failedAt`, and machine-readable `reason`. A valid sequence that stops short returns `stopped_short`; impossible instructions return `blocked` and never silently do nothing.

### Approach

Use plain Town data with pure graph and validation functions. This matches the existing vanilla JavaScript and `node:test` setup, keeps Town data easy to author and test, and separates reusable graph behavior from map-specific validation.

Class-based Town objects were considered but add runtime coupling and ceremony without a current need. A graph library was also unnecessary for this small, dependency-free graph model.

### Work steps

1. **Graph model and validation** — Add graph data helpers, Town validation, and synthetic test fixtures. Cover valid Towns and each structural rejection. (done)
   Suggested commit message: `feat: add Town graph model and validation`
2. **Simplest-route finder** — Route between junctions and landmark positions; compare turns, distance, then stable segment IDs. Return exact partial-segment endpoints. (done)
   Suggested commit message: `feat: compute deterministic simplest routes`
3. **Counting and simulation** — Add the shared side-street counter and execute the closed instruction set. Preserve walker state and report structured failures. (done)
   Suggested commit message: `feat: simulate core direction instructions`
4. **M1 integration tests** — Cover instruction sequences, route ties, landmark endpoints, counting boundaries, invalid Towns, and failed execution. Run `npm test`. (done)
   Suggested commit message: `test: cover M1 edge cases and failures`

Commit messages are suggestions only. Do not commit or push.

## M2 design and work plan

### Intent

Render the first playable Town as a readable, soft-atlas riverside grid, using the existing Canvas and keeping map presentation separate from M1 routing and simulation.

### Work steps

1. **Playable-map contracts** — Keep `validateTown` focused on the M1 graph. Add `validatePlayableTown` for the 20-landmark minimum, unique mixed landmark anchors, repeated-kind proper names, named-street membership/continuity/non-forking, and explicit open river geometry. Use `Town.streets` (`{ id }` entries), `segment.streetId`, `Town.river` (coordinate points), and optional `landmark.name` for repeated kinds. Cover the checks while preserving small synthetic fixtures. (done)
   Suggested commit message: `feat: validate playable Town map data`
2. **Riverside-grid data and German labels** — Add the first hand-authored playable Town with at least 20 usable landmarks, junction and roadside anchors, a river-crossing bridge, named streets, and German landmark/street labels. Verify it with the playable-map validator. (done)
   Suggested commit message: `feat: add Riverside grid Town data`
3. **Canvas renderer** — Add a renderer entry point and private layered drawing helpers for background, river, roads, bridges, junctions, landmarks, and street labels. Preserve north-up aspect ratio, support HiDPI backing resolution, and test coordinate fitting and layer output with a mock Canvas context. (done)
   Suggested commit message: `feat: render Town maps on canvas`
4. **UI integration and accessibility** — Replace the setup placeholder with the Riverside grid, keep the canvas responsive, handle resize without distorting the map, and expose an accessible map description/label. Add focused integration coverage. (done)
   Suggested commit message: `feat: show accessible Riverside grid map`
5. **M2 verification** — Run `npm test`; open the static app and inspect the map at desktop and narrow viewport widths, fixing only issues introduced by M2. (done)
   Suggested commit message: `test: verify M2 Town rendering`

Commit messages are suggestions only. Do not commit or push.

   ## M3 German pack design and work plan

   ### Intent

   Implement the first language pack behind the shared contract without adding gameplay UI. This makes German directions usable by later gap-fill and free-text gameplay.

   ### Constraints and domain rules

   - Export `labels`, `normalize`, `parse`, `render`, and `gapFillTemplates` from `src/languages/de/`.
   - Preserve map labels as strings for the existing renderer and UI. Store landmark gender separately by kind; keep proper names unchanged.
   - `parse(text, town)`, `render(instructions, town)`, and `gapFillTemplates(instructions, town)` use Town context to resolve landmark IDs, repeated kinds, and proper names.
   - Use formal imperative and one concise sentence per instruction. `ARRIVE` renders only when explicitly present; junction wording is `Knotenpunkt`.
   - Normalize case, `ä/ae`, and `ß/ss`. Split on the agreed sentence delimiters and accept optional `bitte` only at clause starts.
   - Accept wrong article or case with a German language note. Suggest only a unique edit-distance-one token correction. Do not accept extra synonyms or informal `du` forms.
   - Parse all-or-nothing. Return structured diagnostics; never return executable partial instructions.
   - Gap-fill templates expose typed slots and language-aware rendering. Keep grammatical landmark/crossing phrases whole; expose multi-value instructions as separate semantic slots. Fixed instructions use a full-command slot.

   ### Work steps

   1. **German pack contract** — Export all five contract members and landmark gender metadata while preserving the map-label shape. (done)
   2. **German rendering and parsing** — Implement canonical templates, normalization, structured parse results, and agreed tolerance rules. (done)
   3. **Gap-fill templates** — Provide typed slots for every instruction form; leave UI selection and distractors to M4. (done)
   4. **Contract and behavior tests** — Cover round trips, genders, proper names, parser boundaries, and slot rendering. Run `npm test`. (done)

   Suggested commit message: `feat: add German language pack and contracts`

## M4 Gameplay design and work plan

### Intent

Turn the Riverside Grid into a playable German directions exercise. Each Task starts with gap-fill and unlocks free text after a valid route. Score the free-text route, while accepting any valid route to the destination.

### Rules and constraints

- Precompute playable landmark pairs and legal headings. At a junction, a heading points along a street leaving it; on a segment, it follows that segment. Exclude headings whose simplest route requires turning around.
- Start with a difficulty band of one or two turns on the simplest route. Generate concise movement instructions, using landmark-based instructions where needed. Offer a Task only if its model instructions parse and simulate to the destination and every gap has at least two distinct choices.
- Choose an eligible ordered landmark pair uniformly, then an eligible heading uniformly. Exclude the immediately previous pair when another eligible pair exists. If no eligible Task exists, show an explicit error.
- Use `?seed=` when supplied; otherwise generate and display a random session seed. The seed reproduces Task selection, headings and gap choices. Retries do not change later Tasks.
- Hide one slot per instruction. Offer up to three distinct choices of the same slot type, including the correct choice. Gap-fill templates supply conjunctions and continuation formatting. Check the completed Directions by simulation: any route reaching the destination unlocks free text. Preserve choices and explain failures.
- Hide the completed gap-fill initially during free text, but let the player reopen it without a penalty. Preserve failed answers, show specific parse or simulation feedback and the reached location when applicable, and offer typo suggestions without changing the answer.
- Allow the player to skip a Task at either stage without points. After free-text success, award points only once: two for any route tied for fewest turns and shortest distance, otherwise one. Keep a session-only running total.
- After a non-simplest success, show both routes and offer the model answer on request without a penalty. Say that a simpler route exists rather than assuming it is physically shorter. Wait for the player to choose the next Task.
- Show the start location and heading, destination and readable landmark labels on the map. Position labels and connectors to make their landmarks clear without obscuring roads where possible. Retain accessible text descriptions and keyboard operation; do not rely on color alone.
- Hints, persistent score or streak, and language selection remain M5. Do not add a runtime dependency, asset or build step.

### Work steps

1. **Task generation** — Convert simplest-route traversals into model Instructions, including segment-side endpoints. Enumerate and validate eligible pairs and headings; reject Tasks whose model cannot round-trip and simulate successfully. (done)
2. **Seeded selection and gap-fill** — Add reproducible pair-first selection, previous-pair exclusion and typed distractors. Render one hidden slot per Instruction and connective text. (done)
3. **Free text and scoring** — Parse and simulate submitted Directions, preserve answers and report actionable failures. Compare actual route turns and distance with the simplest route, including tied routes. (done)
4. **Map and gameplay UI** — Add the Task, start heading and destination markers, readable landmark labels, gap-fill and writing stages, skip and next controls, route feedback and optional model answer. Maintain keyboard access, accessible descriptions and English interface copy. (done)
5. **Verification** — Run `npm test`. Inspect gap-fill, free text, failures, skipping and route feedback in a browser at desktop and mobile widths, including keyboard use. Verify reproducibility with an explicit seed. (done)
6. **Playtest and calibration** — As a starting target, ask five new learners to complete four Tasks each without help; at least four learners should complete at least three. If Tasks are too difficult, consider including zero-turn Tasks; if too easy, favor two-turn Tasks. Check that learners can distinguish gap choices and map landmarks before tuning difficulty.

The current Riverside Grid has 604 one- or two-turn Task/heading candidates under the heading and turnaround rules, before model-answer and distractor eligibility checks. This is a count of combinations, not distinct landmark pairs.

Suggested commit message: `feat: add playable directions tasks`

## Commands

- Run: `python3 -m http.server 8000`, then open http://localhost:8000
- Test: `npm test` (runs `node --test`)
