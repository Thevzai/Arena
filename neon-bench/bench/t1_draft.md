You write GDScript for Godot 4 (never Godot 3 syntax). Write two files.

File 1: `money_split.gd`
- `extends RefCounted`, no `class_name`.
- Static typing everywhere (typed params, returns, variables). Money is always `int` (Turkish lira, no fractions); never use `float` anywhere.
- Running the files must print no `INTEGER_DIVISION` warning. Where you divide two ints, put `@warning_ignore("integer_division")` on its own line directly above that statement (not above the `func`: there it does not silence the warning).
- `static func split(total: int, parts: int) -> Array[int]`
  - Returns `parts` ints that sum exactly to `total`, differ by at most 1, larger ones first.
  - `parts < 1` or `total < 0` → return an empty array.
- `static func installment_plan(price: int, down_percent: int, months: int) -> Dictionary`
  - `down` = `price * down_percent / 100`, rounded down.
  - The rest (`price - down`) is split over `months` with `split()`.
  - Returns `{"down": int, "monthly": Array[int]}`.
  - Refuse (return `{}`) when `price < 0`, `down_percent` is outside 0..100, or `months < 1`.

File 2: `test_money_split.gd`
- `extends SceneTree`, all work in `func _init() -> void`.
- `const MoneySplit := preload("res://money_split.gd")`.
- At least 10 checks, edge cases included (zero total, parts > total, refusals, sum check).
- Print one line `PASS <passed>/<total>` at the end and `quit(0)` if all passed, else `quit(1)`.

Output format, exactly: two fenced code blocks, each starting with a comment line naming the file:

```gdscript
# file: money_split.gd
...
```

```gdscript
# file: test_money_split.gd
...
```

No other code blocks. A short note after them is fine.
