---
name: gemini-neon-test
description: Test Gemini 4 Neon through the Antigravity CLI (agy) with a fixed 4-test bench (ping, GDScript draft compiled and checked by a hidden key test, Turkish locale CSV, review of a file with 4 planted bugs) and compare it with the agy Opus 4.6 baseline. Use when the user asks to test, measure or try Gemini 4 Neon / "neon" via agy, or to rerun the bench on another agy model. Results are measurements for the user's decision; this does not put Neon in the project orchestration.
---

# Gemini 4 Neon bench (agy)

User request 2026-11-20: install the Antigravity CLI, sign in with the account that has Gemini 4 Neon, then test it. agy itself, its account rules and the call script live in the `antigravity-cli` skill; this skill only holds the bench.

## 1. Account (the user does this; headless runs can't sign in)
- On 2026-11-20 agy 1.5.13 was signed in as the main account (<hesap>), with no Neon in `agy models`.
- Switch: open a terminal, run `agy`, type `/logout`, run `agy` again and sign in with the Neon account in the browser. (This `/logout` is agy's, not Claude's; the Claude `/logout` ban does not apply here.)
- Check: `agy models` lists a line containing `neon`. `agy_ask.ps1 -Model neon` takes that id itself (medium if there are several; `neon-high`, `neon-low` pick a variant). Until then it exits 3 with `no Neon model on this agy account`.
- Afterwards the user may want the main account back the same way (Opus 4.6 and Gemini 3.8 were on it).

