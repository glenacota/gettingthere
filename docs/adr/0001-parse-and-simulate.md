# Verify answers by parsing and simulating, not by matching answer lists

Player Directions are parsed by the language pack into Instructions, and the engine walks them on the Town graph. The answer is correct if the walk ends at the destination, and any valid parse counts.

Matching against pre-written accepted answers was rejected: it cannot recognize alternative valid routes, and every new Town and language would need new answer lists. The cost of this choice is that each language needs a tolerant parser.
