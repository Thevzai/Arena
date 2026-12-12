#!/bin/bash
# R1 olcum: her sahne icin eski hat (render_paralel 5 isci + ffmpeg) ve yeni hat (hyperframes render). Sirayla, cakismadan.
HF="node /c/Users/kullanici/.claude/skills/hyperframes/scripts/plugin-cli.mjs"
R=/c/Users/kullanici/Documents/Kanal-Video/deneme/r1-render
L=$R/olcum.log; : > $L
for p in v2e:210 domino:480; do
  ad=${p%%:*}; n=${p##*:}; cd $R/$ad; mkdir -p out
  rm -rf out/kareler
  t0=$(date +%s%3N)
  powershell -NoProfile -ExecutionPolicy Bypass -File render_paralel.ps1 -Isci 5 -Sayfa eski.html -Toplam $n -Klasor kareler >> $L 2>&1
  t1=$(date +%s%3N)
  ffmpeg -y -loglevel error -framerate 30 -i out/kareler/f_%05d.png -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart out/eski.mp4 >> $L 2>&1
  t2=$(date +%s%3N)
  echo "SONUC $ad eski kare=$(( (t1-t0) ))ms kodlama=$(( (t2-t1) ))ms toplam=$(( (t2-t0) ))ms" >> $L
  t0=$(date +%s%3N)
  $HF render --quality looks --workers auto --gpu --browser-gpu -o out/yeni-gpu.mp4 >> $L 2>&1
  t1=$(date +%s%3N)
  echo "SONUC $ad yeni-gpu toplam=$(( (t1-t0) ))ms" >> $L
  t0=$(date +%s%3N)
  $HF render --quality looks --workers auto -o out/yeni-cpu.mp4 >> $L 2>&1
  t1=$(date +%s%3N)
  echo "SONUC $ad yeni-cpu toplam=$(( (t1-t0) ))ms" >> $L
done
echo "BITTI" >> $L
