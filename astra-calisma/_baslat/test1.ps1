$Host.UI.RawUI.WindowTitle = "Astra Test 1"
$OutputEncoding = [Console]::OutputEncoding = [Text.Encoding]::UTF8
$b = "C:/Users/kullanici/Documents/Kanal-Video/deneme/astra-calisma"
"basla: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Out-File "$b/_baslat/test1-saat.txt" -Encoding utf8
$p = Get-Content "$b/_baslat/test1.txt" -Raw -Encoding utf8
codex -m gpt-6.3-astra -s workspace-write -c sandbox_workspace_write.network_access=true -C "$b/test1-kanal" $p
"bitti: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Out-File "$b/_baslat/test1-saat.txt" -Append -Encoding utf8
