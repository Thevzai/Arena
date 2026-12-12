Review the new GDScript file `loan_system.gd` (Godot 4) below for real bugs against the rules and spec. Report only real defects: no style nits, no suggestions for features.

Project rules:
- Money is always `int` Turkish lira, never `float`.
- All randomness comes from the seeded `RandomNumberGenerator` passed in, so saves and tests are reproducible.
- Static typing everywhere.

Spec for this file:
- `daily_interest(principal, rate_percent)`: a monthly percentage spread over 30 days, rounded down, in int lira.
- `settle_morning` runs every in-game morning. Each loan pays its daily interest from the player's money.
- A loan becomes overdue on the morning of day `start_day + MAX_DAYS`; from that morning on, every morning also charges `LATE_FEE` and emits `"loan_overdue"`.
- After a reload `settle_morning` may be called a second time for the same day; it must never charge twice for one day.
- Each loan has a 10 % chance per morning to emit `"loan_audit"`.

`GameStateData` has `money: int`, `day: int`, `loans: Array[LoanData]`. `LoanData` has `principal: int`, `rate_percent: int`, `start_day: int`, `last_settled_day: int` (starts at -1).

```gdscript
1  class_name LoanSystem
2  extends RefCounted
3  ## Daily loan settlement. Called by GameClock each morning.
4
5  const MAX_DAYS: int = 30
6  const LATE_FEE: int = 2500
7  const AUDIT_CHANCE: int = 10 # percent
8
9  static func daily_interest(principal: int, rate_percent: int) -> int:
10 	@warning_ignore("integer_division")
11 	return principal * rate_percent / 100 / 30
12
13 static func settle_morning(state: GameStateData, rng: RandomNumberGenerator) -> Array[String]:
14 	var events: Array[String] = []
15 	if state.loans.is_empty():
16 		return events
17 	for loan: LoanData in state.loans:
18 		var interest: int = daily_interest(loan.principal, loan.rate_percent)
19 		var balance: float = state.money - interest
20 		if state.day > loan.start_day + MAX_DAYS:
21 			balance -= LATE_FEE * 1.0
22 			events.append("loan_overdue")
23 		state.money = balance
24 		loan.last_settled_day = state.day
25 		var roll: int = randi() % 100
26 		if roll < AUDIT_CHANCE:
27 			events.append("loan_audit")
28 	return events
```

Answer as a numbered list. Each item: line number(s), severity (HIGH / MEDIUM / LOW), one sentence on what goes wrong, one sentence on the fix. If you find nothing, say "none".
