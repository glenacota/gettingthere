# M6 Italian Language Pack Design and Agent Plan

Place this file at `docs/specs/2026-12-14-m6-italian-design.md`.

## Intent

Add Italian as the second language pack. This is the exit gate for v1: it proves the architecture in ADR 0002 (language packs are code behind one contract) and shows that the engine, renderer and UI know no language specifics. Players switch between German and Italian in the page.

## Settled decisions

| Area | Decision |
|---|---|
| Register | Italian renders formal Lei. The parser also accepts informal tu and returns a `note` diagnostic. A tu answer scores normally. The German pack is unchanged. |
| Selection | In-page language switcher. The choice is saved in `localStorage`. `?lang=<code>` overrides it for that page load only and is not saved. Default is `de`. |
| Mid-session switch | Start a fresh task in the new language and keep the score. Rebuild the task pool for the new pack. The seeded stream continues. Reset `previous`. |
| Ordinals | Render words (`seconda`). Parse words and digits (`2ª`, `2a`, `2°`). Words cover `prima` to `dodicesima`. Larger numbers render as `13ª`. |
| Quality gate | Contract tests are the gate. An agent also writes `docs/italian-review.md` for a later native-speaker skim. It does not block release. |
| Interface language | English, as in v1. Italian pack diagnostics are in Italian, as the German ones are in German. |
| Instruction set | Unchanged. No ADR is needed. |

## Constraints

- Follow `AGENTS.md`: no new runtime dependency, asset or build step. No git commit or push. Suggest a one-line commit message per step.
- Keep the pack contract keys exactly `labels`, `normalize`, `parse`, `render`, `gapFillTemplates`. Language metadata lives in a registry, not on the pack.
- Landmark proper names are never translated (`Caffè Brückenkante`, `Rosenpark`). Translate only the kind label.
- Do not edit `AGENTS.md`, `CLAUDE.md` or `GLOSSARY.md`.
- Stop rule: if the same test fails after two attempted fixes, stop and report the failing assertion, your hypothesis and what you tried.
- Reports follow `AGENTS.md` (short, plain, caveman style).

## Risks found in the current code

1. `src/ui/map-zoom.js` receives `signs` once at mount. Landmark highlight canvases would keep German signs after a switch. Step 8 must fix this.
2. `src/render/town-canvas.js` throws `Not enough space for landmark illustration and label` when labels do not fit. Long Italian labels can trigger it. Steps 2 and 6 check this.
3. German `normalize` is safe because `ä`, `ß` do not collide with delimiters. In Italian, `è arrivato` loses its accent and becomes `e arrivato`. Splitting on the conjunction `e` would then cut it in half. Split clauses before stripping accents, or protect that clause.
4. German `matchLandmarkPhrase` expects `prefix + ' ' + noun`. Italian elision has no space (`all'ospedale`). Italian matching must handle it.
5. `tests/language-pack.contract.test.js` and `tests/gameplay.test.js` import only the German pack. They must be parameterized, not copied.
6. `index.html` and `main.js` hard-code German (`lang="de"`, `auf Deutsch`, `Your directions in German`, `button.lang = 'de'`).

## Proposed Italian forms (Lei)

An agent may deviate only where it records the reason in the step report.

| Instruction | Render |
|---|---|
| TURN left / right / around | `Giri a sinistra.` / `Giri a destra.` / `Torni indietro.` |
| STRAIGHT | `Vada dritto.` |
| TAKE_NTH | `Prenda la seconda strada a sinistra.` |
| TURN_AT | `Giri a destra alla chiesa.` |
| UNTIL landmark | `Vada fino alla chiesa.` |
| UNTIL junction | `Vada fino al prossimo incrocio.` |
| PASS | `Passi davanti alla chiesa.` |
| CROSS bridge / street | `Attraversi il ponte.` / `Attraversi la strada.` |
| ALONG river | `Vada lungo il fiume.` |
| ARRIVE | `È arrivato.` |
| Gap-fill continuation | prefix `Poi `, first letter lowercased (`Poi vada dritto.`, `Poi è arrivato.`) |

Tu equivalents to accept with a note: `Gira`, `Torna indietro`, `Vai dritto`, `Prendi`, `Passa davanti a`, `Attraversa`, `Vai fino a`, `Vai lungo`, `Sei arrivato`.

Article rule for the landmark kind noun, derived from its first letter and a per-kind gender in `landmarkGenders`:
- Masculine: `il`; `lo` before `s`+consonant, `z`, `gn`, `ps`, `x`; `l'` before a vowel or silent `h`.
- Feminine: `la`; `l'` before a vowel.
- Contractions with `a`: `al`, `allo`, `all'`, `alla`. The same forms follow `fino a` and `davanti a`.

Common nouns are lowercase inside sentences and capitalized on the map and in task titles. The proper name keeps its own case.

Parser delimiters mirror German: `.`, `,`, `;`, `e`, `poi`, `dopo`, `quindi`. Optional `per favore` is accepted only at clause start.

## Agent steps

Each step is self-contained. Run in order unless the dependency line allows parallel work. Every step ends with `npm test` passing unless it says otherwise.

