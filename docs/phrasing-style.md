# Direction phrasing style guide

How the model directions are worded in the `de`, `it` and `en` packs, and what is still open.
It covers the model route (`render` with `compose: true`) and the gap-fill rows that mirror it.

## Rules the code follows

1. **One instruction, one form.** Each instruction has a canonical rendering per pack (table below).
   The parser accepts more variants than the renderer produces; the renderer stays narrow.
2. **Register.** German renders `Sie`, Italian renders `Lei`, English has no register. Informal `du`/`tu` forms are parsed
   with an `INFORMAL_REGISTER` note but are never rendered.
3. **Connectors.** German uses `Danach` after a turn, `Dort` after a row that named a place
   (`PASS` or `UNTIL`) whether or not the next row turns, and `Dann` otherwise. Italian uses
   `Poi`. A sentence that follows a connector is lower-cased; a sentence with no connector
   keeps its capital. English uses `Then` before every row except the closing `You have arrived.`,
   and it never merges a sided PASS with a turn (the model route keeps separate sentences).
4. **No connector before a composed sentence.** `Gehen Sie weiter geradeaus, ... und biegen Sie
   dann rechts ab` already carries `dann`; `Poi` would double the Italian `poi`.
5. **Repeated straight.** The second and later STRAIGHT in a row render as
   `Weiter geradeaus.` / `Prosegua dritto.` instead of repeating the full command.
   Generated tasks merge a straight run into one counted instruction (ADR 0008), so this
   applies to direct input only.
6. **Composed pass and turn.** Only a sided PASS followed by a left/right TURN is merged:
   - `Gehen Sie weiter geradeaus, bis Sie {links|rechts} {am|an der} X vorbei sind, und biegen Sie dann {links|rechts} ab.`
   - `Vada dritto finché non passa davanti {al|allo|alla|all'}X sulla {sinistra|destra}, poi giri a {sinistra|destra} all'incrocio successivo.`
7. **Destination last.** Every model route names the destination in its final step (`UNTIL`) or
   names it and then closes with `ARRIVE` (`Sie sind da.` / `È arrivato.`).
   If a passed landmark would swallow the destination, the destination wins; at the row cap
   the PASS is replaced rather than overflowing.
8. **Gap menus.**
   - The correct option is always present; a menu never has two options with the same effect.
   - Command gaps offer turns, never another command that can move the same segment.
     `ARRIVE` is contrasted with a straight move, because a turn at the goal would still be there.
   - A U-turn is never offered: the model route never takes one, so the option only reveals
     that the row is a turn.
   - A `TURN_AT_JUNCTION` gap offers the turn direction; the ordinal is fixed text, so the row
     practises the turn rather than counting crossings.
   - Landmark distractors are the 8 nearest landmarks. They never include the start
     (except `TURN_AT`, where the start junction is a legitimate target) or the destination
     before the closing step.

## Canonical forms

