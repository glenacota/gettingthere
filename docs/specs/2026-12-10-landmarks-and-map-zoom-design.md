# Landmark artwork and map zoom

## Intent

Bring the landmark illustrations from the city landmark mockup into the playable
Town, excluding its bridge. Add the missing landmark kinds so players can use
them in directions.

## Scope and constraints

- Use all 31 non-bridge mockup illustrations. Keep the existing market, kiosk,
  bookshop, fountain and flower shop illustrations.
- Keep existing landmarks, streets and bridges. Add streets and junctions to
  make room for the 17 missing kinds. New connections may change routes.
- Place the harbour by the river and large landmarks toward the outskirts.
- Localize illustration signs through language data. Add German labels and
  grammatical genders for the new kinds. Language packs supply `labels.signs`
  for signed illustrations; missing or blank sign values are errors.
- Draw landmarks and labels in a stable layout. Fit each task's start and
  destination on screen, with padding. Offer keyboard-accessible zoom and
  task-fit controls, dragging, wheel zoom, pinch and double-tap. Keep task
  markers readable and provide controls to find them when off-screen.
- Scale labels with the map. Show a readable caption for labels rendered below
  13 CSS pixels on hover, tap or keyboard focus.
- Keep the existing Canvas, native modules, dependency-free stack and bridge
  artwork. Preserve accessible map descriptions and route verification.

## Approaches

The selected approach uses one stable map layout, redrawn at each zoom level.
Roads, artwork, labels and task overlays stay in place as the player zooms.
Recomputing landmark placement for each zoom was rejected because illustrations
could jump to different positions.

The map navigation extends the scrollable Canvas. Accessible label targets and
fixed-size task markers overlay the drawing; street labels remain on streets.

## Verification

Test landmark coverage, German labels and grammar, playable routes, stable zoom,
task framing, gesture handling, markers and captions. Run the existing test suite
and inspect desktop and narrow layouts in a browser.
