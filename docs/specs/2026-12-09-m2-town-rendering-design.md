# M2 Town Rendering Design

## Intent

Make the verified M1 Town graph visible as a readable, friendly map. This gives later language and gameplay milestones one real Town that learners can navigate.

## Goals

- Render the first playable Town, a riverside grid, on the existing canvas.
- Use a soft-atlas visual style with streets, an explicit river path, bridges, junctions, landmarks, and German street-name labels.
- Place landmarks at junctions and beside road segments. Give each landmark a unique anchor and make every landmark usable as a start or destination.
- Include at least 20 landmarks in every playable Town. Keep smaller synthetic Towns valid for core tests.
- Group connected road segments into named streets. A named street may bend but cannot fork.
- Keep street names in language data, separate from Town topology. Street labels are map-only in M2; do not extend the instruction set.
- Draw landmarks with simple built-in shapes; add no image assets, rendering dependency, or build step.

## Non-goals

- Language parsing, gameplay tasks, route overlays, map editing, or a second playable Town.
- Support for non-cardinal roads or one-way streets.
- Making street names valid direction instructions.
- Enforcing the 20-landmark minimum on synthetic graph fixtures.

## Constraints and agreed rules

- Keep the existing vanilla JavaScript, ES modules, Canvas, and `node:test` setup.
- Retain M1 graph behavior. Add presentation data without coupling route search or simulation to rendering.
- Use the graph's coordinate plane for the river path and street geometry.
- A landmark may anchor at a junction or at a position on one side of a street segment. All playable landmark anchors must be unique.
- A playable Town has at least 20 landmarks and includes both junction and segment-side anchors. No fixed ratio is required.
- When a Town repeats a landmark kind, distinguish each occurrence with a unique proper name. Translate the kind label; preserve the proper name.
- Every named street has a stable Town ID and a localized display label. Segments belonging to the same street share its ID, including around bends. Separate street IDs at forks.
- Bridges may cross the river or grade-separate a road crossing. Keep bridge semantics from M1.
- Draw street-name labels on the road surface in the active learning language. Names remain labels, not instructions.

## Approaches

### Layered Canvas functions — selected

Draw the map in visual order with small functions for the river, streets, bridges, junctions, landmarks, and labels. This fits the existing canvas and avoids a second rendering model. It is the simplest approach for one static Town and keeps the map renderer independent from graph algorithms.

### Scene description plus Canvas painter

Build an intermediate list of shapes and labels, then paint that list. This makes rendering commands easier to inspect independently, but introduces a second representation without a current need.

### SVG

SVG could provide crisp scaling and inspectable elements, but conflicts with the existing Canvas direction and planned rendering surface. Do not use it for M2.

## Proposed data and rendering design

- Keep `junctions`, `segments`, and `landmarks` as the route graph. Add `Town.streets` entries with stable `id` values; each road segment references one through `streetId`.
- Add explicit river points as `Town.river`, an open array of `{ x, y }` points in the same coordinate plane as junctions. Treat the points as authored geometry, not inferred from `riverAdjacent`.
- Keep `riverAdjacent` as a route/simulation marker. Do not use it to calculate the river's visible position.
- Keep a minimal German display-name module for M2, keyed by stable street ID and landmark kind. M3 can extend it into the full German language pack and add parsing/rendering contracts.
- Expose one Canvas entry point that receives a validated Town, target-language display labels, and canvas dimensions. Keep feature-specific drawing helpers private to the renderer unless tests show a need for a public seam.
- Fit graph coordinates into the available canvas area while preserving aspect ratio and north-up orientation. Scale the backing canvas for device pixel ratio.
- Draw background, river, ordinary roads, bridges, then landmarks and street labels. Place junction landmarks at their junction and segment-side landmarks outside the road edge, using the anchor side.
- Draw one name label per named street on a suitable segment. Align the label with that segment and use enough contrast to remain readable over the road. Avoid covering junction and landmark markers.
- Use hand-authored Riverside-grid data with at least 20 unique landmark anchors and multiple named streets. Include at least one bridge over the river. The completed Town data is in `src/maps/riverside-grid.js`; German map labels are in `src/languages/de/map-labels.js`.
- The Canvas renderer is implemented in `src/render/town-canvas.js`; its private layers preserve aspect ratio, support HiDPI backing dimensions, and avoid label collisions.
- Keep `validateTown` focused on graph structure. Add playable-map checks for the landmark minimum and named-street/river data so synthetic fixtures remain small.

## Verification

- Add `node:test` coverage for playable-map rules, named-street continuity and non-forking groups, river geometry validation, landmark anchor placement, and missing language labels.
- Test that the Canvas renderer draws each visual layer and maps world coordinates into the viewport while preserving aspect ratio.
- Run `npm test`.
- Open the static site in a browser and verify the Riverside grid is readable at desktop and narrow viewport widths.

## Builder calls

- Use simple function-drawn landmark symbols rather than hand-authored image assets.
- Add the minimal German display-name module in M2 because the Town needs target-language labels before the full M3 pack exists.
- Place one street-name label on the longest segment in each named street, oriented with that segment. This limits clutter on a map with at least 20 landmarks.
- Keep the 20-landmark requirement in playable-map checks, not the shared M1 graph validator.
- Treat explicit river points as a single open path. Rendering may smooth the line visually without changing its authored points.
- Use `Town.streets: [{ id }]`, `segment.streetId`, `Town.river: [{ x, y }]`, and optional `landmark.name` values to distinguish repeated kinds. Keep playable-map validation separate from `validateTown`.

## Completion

- Integrated the Canvas renderer with responsive resizing and an accessible map description.
- Narrow viewports use a keyboard-scrollable map region so the labels remain legible.
- Verified desktop and narrow layouts in the browser; `npm test` passes 58/58.
