@echo off
set KLASOR=C:\Users\kullanici\Documents\Agy\arena\kosular\tur6\11-gemi\codex62-r1\is
start "gemi-codex sunucu" /min C:\Users\kullanici\AppData\Local\Programs\Python\Python312\python.exe -m http.server 8765 --bind 127.0.0.1 --directory "%KLASOR%"
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:8765/
