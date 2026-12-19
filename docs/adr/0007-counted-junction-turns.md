# Parse a counted junction turn as one instruction

ADR 0005 added `TURN_AT_JUNCTION { n, turn }` and requires each pack to parse its composed sentences back into the same instruction window. The German and Italian parsers still read "an der zweiten Kreuzung links ab" / "giri a destra al secondo incrocio" as `n` STRAIGHT instructions followed by a TURN, and the shared parse pipeline drops a leading STRAIGHT to keep the count right (`replacesLeadingStraight`). That behavior predates the instruction.

## Decision

A counted junction turn parses to one `TURN_AT_JUNCTION { n, turn }`. A STRAIGHT before it stays a separate instruction. The rendered text does not change. In gap-fill, the turn direction is the interactive slot and the ordinal is fixed text, so the row practises the turn rather than counting (Italian already orders the direction first; German reorders).

## Why

- ADR 0005's round-trip rule: what a pack renders, it must parse back to the same instructions.
- Task generation can then fold a STRAIGHT followed by a TURN into one row (the playtest's item 5), because the folded instruction parses back to itself.
- The instruction already exists in the contract and the simulation; the parser was the only piece treating the phrase as a different sequence.

## Consequences

- Parsing "Biegen Sie an der zweiten Kreuzung links ab." returns one instruction instead of three. The walk is the same, so map and scoring behavior do not change.
- `replacesLeadingStraight` becomes dead and is removed from the shared pipeline.
- Tests and the characterization corpus that pin the old instruction list change case by case; the corpus comment that says TURN_AT_JUNCTION is not round-tripped is removed.
- Merging consecutive STRAIGHT instructions into `STRAIGHT { n }` is a separate decision and is not covered here.
