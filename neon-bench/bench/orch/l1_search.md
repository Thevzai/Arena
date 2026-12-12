You are a read-only search helper for a Godot 4 project. The project folder was added to your workspace (the folder named car-dealer-game). Do not edit or create files and do not run shell commands; use only your file listing, search and read tools.

Task: in the project's game code (folders systems/, ui/, models/, autoload/; ignore tests/ and tools/), find every call of the Economy money methods `credit(` and `debit(` (the methods defined in systems/economy.gd, usually called as `_economy.credit(...)` / `_economy.debit(...)`). Other methods that happen to be named `credit` on other classes are not Economy calls: leave them out, but name them in one line at the end.

For each call answer:
1. file:line
2. credit or debit
3. checked: does the code use the returned bool (in an `if`, assigned, returned)? yes / no

Output, exactly:
- A markdown table with columns `file:line | method | checked`, sorted by file then line.
- A line `TOTAL <n> calls, <k> unchecked`.
- A list of the unchecked ones with one short sentence each on whether ignoring the result looks like a real money bug or is safe (read the surrounding code).
- The one line about non-Economy `credit` methods.
