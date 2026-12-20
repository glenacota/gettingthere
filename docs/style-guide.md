# Style Guide

Conventions for code, comments and tests in Getting There. `AGENTS.md` is the short
version; this file is the long version with examples. When they disagree, fix one of
them in the same change.

The guiding question for every rule below: **can a junior read this once and change it
safely?**

---

## Names

### Say what the thing is, not what it is made of

| Don't | Do | Why |
| --- | --- | --- |
| `index` for a `TownIndex` | `townIndex` | The value is a model, not a number. |
| `path` for junction ids | `junctionPath` | "Path" is overloaded (files, routes, graph paths). |
| `previous` for a task pair | `previousTaskPair` | The shape matters to the reader. |
| `data`, `info`, `temp`, `result` | the actual concept | If you cannot name it, you may not understand it yet. |

The same concept gets the same name everywhere. If `TownIndex` is `townIndex` in one
file, it is not `index` in the next.

### Booleans read as predicates

`isLocked`, `hasRoute`, `canSubmit` — not `locked`, `route`, `submit`. A boolean
parameter is a smell: `draw(x, true, false)` is unreadable at the call site. Prefer an
options object (`{ mode: 'paint' }`) or two named functions.

### Functions are verbs; values are nouns

`chooseTask`, `renderGapDirections`, `simulateInstructions` are good. Do not prefix a
pure computation with `get`: `getLocationKey` should be `locationKey`. Keep `get` for
real accessors that fetch from an object or an external source (`getLanguage`).

### Do not shadow

`no-shadow` is enforced by ESLint. Never reuse a name from an outer scope for a loop
variable, a parameter or a local. Rename the inner one to something specific
(`pointIndex`, `startLocation`, `reach`).

### No single-letter names outside tight math

`const p = DETAIL_COLORS` followed by 200 lines of `p.ink` is not a shortcut, it is
obfuscation. An exception: `x`, `y`, `i`/`j` inside a short geometric or index loop.

---

## Constants

### Frozen constants are SCREAMING_SNAKE_CASE

```js
const PALETTE = Object.freeze({ ... });      // yes
const ROUTE_STYLES = Object.freeze({ ... }); // yes
const palette = Object.freeze({ ... });      // no
```

Mutable module state stays camelCase (`let language = 'de'`).

### The vocabulary lives in one module

Instruction types, sides, failure reasons, event names and diagnostic codes are
*fixed identifiers*. Define them once and import them:

```js
// src/core/instruction-types.js
export const INSTRUCTION_TYPES = Object.freeze({ TURN: 'TURN', /* ... */ });
```

```js
switch (instruction.type) {
  case INSTRUCTION_TYPES.TURN: // ...
}
```

A raw `'TURN'` in production code is a typo waiting to become a silent `default`
branch. Tests may keep literals when that reads better.

### Every tuning number gets a reason

A number that is a coordinate or an obvious geometric unit can stay inline. A number
that was *chosen* gets a name and a comment:

```js
// Enough nearby landmarks to keep menus varied without offering half the town.
const LANDMARK_CANDIDATE_LIMIT = 8;
```

```js
for (let attempt = 0; attempt < 3; ...) // no: why 3?
```

---

## Functions

- One job. If the name needs "and", split it.
- Keep the happy path at one level of nesting. Use early returns instead of `else`.
- Prefer pure functions. If a function mutates its argument, say so in the JSDoc
  (`@mutates`) and in the name, and do not mix pure and mutating steps in one pipeline.
- Do not bury a `return` (or a `break`) inside a drawing or data loop. If stopping early
  is intentional, comment it; otherwise let the loop finish.
- No more than four positional parameters. Beyond that, take an object.
- `while (true)` needs a written termination argument, or a guard.

---

## Comments

### Explain why, not what

```js
// The learner types the answer row by row; four rows keeps a task short enough to
// finish in one sitting.
const MAX_INSTRUCTIONS = 4;
```

The code already says *what*. A comment earns its line by recording a decision,
constraint, trade-off or surprise that the code cannot.

### Document contracts, not types

```js
/**
 * Shortest walking distance between two locations, ignoring heading and turn count.
 *
 * `createRoutePlanner` minimizes turns first, which can prefer a long zigzag over a
 * shorter walk with one more turn. This is the plain distance lower bound used to
 * spot such detours.
 */
```

### Do not leave commented-out code or restating comments

Delete it; version control remembers. `// increment the count` above `count += 1` is
noise.

### Mark generated or frozen files

If a file is a recorded corpus or an oracle, its header says so and says not to
regenerate it casually. See `tests/fixtures/phrasing-corpus.js`.

---

## Formatting

- Two spaces, semicolons, single quotes, trailing commas in multi-line literals.
- One statement per line. Long lines (over 120 characters) should be broken
  semantically, not arbitrarily.
- No trailing whitespace.
- Keep one style per file: do not mix `i++` and `index += 1` in the same module.
- Prefer `const`; use `let` only when reassigned (`prefer-const` is enforced).
- Data files are still code: format every entry the same way.

---

## Imports

Order: Node builtins (`node:test`, then `node:assert/strict`, matching the suite),
blank line, internal modules. Keep internal modules alphabetical inside their group.

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createTownIndex } from '../src/core/town-index.js';
import { makeCoreTown } from './fixtures/town.js';
```

Import from the module that owns the concept, not from a barrel, unless the barrel is
the documented interface (language packs may import from `languages/shared/index.js`).

---

## Tests

- Names describe behaviour: `rejects a second TURN without movement in between`, not
  `test turn 2`.
- One behaviour per test. If the name needs "and", split it.
- Assert on observable results, not private structure.
- Do not assert a value that exists only for presentation and is ignored by the
  consumer (see the `taskSummary` `lang` incident in the clean-code audit).
- Put shared towns and instruction lists in `tests/fixtures/`, not in each file.
- A golden oracle is frozen: label it, do not extend it, do not import it from
  production code.
- Every bug fix starts with a failing test.

---

## Documentation

- README links must resolve. Do not name a variable or file that does not exist.
- Every exported function in `src/` gets a one-line JSDoc contract.
- ADRs record decisions; do not rewrite them to match the code. If the code needs to
  change the decision, add a new ADR.

---

## Clean code budget

ESLint enforces the mechanical rules: no shadowing, `const` when possible, `===`,
no `else` after `return`, no nested ternaries, consistent returns, no parameter
reassignment, no implicit coercion, object shorthand and template literals.

Size and complexity are warnings with a fixed budget, so a change cannot quietly
make the codebase bigger:

| Rule | Budget |
| --- | --- |
| `max-len` | 120 columns |
| `max-params` | 4 |
| `complexity` | 15 |
| `max-lines-per-function` | 80 |
| `max-depth` | 4 |
| `max-lines` | 500 |

The budget is a ratchet. `npm run lint` fails when the warning count rises above
the `--max-warnings` number in `package.json`. Do not raise that number to land a
change; split or simplify the code instead. When a change removes warnings, lower
the number in the same commit. When a rule reaches zero, promote it from `warn` to
`error` in `eslint.config.js`.
