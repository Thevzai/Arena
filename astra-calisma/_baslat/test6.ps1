$Host.UI.RawUI.WindowTitle = "Astra Test 6"
$OutputEncoding = [Console]::OutputEncoding = [Text.Encoding]::UTF8
$b = "C:/Users/kullanici/Documents/Kanal-Video/deneme/astra-calisma"
"basla: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Out-File "$b/_baslat/test6-saat.txt" -Encoding utf8
$p = Get-Content "$b/_baslat/test6.txt" -Raw -Encoding utf8
codex -m gpt-6.3-astra -s workspace-write  -C "$b/test6-blender" $p
"bitti: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Out-File "$b/_baslat/test6-saat.txt" -Append -Encoding utf8
