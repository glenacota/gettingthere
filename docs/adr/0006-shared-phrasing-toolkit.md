# Share one internal phrasing toolkit between language packs

Language packs keep the six-export contract from ADR 0002, but they no longer each implement it. One internal toolkit under `src/languages/shared/` owns the mechanics every pack repeated: the parse pipeline (split sentences and clauses, strict match, flexible fallback, typo search, all-or-nothing result), the render loop and connectors, the gap-fill skeleton, the template constructors, the diagnostic envelope and the shared diagnostic codes.

The toolkit is internal, not a seventh pack export. Each pack supplies hooks grouped by stage: `data` (landmark genders, typo vocabulary, diagnostic messages), `parsing` (`normalize`, `splitUnits`, `splitClauses`, `parseClause`, `parseFlexibleClause`), `rendering` (`renderInstruction`, `connectorFor`, `taskQuestion`) and `gapFill` (`gapFillTexts`). `createLanguagePack(hooks)` assembles them into the pack object the registry consumes.

Copies were rejected because they already drift: German typo hints can correct a clause into several instructions through `render`, Italian only a single instruction through `renderInstruction`; Italian hard-codes `Poi ` where German computes a connector; `INFORMAL_REGISTER` exists only in Italian; diagnostic copy is English in German but Italian in Italian; `continueSentence` inverts in German and only lowercases in Italian.

## Consequences

Behaviour is preserved first, in incremental steps, guarded by a characterization corpus at `tests/fixtures/phrasing-corpus.js`. Unifying the drift listed above changes player-visible output and is done separately, with the corpus showing exactly what changed. Adding a language now means supplying matchers and phrases, not a pipeline.
