# Towns are hand-authored street graphs

A Town is data: junctions, street segments and anchored landmarks. The canvas is drawn from the graph, so the engine can compute routes and verify Directions on exactly what the player sees.

Free-form drawings and procedural generation were rejected: the former cannot be verified, and the latter makes layouts hard to recognize and tune.
