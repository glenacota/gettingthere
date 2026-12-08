# Glossary

**Town**
A hand-authored map: streets, a river, bridges and landmarks. "Map view" refers only to its drawing on screen.

**Junction**
A point where street segments meet or end.

**Street segment**
A stretch of street between two junctions. Bridges are a special kind of street segment.

**Landmark**
A building of a recognizable kind (post, theater, station, cafe, cinema, police, townhall, ...) attached to a junction or to one side of a street segment. May have a proper name (e.g. "Café Sonnenschein") that is never translated.

**Task**
One exercise: a start, a destination and a start heading.

**Route**
The sequence of street segments a walker follows.

**Simplest route**
The route with the fewest turns; shortest distance breaks ties.

**Instruction**
One abstract, language-independent step of directions (turn, go straight, take the Nth street, pass a landmark, cross a bridge, ...).

**Directions**
The player's answer, as text in the target language.

**Language pack**
The self-contained module for one target language: landmark labels, parsing of Directions into Instructions, and rendering of Instructions into text.

**Target language**
The language being learned. Distinct from the interface language, in which buttons and feedback are shown.

**Valid route**
A route that ends at the destination. Correct even if it is not the simplest route.