### Step 0 - Audit (read-only)

- Depends on: nothing.
- Do: grep `src/` and `tests/` for German-specific assumptions: `languages/de`, `germanLanguagePack`, `lang="de"`, `auf Deutsch`, `German`, `landmarkGenders`, `'de'`. Do not edit files.
- Done when: the report lists every file and line that must change in steps 1, 5, 6 and 8, and flags anything not covered by the risks above.
- Suggested commit: none.

### Step 1 - Language registry

- Depends on: step 0.
- Files: new `src/languages/index.js`, new `tests/language-registry.test.js`.
- Do: export a frozen `LANGUAGES` map keyed by code, with `{ code, englishName, htmlLang, composerHeading, pack }`. Start with `de` only (`englishName: 'German'`, `composerHeading: 'auf Deutsch'`). Export `DEFAULT_LANGUAGE = 'de'`, `LANGUAGE_CODES`, and `getLanguage(code)` that returns the entry or `null`. Do not add fields to the pack objects.
- Done when: tests cover the default, a known code, an unknown code, and frozen entries.
- Suggested commit: `feat: add language registry`

### Step 2 - Italian map labels

- Depends on: step 0. May run in parallel with step 1.
- Files: new `src/languages/it/map-labels.js`, new `tests/italian-map-labels.test.js`.
- Do: export `italianMapLabels` with `streets` (all 18 ids from `riverside-grid.js`), `landmarks` (all 36 kinds in `src/languages/de/map-labels.js`) and `signs` (all 13 keys). Streets use natural names (`Via del Mercato`, `Ponte delle Rose`). Kind labels are capitalized singular nouns and short, because map layout fails when labels are too wide.
- Done when: tests assert exact key parity with the German labels, no blank values, and no duplicate kind labels after lowercasing.
- Suggested commit: `feat: add Italian map labels`

### Step 3 - Italian pack: render, normalize, gap-fill

- Depends on: step 2.
- Files: new `src/languages/it/language-pack.js`, new `src/languages/it/index.js`.
- Do: export `labels`, `landmarkGenders` (every kind), `normalize`, `render`, `gapFillTemplates`, `parse` and `italianLanguagePack`, mirroring `src/languages/de/index.js`. In this step `parse` may return an all-or-nothing failure stub. Implement the forms and article rule above. `gapFillTemplates` returns the same slot types (`command`, `crossing`, `landmark`, `ordinal`, `side`, `turn`), keeps landmark phrases whole (`alla chiesa`), and sets `prefix` and `formatFirstPart`. `render` validates ARRIVE position as German does.
- Done when: `render` produces every proposed form for a sample town, and the filled gap-fill templates equal `render` for each instruction.
- Suggested commit: `feat: render Italian directions and gap-fill templates`

### Step 4 - Italian parser

- Depends on: step 3.
- Files: `src/languages/it/language-pack.js`.
- Do: implement `parse` with all-or-nothing results and structured diagnostics.
  - Normalization: lowercase, normalize `’` to `'`, collapse whitespace, strip accents only after clauses are split (risk 3).
  - Clause splitting: use the delimiters above. Protect ordinal digits and the `è arrivato` clause.
  - Matching: Lei forms exact. Tu forms produce an `INFORMAL_REGISTER` `note` diagnostic with an Italian message. Wrong or missing article or contraction is accepted with a `WRONG_ARTICLE_OR_CASE` `note`. Handle elision without a space (risk 4).
  - Landmarks: match the named form first (`caffè brückenkante`), then the kind alone. Repeated kinds without a name return `AMBIGUOUS_LANDMARK`.
  - Ordinals: words `prima` to `dodicesima` and digits (`2ª`, `2a`, `2°`).
  - Typos: suggest a correction only when exactly one edit-distance-one correction parses. Add the Italian vocabulary. Landmark words come from the Town.
  - ARRIVE must be final (`ARRIVE_NOT_FINAL`).
- Done when: tests in step 5 pass for both pack parsers, including `giro` getting no suggestion because `giri` and `gira` both fit.
- Suggested commit: `feat: parse Italian directions`

### Step 5 - Shared contract tests

- Depends on: steps 1 and 4. Register `it` in the registry here.
- Files: `src/languages/index.js`, `tests/language-pack.contract.test.js`, new `tests/language-pack.shared-contract.test.js`, new `tests/italian-pack.test.js`.
- Do: the shared test loops over `LANGUAGES` and checks: exact pack keys, label coverage for every street id, landmark kind and sign key, `render` then `parse` round trip for every instruction form (find landmarks by id lookup), filled gap-fill equals `render`, parse of invalid text yields no instructions, and ARRIVE not final fails. Keep the existing German-specific tests unchanged. `tests/italian-pack.test.js` covers the proposed forms, article rule cases (`allo zoo`, `all'ospedale`, `alla stazione`), tu notes, wrong-article notes, ordinal words and digits, `è arrivato`, ambiguity and typo rules, and all 36 kinds round-tripping `UNTIL`.
- Done when: `npm test` passes and the German tests are unmodified.
- Suggested commit: `test: run language-pack contract over all packs`

