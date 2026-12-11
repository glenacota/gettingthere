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

## Riverside map refinement

Keep the street network and canvas roughly square, and move segment-anchored
landmarks off bridges. Bridge-end junctions remain valid landmark locations.
Extend the wider river to the canvas edges and keep its boat within the water.
Continue the river through viewport padding at every zoom level.
Place the harbour artwork by the river while retaining its street anchor.
Keep landmark labels and artwork clear of roads, and label alternating street
segments. Add non-interactive scenery and a Riverside entrance sign. Preserve
landmark identities, accessible captions and route verification.

## Landmark groups and bridge names

Replace the two outer vertical streets with Brunnenweg and Hafenweg. Keep the
six resulting outer street ends as dead ends. Name each bridge separately from
the streets on either bank; bridge names are map labels, not new directions
grammar. Preserve each landmark's route location when splitting a street.

Place each landmark label below its illustration. Keep both clear of roads and
other landmark groups, and connect the group to its route location. Enlarge the
Riverside sign. Mouse hover and keyboard focus highlight the illustration and
label, and its street marker with a thick white highlight edged in black.
A touch highlights the selected landmark for four seconds; selecting
another replaces it and selecting the same one restarts the timer. Dismissing a
small-label caption does not cancel the highlight. The boat is non-interactive.

## Five vertical roads

Remove Mühlgasse and Lindenallee. Add Sonnenweg on the northeast bank and
Wiesenweg on the southwest bank, opposite Brunnenweg and Hafenweg respectively.
Keep the existing three bridges, outer dead ends, and all landmark identities.
Reattach landmarks whose streets were removed and preserve locations when
splitting streets for the new junctions. Routes may change.
