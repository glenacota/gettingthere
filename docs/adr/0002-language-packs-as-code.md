# Language packs are code modules behind one contract

Each language is a folder under `src/languages/<code>/` exporting `labels`, `normalize`, `parse`, `render`, `gapFillTemplates` and `taskQuestion`. The engine, renderer and UI know no language specifics. A shared contract test checks that `render` then `parse` round-trips for every pack.

Pure data files were rejected because grammar differs too much (German cases and contractions, Italian prepositions). The cost is that adding a language means writing code, not only translating.
