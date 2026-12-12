$Host.UI.RawUI.WindowTitle = "Astra Test 7 Ses"
$OutputEncoding = [Console]::OutputEncoding = [Text.Encoding]::UTF8
$b = "C:/Users/kullanici/Documents/Kanal-Video/deneme/astra-calisma"
"basla: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Out-File "$b/_baslat/test7-saat.txt" -Encoding utf8
$p = Get-Content "$b/_baslat/test7.txt" -Raw -Encoding utf8
codex -m gpt-6.3-astra -s workspace-write -C "$b/test7-ses" $p
