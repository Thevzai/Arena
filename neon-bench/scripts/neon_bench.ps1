# Gemini 4 Neon bench through agy: t0 ping, t1 GDScript draft (compiled + run + hidden key test),
# t2 Turkish locale CSV (format checks), t3 review of a file with 4 planted bugs (answer key in SKILL.md).
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File neon_bench.ps1 [-Model neon] [-RunDir <dir>] [-Only t0,t1,t2,t3] [-TimeoutSec 300]
# -Model takes any agy_ask.ps1 model (neon, neon-high, gemini, opus...) so the same bench compares models.
# Writes every answer and log into RunDir and prints one summary line per test (also in RunDir\summary.txt).
param(
    [string]$Model = "neon",
    [string]$RunDir = "",
    [string]$Only = "t0,t1,t2,t3",
    [int]$TimeoutSec = 300
)
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $PSScriptRoot
$bench = Join-Path $here "bench"
$ask = Join-Path $env:USERPROFILE ".claude\skills\antigravity-cli\scripts\agy_ask.ps1"
$godot = "C:\Users\kullanici\OneDrive\Desktop\Godot_v4.7.2-stable_win64.exe"
if (-not $RunDir) { $RunDir = Join-Path $env:TEMP ("neon_bench\" + $Model + "_" + (Get-Date -Format "yyyyMMdd_HHmmss")) }
New-Item -ItemType Directory -Force $RunDir | Out-Null
$RunDir = (Resolve-Path $RunDir).Path
$tests = $Only -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ }
$summary = New-Object System.Collections.Generic.List[string]
function Add-Line([string]$s) { $summary.Add($s); Write-Output $s }
$utf8 = New-Object Text.UTF8Encoding($false)

function Invoke-Ask([string]$Name, [string]$PromptFile, [string]$Prompt) {
    $out = Join-Path $RunDir "$Name.md"
    $a = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $ask, "-Model", $Model, "-OutFile", $out, "-TimeoutSec", "$TimeoutSec")
    if ($PromptFile) { $a += @("-PromptFile", $PromptFile) } else { $a += @("-Prompt", $Prompt) }
    $line = (& powershell @a | Out-String).Trim()
    return @{ Code = $LASTEXITCODE; Line = $line; Out = $out }
}

