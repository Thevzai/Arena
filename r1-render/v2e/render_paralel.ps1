# Paralel render (02-neon-short kalıbından): N işçi, her biri kendi kare aralığını 10'arlı parçalarla çeker (her parça taze Edge).
# Neden parça: Edge/CDP ~150 kareden sonra takılıyor (2026-11-22 ve 2026-11-26'da görüldü; kök neden bulunmadı).
# Kullanım: powershell -File render_paralel.ps1 -Sayfa s1-acilis.html -Toplam 600 -Klasor kareler-s1 > out\render-s1.log
param([int]$Isci = 5, [string]$Sayfa = "s1-acilis.html", [int]$Parca = 10, [int]$Toplam = 600, [string]$Klasor = "kareler-s1")
$ErrorActionPreference = "Stop"
$dir = $PSScriptRoot
$kareler = Join-Path $dir ("out\" + $Klasor)
New-Item -ItemType Directory -Force $kareler | Out-Null
$blok = [int][Math]::Ceiling($Toplam / $Isci)
$jobs = @()
for ($w = 0; $w -lt $Isci; $w++) {
  $a = [int]($w * $blok); $b = [int][Math]::Min($Toplam, $a + $blok)
  $jobs += Start-Job -ArgumentList $dir, $Sayfa, $a, $b, $Parca, $Klasor -ScriptBlock {
    param($dir, $sayfa, $a, $b, $parca, $klasor)
    Set-Location $dir; $env:SAYFA = $sayfa
    for ($s = $a; $s -lt $b; $s += $parca) {
      $s = [int]$s; $e = [int][Math]::Min($b, $s + $parca)
      $eksik = $false; for ($f = $s; $f -lt $e; $f++) { if (-not (Test-Path ("out\{0}\f_{1:D5}.png" -f $klasor, $f))) { $eksik = $true; break } }
      if (-not $eksik) { continue }
      $ok = $false
      for ($deneme = 0; $deneme -lt 3 -and -not $ok; $deneme++) {
        node capture.mjs range $s $e ("out/" + $klasor) 2>&1 | Out-Null
        $ok = $true; for ($f = $s; $f -lt $e; $f++) { if (-not (Test-Path ("out\{0}\f_{1:D5}.png" -f $klasor, $f))) { $ok = $false; break } }
      }
      if (-not $ok) { "HATA parca $s-$e"; return }
    }
    "isci $a-$b bitti"
  }
}
$t0 = Get-Date
Wait-Job $jobs | Out-Null
Receive-Job $jobs
$n = (Get-ChildItem $kareler -Filter "f_*.png").Count
"kare: $n / $Toplam, sure: $([int]((Get-Date) - $t0).TotalSeconds) sn"
