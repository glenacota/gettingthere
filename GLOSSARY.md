# Glossary

**Town**
A hand-authored map: streets, a river, bridges and landmarks. "Map view" refers only to its drawing on screen.

**Junction**
A point where street segments meet or end.

**Street segment**
A stretch of street between two junctions. Bridges are a special kind of street segment and count as side streets. In `CROSS`, `street` means an ordinary, non-bridge segment.

**Named street**
A continuous street made of one or more connected street segments. It may bend but does not fork. Its name is a learning-language map label.

**Landmark**
A building of a recognizable kind (post, theater, station, cafe, cinema, police, townhall, ...) attached to a junction or to one side of a street segment. A segment-side landmark has a position along that segment. May have a proper name (e.g. "Café Sonnenschein") that is never translated.

**Task**
One exercise: a start location, a destination location and a start heading. Locations may be junctions or landmarks.

**Route**
The ordered street segments a walker follows. The route may start or end partway along a segment.

**Simplest route**
The route with the fewest turns; shortest distance breaks ties.

**Instruction**
One abstract, language-independent step of directions (turn, go straight, take the Nth street, pass a landmark, cross a bridge, ...).

**ARRIVE**
An optional final instruction that confirms the walker reached the destination.

**Directions**
The player's answer, as text in the target language.

**Language pack**
The self-contained module for one target language: landmark labels, parsing of Directions into Instructions, and rendering of Instructions into text.

**Target language**
The language being learned. Distinct from the interface language, in which buttons and feedback are shown.

**Valid route**
A route that ends at the destination. Correct even if it is not the simplest route.

**Town index**
The shared read model over a Town: id lookups, exits by junction and direction, landmark anchors and the walking math. Consumers take it instead of scanning the Town's arrays.

**Phrasing toolkit**
The internal shared module behind every Language pack: parse pipeline, render loop, gap-fill skeleton, templates and diagnostics. A pack supplies only its matchers, phrases and language data.

**Gap list**
The mounted gap-fill rows for one Task: slots, choice menus, row locking, focus, ARIA and the remaining-gaps hint.
