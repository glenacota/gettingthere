# Count repeated straight rows as one instruction

After ADR 0007 folds a STRAIGHT followed by a TURN into one junction turn, a route can still have several STRAIGHT rows in a row. Each row repeats the same command, so the row list is longer than the walk it describes. The instruction stays atomic: the count belongs to `STRAIGHT`, not to a phrasing-layer merge of rows.

## Decision

`STRAIGHT` takes an optional positive integer `n`, default 1. The simulation walks `n` junctions straight ahead. German renders `Gehen Sie zwei Kreuzungen geradeaus.` and Italian `Vada dritto per due incroci.` Counts up to twelve use number words, larger counts stay digits, matching the ordinal rule. Task generation merges consecutive STRAIGHT instructions after the passing-row cap and the straight-and-turn fold.

The count is not a gap-fill slot. The command remains the gap, so the learner still chooses between going straight and turning; the count is part of the correct option only.

## Consequences

- The contract stays backward compatible: an instruction without `n` behaves exactly as before, and the existing texts and tests do not change.
- A bad count is reported as `invalid_instruction`.
- The repeated-straight rendering (`Weiter geradeaus.` / `Prosegua dritto.`) no longer comes from generated tasks, but the packs still support it for direct input.
- The counted wording is a draft for native review, like the other phrasing changes from the playtest.
