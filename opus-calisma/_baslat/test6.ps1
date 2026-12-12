$Host.UI.RawUI.WindowTitle = "Opus Test 6 Blender"
$OutputEncoding = [Console]::OutputEncoding = [Text.Encoding]::UTF8
$b = "C:/Users/kullanici/Documents/Kanal-Video/deneme/opus-calisma"
"basla: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Out-File "$b/_baslat/test6-saat.txt" -Encoding utf8
$p = Get-Content "$b/_baslat/test6.txt" -Raw -Encoding utf8
Set-Location "$b/test6-blender"
claude --model claude-opus-5-5 --effort high $p
