#!/bin/bash
# Ek ölçüm: iki render aynı anda, hiçbir ek ayar yok (HyperFrames'in kendi kilidi açık, ortak TEMP). 08'deki durumun benzeri.
D=$(cd "$(dirname "$0")" && pwd)
S=/c/Users/kullanici/Documents/Kanal-Video/arac/sahne-iskeleti
L=/c/Users/kullanici/.claude/skills/hyperframes/scripts/plugin-cli.mjs
K=$S/render.kilit
kilidi_birak() { [ "$(cat "$K/pid" 2>/dev/null)" = "$$" ] && rm -rf "$K"; }
trap kilidi_birak EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
until mkdir "$K" 2>/dev/null; do
  p=$(cat "$K/pid" 2>/dev/null)
  if [ -n "$p" ] && ! kill -0 "$p" 2>/dev/null; then rm -rf "$K"; continue; fi
  echo "kilit dolu, bekleniyor"; sleep 10
done
echo $$ > "$K/pid"; cat /proc/$$/winpid > "$K/winpid" 2>/dev/null
ms() { date +%s%3N; }
st=$(ms)
for s in 9 10; do
  ( cd "$D/hf-s$s"; t0=$(ms); node "$L" --cli-version 0.9.104 render --quality looks --workers auto -o "out/naif-s$s.mp4" > "out/naif-s$s.log" 2>&1; k=$?; echo "s$s çıkış=$k $(( $(ms) - t0 ))ms" ) &
done
wait
echo "naif paralel toplam: $(( $(ms) - st ))ms"
echo "BİTTİ"
