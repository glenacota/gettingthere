# Add richer instructions and compose sentences in the language pack

Players give directions in more ways than the closed instruction set allows, and real directions are connected sentences, not a list of one-liners. We extend the instruction set with a few forms people actually use, and we handle human-sounding compound sentences in each language pack's phrasing layer, not as new compound instructions.

## New instructions

- `PASS` and `UNTIL` take an optional `side` (`left` or `right`) for street-side landmarks.
- `TURN_AT_JUNCTION { n, turn }`: go straight to the nth intersection ahead, then turn. A Kreuzung is any junction, including one with no side street. This follows German usage, and the decision was made by the project owner on 2026-12-17.
- `TURN_AT_END { turn }`: go straight to the end of the street, then turn.
- `DESTINATION_IS { relation }`: final, non-moving statement (`left`, `right`, `ahead`) that is true only if the destination is on the next stretch of the current street.
- `TURN_INTO { street }` and `FOLLOW { street }`: named streets and bridges become valid in directions. This reverses the M2 non-goal that street names stay map-only.

## Composition

Instructions stay atomic. A pack may render a window of instructions as one sentence and must parse that sentence back into exactly the same window. Parsing splits into sentences first and tries compound patterns before falling back to clause splitting, so commas and conjunctions inside a compound sentence do not break it. `render` composes only on request; gap-fill keeps one sentence per instruction.

## Consequences

Verification is still parse-and-simulate (ADR 0001) and the pack contract keeps its five exports (ADR 0002). Each language needs a composition rule set and a native-speaker review of its golden sentences. `DESTINATION_IS` ends a walk short of the destination, so simulation reports how it arrived and scoring adds the remaining distance.