| Instruction | German | Italian | English |
|---|---|---|---|
| `TURN left/right/around` | `Biegen Sie links ab.` / `... rechts ...` / `Kehren Sie um.` | `Giri a sinistra.` / `... destra ...` / `Torni indietro.` | `Turn left.` / `... right.` / `Turn around.` |
| `STRAIGHT` | `Gehen Sie geradeaus.` (then `Weiter geradeaus.`; counted `Gehen Sie zwei Kreuzungen geradeaus.`) | `Vada dritto.` (then `Prosegua dritto.`; counted `Vada dritto per due incroci.`) | `Go straight.` (then `Keep going straight.`; counted `Go straight for two intersections.`) |
| `TAKE_NTH` | `Nehmen Sie die zweite Straße links.` | `Prenda la seconda strada a sinistra.` | `Take the second street on the left.` |
| `TURN_AT` | `Biegen Sie am Schloss rechts ab.` | `Giri a destra al castello.` | `Turn right at the castle.` |
| `UNTIL landmark` | `Gehen Sie bis zum Rathaus.` | `Vada fino al municipio.` | `Walk until you reach the town hall.` |
| `UNTIL landmark + side` | `Gehen Sie bis zum Rathaus auf der linken Seite.` | `Vada fino al municipio sulla sinistra.` | `Walk until you reach the town hall on the left.` |
| `UNTIL junction` | `Gehen Sie bis zur nächsten Kreuzung.` | `Vada fino al prossimo incrocio.` | `Walk until you reach the next junction.` |
| `PASS landmark` | `Gehen Sie am Rathaus vorbei.` | `Passi davanti al municipio.` | `Walk past the town hall.` |
| `PASS landmark + side` | `Gehen Sie links am Rathaus vorbei.` | `Passi davanti al municipio sulla destra.` | `Walk past the town hall on the right.` |
| `TURN_AT_JUNCTION` | `Biegen Sie an der zweiten Kreuzung links ab.` | `Giri a sinistra al secondo incrocio.` | `Turn left at the second junction.` |
| `TURN_AT_END` | `Biegen Sie am Ende der Straße rechts ab.` | `Giri a destra alla fine della strada.` | `Turn right at the end of the street.` |
| `DESTINATION_IS` | `Ihr Ziel liegt auf der linken Seite.` | `La destinazione è sulla sinistra.` | `The destination is on the left.` |
| `CROSS bridge/street` | `Gehen Sie über die Brücke.` / `... Straße.` | `Attraversi il ponte.` / `... strada.` | `Cross the bridge.` / `Cross the street.` |
| `ALONG river` | `Gehen Sie am Fluss entlang.` | `Vada lungo il fiume.` | `Walk along the river.` |
| `ARRIVE` | `Sie sind da.` | `È arrivato.` | `You have arrived.` |

## Task generation coverage

The Riverside Grid pool (678 tasks per language) now exercises `TURN`, `STRAIGHT`, `PASS`,
`UNTIL landmark`, `TURN_AT`, `UNTIL junction` and `TURN_AT_JUNCTION` (a `STRAIGHT` followed by
a `TURN` is folded into one junction turn, ADR 0007). `ARRIVE` is supported by the packs and the
simulation but paused from generation: its only menu contrast is "go straight", so the row is
answerable without the map. Three documented forms are not generated, and the reason is
structural rather than stylistic:

- **`CROSS` and `ALONG`:** no simplest route in the town crosses a bridge or follows two or more
  river-adjacent segments in a row (0/678 routes each). Teaching them needs a town or route
  decision, not a phrasing change.
- **`TAKE_NTH`:** taking the n-th branch also traverses the branch segment, while the model's
  TURN only changes heading and lets the next instruction move. The instruction does not line up
  with the simplest-route instruction list without a new route model.
- **Full merge of consecutive STRAIGHT rows:** needs a straight instruction that carries a count
  (for example `STRAIGHT { n: 2 }`), which changes the shared instruction contract.

## Native review queue

These need a native ear; the code deliberately does not change them yet.

- Italian `sulla sinistra` after a landmark (`Passi davanti alla panetteria sulla sinistra`):
  does it clearly mean the landmark's side, or can it read as the walking side?
- Italian map vocabulary: `benzinaio` (attendant) for a petrol station, `caserma` for a fire station.
- German `links am X vorbei` (now rendered) vs the longer `am X auf der linken Seite vorbei`.
- Counted straight: German `zwei Kreuzungen geradeaus` and Italian `per due incroci`.
- English `Then` before every row: correct, or should some rows open without a connector?
- German connector mix (`Dann` / `Dort` / `Danach`, roughly 70% of sentences) and Italian `Poi`.
- Whether `ARRIVE` after `UNTIL` feels like closure or repetition (`Gehen Sie bis zum Bahnhof. Sie sind da.`).
- Connector before two same-verb sentences: currently kept (`Dann gehen Sie am X vorbei. Dann gehen Sie am Y vorbei.`).

## Changing a form

1. Change the pack's `renderInstruction`, parser and `gapFillTemplateFor` together.
2. Keep `render` followed by `parse` round-tripping; `tests/language-pack.contract.test.js` and
   `tests/phrasing-corpus.test.js` are the gate.
3. Run `tests/gap-menus.test.js`: one model answer per gap, no two options with the same effect,
   destination named at the end.
4. Run `npm test` and `npm run lint`.