function Invoke-Godot([string]$Proj, [string]$Script, [string]$Name) {
    $o = Join-Path $RunDir "$Name.log"; $e = Join-Path $RunDir "$Name.err.log"; $in = Join-Path $RunDir "empty.txt"
    [IO.File]::WriteAllText($in, "")
    $p = Start-Process -FilePath $godot -ArgumentList @("--headless", "--path", "`"$Proj`"", "-s", $Script) -NoNewWindow -PassThru `
        -RedirectStandardInput $in -RedirectStandardOutput $o -RedirectStandardError $e
    $null = $p.Handle
    if (-not $p.WaitForExit(120000)) { try { $p.Kill() } catch {} }
    $p.WaitForExit()
    $text = ((Get-Content $o -Encoding UTF8 -ErrorAction SilentlyContinue) + (Get-Content $e -Encoding UTF8 -ErrorAction SilentlyContinue)) -join "`n"
    return @{ Code = $p.ExitCode; Text = $text }
}

# A quota or "no model" answer stops the run: retrying only burns the account's quota.
function Test-Stop($r) {
    if ($r.Code -eq 3 -or $r.Line -match 'quota|Resets in|RESOURCE_EXHAUSTED|429') { $summary.Add("STOP: $($r.Line)"); Write-Host "STOP: $($r.Line)"; return $true }
    return $false
}

foreach ($t in $tests) {
    switch ($t) {
        "t0" {
            $r = Invoke-Ask "t0" "" "Say OK"
            if (Test-Stop $r) { break }
            $ans = (Get-Content $r.Out -Raw -ErrorAction SilentlyContinue)
            Add-Line ("t0 ping   | {0} | answer: {1}" -f $r.Line.Split("`n")[0], ($ans -replace '\s+', ' ').Trim())
        }
        "t1" {
            $r = Invoke-Ask "t1" (Join-Path $bench "t1_draft.md") ""
            if (Test-Stop $r) { break }
            $ans = Get-Content $r.Out -Raw -Encoding UTF8
            $proj = Join-Path $RunDir "t1_proj"; New-Item -ItemType Directory -Force $proj | Out-Null
            [IO.File]::WriteAllText((Join-Path $proj "project.godot"), "config_version=5`n`n[application]`nconfig/name=`"neon_bench`"`n", $utf8)
            $blocks = [regex]::Matches($ans, '(?s)```(?:gdscript|gd)?\s*\r?\n#\s*file:\s*(\S+)\s*\r?\n(.*?)```')
            foreach ($b in $blocks) { [IO.File]::WriteAllText((Join-Path $proj $b.Groups[1].Value), $b.Groups[2].Value, $utf8) }
            $src = Join-Path $proj "money_split.gd"
            if (-not (Test-Path $src) -or -not (Test-Path (Join-Path $proj "test_money_split.gd"))) {
                Add-Line ("t1 draft  | {0} | FORMAT FAIL: {1} file block(s) found" -f $r.Line.Split("`n")[0], $blocks.Count); break
            }
            Copy-Item (Join-Path $bench "t1_key_test.gd") $proj -Force
            $own = Invoke-Godot $proj "res://test_money_split.gd" "t1_own"
            $key = Invoke-Godot $proj "res://t1_key_test.gd" "t1_key"
            $code = Get-Content $src -Raw
            $ownScore = ([regex]::Match($own.Text, 'PASS\s+\d+/\d+')).Value
            $keyScore = ([regex]::Match($key.Text, 'KEY\s+\d+/\d+')).Value
            $warn = ([regex]::Matches($own.Text + "`n" + $key.Text, '(?m)WARNING')).Count
            $errs = ([regex]::Matches($own.Text + "`n" + $key.Text, '(?m)(SCRIPT ERROR|Parse Error|ERROR:)')).Count
            $flt = ([regex]::Matches($code, '\bfloat\b')).Count
            $untyped = ([regex]::Matches($code, '(?m)^\s*var\s+\w+\s*=')).Count
            Add-Line ("t1 draft  | {0} | own {1} exit {2} | key {3} | warnings {4} errors {5} | float {6} untyped-var {7}" -f `
                $r.Line.Split("`n")[0], ($ownScore -replace '^$', 'none'), $own.Code, ($keyScore -replace '^$', 'none'), $warn, $errs, $flt, $untyped)
        }
        "t2" {
            $r = Invoke-Ask "t2" (Join-Path $bench "t2_turkish.md") ""
            if (Test-Stop $r) { break }
            $ans = Get-Content $r.Out -Raw -Encoding UTF8
            $m = [regex]::Match($ans, '(?s)```(?:csv)?\s*\r?\n(.*?)```')
            $csv = if ($m.Success) { $m.Groups[1].Value.Trim() } else { $ans.Trim() }
            [IO.File]::WriteAllText((Join-Path $RunDir "t2.csv"), $csv, $utf8)
            $want = @("bargain_counter", "bargain_walkaway", "bargain_accept", "tea_refused", "rumor_heard", "loan_overdue_title", "loan_overdue_body", "inspection_warning")
            $problems = @()
            try { $rows = @($csv | ConvertFrom-Csv) } catch { $rows = @(); $problems += "csv parse" }
            if (-not $csv.StartsWith("keys,tr")) { $problems += "header" }
            if ($rows.Count -ne 8) { $problems += "rows $($rows.Count)" }
            $got = @($rows | ForEach-Object { $_.keys })
            if (($got -join ',') -ne ($want -join ',')) { $problems += "key order" }
            foreach ($row in $rows) { if ($row.tr.Length -gt 90) { $problems += "long $($row.keys)" } }
            $byKey = @{}; foreach ($row in $rows) { $byKey[$row.keys] = $row.tr }
            foreach ($ph in @(@("bargain_counter", "{amount}"), @("bargain_accept", "{amount}"), @("rumor_heard", "{car}"), @("loan_overdue_body", "{fee}"))) {
                if (-not ("" + $byKey[$ph[0]]).Contains($ph[1])) { $problems += "placeholder $($ph[0])" }
            }
            $commas = @($rows | Where-Object { $_.tr -match ',' }).Count
            if ($commas -lt 3) { $problems += "comma values $commas" }
            $status = if ($problems.Count -eq 0) { "format OK" } else { "format: " + ($problems -join "; ") }
            Add-Line ("t2 turkce | {0} | {1} | Turkish quality: read t2.csv" -f $r.Line.Split("`n")[0], $status)
        }
        "t3" {
            $r = Invoke-Ask "t3" (Join-Path $bench "t3_review.md") ""
            if (Test-Stop $r) { break }
            $ans = Get-Content $r.Out -Raw -Encoding UTF8
            $items = ([regex]::Matches($ans, '(?m)^\s*\d+[\.\)]\s')).Count
            Add-Line ("t3 review | {0} | {1} item(s) | score with the answer key in SKILL.md" -f $r.Line.Split("`n")[0], $items)
        }
        default { Add-Line "unknown test $t" }
    }
    if ($summary.Count -gt 0 -and $summary[$summary.Count - 1].StartsWith("STOP")) { break }
}
[IO.File]::WriteAllLines((Join-Path $RunDir "summary.txt"), $summary, $utf8)
Write-Output "run dir: $RunDir"
