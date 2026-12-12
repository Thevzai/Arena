# Task: "Arı Kovanı", a small Godot 4 game

Build a Godot 4.7 project in the current folder (GDScript only, no C#, no addons, no external downloads).
You have about 10 minutes. Godot is NOT installed for you: you cannot run the engine, so write carefully
(you may run `python <file>` or `node <file>` if you want to check logic). Hidden automated tests will run it
headless in Godot 4.7.2, and people will watch it being played at 1280×720.

## The game
A bee flies on an 8×8 field of cells, collects nectar from flowers and brings it back to the hive.
All visible text in Turkish. Draw everything yourself (`_draw()`, ColorRect, Polygon2D, Labels...): no image files.
Make it look good and feel nice: colours, layout, feedback are your choice.

## Files
- `project.godot` with `run/main_scene="res://ana.tscn"`, window 1280×720.
- `ana.tscn`: its root node has a script (`ana.gd` or any name) with the API below.
- A `Label` named `BalEtiketi` somewhere under the root, whose text always contains the current `bal` number.

## Rules (hidden tests check these exactly)
Cells are `[x, y]`, `x` and `y` from 0 to 7. `x` grows to the right, `y` grows downward. The hive is at `[0, 0]`.
- `yeni_oyun(tohum: int)`: start a new game. Bee at `[0, 0]`, `enerji` = 10, `tasinan` (carried) = 0, `bal` (honey) = 0,
  `bitti` = false. Exactly 6 flowers on distinct cells, never on the hive, each with `nektar` = 2 or 3.
  The same `tohum` must always give the same flowers (use `RandomNumberGenerator` with `seed = tohum`);
  different seeds should usually give different layouts. Call `yeni_oyun` with any seed in `_ready()`.
- `hareket(yon: String) -> bool`, `yon` is `"yukari"`, `"asagi"`, `"sol"` or `"sag"`.
  If `bitti` is true, or the move would leave the field: nothing changes, return false. Otherwise:
  1. the bee moves one cell, `enerji -= 1`;
  2. if it is on a flower with `nektar > 0` and `tasinan < 3`: `tasinan += 1`, that flower's `nektar -= 1`
     (a flower with 0 nectar disappears from the list);
  3. if it is on the hive: `bal += tasinan`, `tasinan = 0`, `enerji = 10`;
  4. if `enerji == 0` now: `bitti = true`.
  Return true.
- `durum() -> Dictionary` returns exactly
  `{"konum": [x, y], "enerji": int, "tasinan": int, "bal": int, "bitti": bool, "cicekler": [{"konum": [x, y], "nektar": int}, ...]}`
  (plain Arrays of ints, not Vector2i) and always matches what is on screen.
- Arrow keys move the bee: handle them in `_unhandled_input(event)` (or `_input`) with
  `event.is_action_pressed("ui_up")` / `"ui_down"` / `"ui_left"` / `"ui_right"`, calling `hareket`.
- No script errors when the scene runs.

When done, reply with one short paragraph: what you built and how you checked it.