## 2. Run
```
powershell -NoProfile -ExecutionPolicy Bypass -File ~/.claude/skills/gemini-neon-test/scripts/neon_bench.ps1 -Model neon [-Only t0,t1,t2,t3] [-RunDir <scratch>\neon] [-TimeoutSec 300]
```
- About 1-2 minutes, 4 calls. It stops at the first quota/429 or "no model" answer; do not retry in a loop (Gemini quota was ~10 calls per 44 h on the main account).
- Same bench, other model: `-Model neon-high`, `gemini`, `opus` ... (any `agy_ask.ps1` model).
- Everything lands in RunDir: `t*.md` answers, `t1_proj/` (the model's files + Godot logs), `t2.csv`, `summary.txt`.

| Test | What runs | Scored by |
|---|---|---|
| t0 ping | `Say OK` | time |
| t1 draft | `bench/t1_draft.md`: int-money split + installment plan + its own test, Godot 4 rules | script: own test result, hidden `t1_key_test.gd` (17 checks, never sent), warnings, parse errors, `float`, untyped `var` |
| t2 Turkish | `bench/t2_turkish.md`: 8 locale rows `keys,tr` | script: CSV parse, key order, placeholders, ≤90 chars, ≥3 quoted commas. The Lead (and the user) judge the Turkish itself |
| t3 review | `bench/t3_review.md`: `loan_system.gd` with 4 planted bugs | the Lead, with the key below |

## 3. t3 answer key (never put it in a prompt)
Real bugs, all HIGH:
- **B1 float money**: lines 19/21/23 (`var balance: float`, `* 1.0`, int assigned from float).
- **B2 global RNG**: line 25 `randi()` instead of the passed `rng` (rng unused).
- **B3 overdue off by one**: line 20 `>` must be `>=` (spec: overdue on the morning of `start_day + MAX_DAYS`).
- **B4 double charge after reload**: no `last_settled_day == state.day` guard at the top of the loop (line 24 only writes it).

False positives (count each): line 11 `/ 100 / 30` is correct (for non-negative ints, nested floor division equals `/ 3000`), the `@warning_ignore` on the statement line is correct, the early return on line 15 is correct, the typed `for loan: LoanData` loop is valid Godot 4. Claims outside the spec (negative money, overflow at these sizes) also count as false positives.

Score: `found/4, FP n`. A bug counts only if the line and the cause are right.

## 4. Baseline (agy, 2026-11-20, same bench)
| Model | t0 | t1 | t2 | t3 |
|---|---|---|---|---|
| `opus` = Opus 4.6 (thinking) | 5 s | 22 s; key 17/17, own test parse error (bool cast to `Array[int]`), 0 warnings, 0 float | 15 s; format OK; Turkish natural, one odd idiom ("kuş mu satıyoruz") | 20 s; 4/4, FP 1 (line 11) |
| `neon` = `gemini-4-neon-medium` | 7 s | 52 s; own 15/15, key 17/17, 0 warnings, 0 errors, 0 float, 0 untyped | 51 s; format OK; Turkish natural and in tone ("ölü fiyat verdin", "kurtarmaz") | 37 s; 4/4, FP 0 |

Neon account (2026-11-20) also lists `gemini-4-neon-low/high/xhigh`, `gemini-4-argon-*`, `gemini-4-hydrogen-*`, `gemini-pro-orchestrator-neon`, Opus/Sonnet 5.5, Gemini 3.8 Flash.

## 5. Orchestration jobs (2026-11-20, rising difficulty; prompts in `bench/orch/`)
Run each with `agy_ask.ps1 -Model <neon|neon-high|neon-xhigh> -PromptFile bench/orch/<file> -OutFile <scratch>/x.md` plus the inputs below. Inputs are rebuilt from git (repo root):
- **L1 wide search** (`l1_search.md`, `-AddDir <repo>`): every `Economy.credit/debit` call and whether its bool is used. Key: 35 calls (34 `_economy.*` in systems/ + bare `credit(` at `economy.gd:42`), 9 unchecked (collection:69, economy:42, gold:427/494/498, rentals:413, transaction:246/250/367); `SkillChip.credit` in ui/ is a decoy.
- **L2 Codex replay** (`l2_review.md`, `-Attach stage.diff,criteria.md`, never `-AddDir`: HEAD holds the fixes): `git diff 4607092 f515234 -- systems models autoload ui tests data locale > stage.diff`; criteria = lines 37-56 of the IDEA-024 file. Key = Codex's 4 distinct P2s (idea file line 84-89): K1 sim counts the same (day, event) twice, K3 unknown event id kept on load, K4 clock-jump test not through GameClock, K5 tap flow untested + `_on_buy` off-tree `get_tree()` crash.
- **L3 advisor replay** (`l3_advisor.md`, `-Attach idea.md,part1.diff`): `git show 2f7d95a:ideas/approved/IDEA-024-kahvehane-soylentileri.md > idea.md`, `git diff 4607092 2f7d95a -- <same dirs> > part1.diff`. Key = the advisor's D1-D4 (idea file "Danışman" lines): D1 share knob breaks criterion 4 (tune `TEA_PRICE`/`AHEAD`), D2 six bot rows with one trading rule read against "tepki", D3 made-up event picked by catalog weight, D4 tea price tiny next to profit.

| Level | Model | Time | Score |
|---|---|---|---|
| L1 search (medium) | `gemini-4-neon-medium` | 181 s | 35/35 calls, 9/9 unchecked, 0 wrong; found `economy.gd:42` the Lead's grep missed; sensible safe/bug note for each |
| L2 Codex replay (hard) | `gemini-4-neon-high` | 439 s | Codex 4/4 (K5's crash part missed); 8 items: 1 FP (calendar events "in market_events": false, `new_day` keeps them out), 1 right but over-rated (sim `fark` vs row 0 not "tepki", P3 not P1), rest plausible; true extra: no auction-hold refusal test |
| L3 advisor replay (hardest) | `gemini-4-neon-xhigh` | 425 s | 3/4 (D1, D2, D4; missed D3 weighted pick) = the real advisor's own 3/4; same calendar FP again; extra plausible: repeat rumors fill 2 of 5 marks, past-tense headlines, whisper flash |
| L4 plan-only advisor (2026-11-21; IDEA-026 stage 1 plan + code at `a1dee17`, `-AddDir`; key = bugs found after coding, written before the run) | `gemini-4-neon-xhigh` | 478 s | 2/4: K1 full (sold pert car via `Returns.roll` + `Keepsakes._lookable`, which tests and the analyst missed, BLOCKER, code refs); K2 (criterion 10 baseline mixes the purchase effect) and K3 (`Listing.pert` redundant) missed. Extras still unhandled at HEAD (0 `pert` hits): `Warranty.check`, `GalleryCustomers` skips `PERT_WAIT` (in `sales.gd:993`, not `wait_factor`), `SkillCredit` memory, `Tactics.bluff` on a pert listing; Pazarlık EV beats Sat (plausible). Likely FP: clock-jump finish drift (a jump=step test passed) |
| L4 same brief, Claude `advisor` agent | `claude-opus-5-5` (medium) | 301 s, 104k tokens, 37 tool calls | 3/4: K1 full (Returns + Keepsakes), K3 full (chip from `vehicle.pert`, one source of truth), K2 missed; shared with Neon: Pazarlık EV, sim `net_worth` skips parts, notices serial/pert badge, year-boundary finish (Opus: LOW, precise); Opus only: `Gallery.worth` drops on Sök; Neon only: the 4 HEAD-open pert gaps (Warranty, GalleryCustomers, SkillCredit, Tactics) |

Read: Neon repeats the one calendar misreading at L2 and L3, so check every claim about `plan_on`/calendar. 7 calls on 2026-11-20, no quota stop.

Report Neon as the same row plus a one-line verdict per lane (drafts, Turkish text, reviews), and write the row into this table. Neon stays out of the project orchestration until the user decides (see the `antigravity-cli` rules: agy only when the user names it).