### Step 6 - Gameplay and map tests for Italian

- Depends on: step 5.
- Files: `tests/gameplay.test.js`, `tests/town-canvas.test.js`, `tests/town-map-view.test.js`.
- Do: parameterize the pool tests over both packs: pool is non-empty, every model text scores 2 points, every slot has at least two distinct options, every landmark appears as a start and a destination, and seeded selection is repeatable. Add a render test: `renderTownMap` with Italian labels at 2400x2400 does not throw, and every signed landmark kind renders Italian sign text. Add an accessible-description test for Italian labels.
- Done when: `npm test` passes. If the render throws for space, shorten the offending Italian labels in step 2 and rerun, within the stop rule.
- Suggested commit: `test: cover Italian gameplay and map rendering`

### Step 7 - Language preference module

- Depends on: step 1. May run in parallel with steps 2 to 6.
- Files: new `src/ui/language-preference.js`, new `tests/language-preference.test.js`.
- Do: export `LANGUAGE_STORAGE_KEY = 'getting-there:language'`, `resolveLanguage({ search, storage })` and `saveLanguage(storage, code)`. Order: valid `?lang=` first, then a valid stored value, then `DEFAULT_LANGUAGE`. Wrap every storage call in try/catch so a blocked storage still works. `?lang=` is never written to storage. Invalid codes are ignored. The registry supplies the valid codes.
- Done when: tests cover each order case, invalid values and throwing storage.
- Suggested commit: `feat: resolve and persist language preference`

### Step 8 - Switcher and UI refactor

- Depends on: steps 5 and 7.
- Files: `index.html`, `src/ui/style.css`, `src/ui/main.js`, `src/ui/map-zoom.js`, `tests/map-zoom.test.js`.
- Do:
  - Add a labelled `<select id="language">` in the header (options from the registry). Add `data-` or id hooks for the language-dependent text: composer heading, directions label, reference text, model text.
  - In `main.js`, hold `pack` and `language` as state. `startLanguage(code)` sets the pack, `lang` attributes (from `htmlLang`), composer heading and the `Your directions in <englishName>` label. It then rebuilds the phrase pocket, the task pool and the map signs, resets `previous`, and begins a fresh task. Score and seed stream stay. Remove `button.lang = 'de'`.
  - Fix risk 1: let `mapNavigation` accept new signs (for example `setSigns`) and rebuild label targets. Add a test that fails with the old behavior.
  - Persist only on a user change of the select. The initial language comes from `resolveLanguage`.
  - Keep the select keyboard operable and visibly labelled. Do not use color alone.
- Done when: `npm test` passes and the German-only first load behaves exactly as before.
- Suggested commit: `feat: add in-page language switcher`

### Step 9 - Native-review checklist

- Depends on: steps 4 and 8.
- Files: new `docs/italian-review.md`.
- Do: run a throwaway Node script from `/tmp` (do not add it to the repo) that renders and writes a Markdown table with these sections: every instruction form with a sample; every landmark kind with its `a`, `fino a` and `davanti a` forms; all accepted tu forms and their note text; ordinals 1 to 12; street labels; sign texts; diagnostic messages. Start the file with: `Not reviewed by a native speaker.` Add a short list of the judgment calls to check first: `Vada dritto`, `Torni indietro`, `Passi davanti a`, `Questura` vs `Commissariato`, `Albergo` vs `Hotel`.
- Done when: the file exists, covers all 36 kinds, and makes no claim of review.
- Suggested commit: `docs: add Italian native-review checklist`

### Step 10 - Browser verification

- Depends on: step 8.
- Do: run `npm start` and open the app at desktop and narrow widths. Check: German first load is unchanged; switching to Italian starts a fresh task and keeps the score; the choice survives a reload; `?lang=it` wins over a stored `de` without overwriting it; Italian sign text shows on landmark highlight; no label overflow or the `Not enough space` error; the phrase pocket and gap-fill are Italian; the select works by keyboard; a tu answer scores with a note. Use a fixed `?seed=` for repeatability.
- Done when: each check is reported as passed or failed. If no browser is available, report that the step was not run. Do not claim it passed.
- Suggested commit: none.

### Step 11 - Docs

- Depends on: steps 5 to 10.
- Files: `docs/PLAN.md`.
- Do: in the M6 entry, state that Italian was chosen, link this spec, and mark it done only if steps 5, 6 and 10 passed. Add one line to the Decisions list: Italian accepts informal tu with a note, which is an exception to "informal forms out of v1" and does not apply to German. Leave `GLOSSARY.md` and the ADRs untouched.
- Done when: `PLAN.md` links this file and matches the settled decisions.
- Suggested commit: `docs: record Italian language pack plan`

### Step 12 - Final gate

- Depends on: all steps.
- Do: run `npm test`. Check for unused imports and for any new dependency, asset or build step. Confirm the registry is the only place that lists languages and that `git status` shows no stray files from step 9. Report results and the suggested commit messages. Do not commit or push.
- Done when: `npm test` passes and the report names any step that was skipped.
