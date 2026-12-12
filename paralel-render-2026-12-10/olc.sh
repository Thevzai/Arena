#!/bin/bash
# Paralel render ölçümü (yalnız deneme). Kuyruğa eklenmez. Gerçek render.kilit'i alır (başka render varsa bekler).
# Ayarlar render_sirali.sh ile aynı: --cli-version 0.9.104 --quality looks --workers auto.
# Kullanım: bash olc.sh [sahneler: varsayılan "9 10"]
D=$(cd "$(dirname "$0")" && pwd)
S=/c/Users/kullanici/Documents/Kanal-Video/arac/sahne-iskeleti
L=/c/Users/kullanici/.claude/skills/hyperframes/scripts/plugin-cli.mjs
K=$S/render.kilit
SAHNELER=${*:-9 10}
SONUC="$D/olcum.tsv"

kilidi_birak() { [ "$(cat "$K/pid" 2>/dev/null)" = "$$" ] && rm -rf "$K"; }
trap kilidi_birak EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# render_kuyruk.sh ile aynı kilit biçimi: kilit/pid + kilit/winpid
until mkdir "$K" 2>/dev/null; do
  p=$(cat "$K/pid" 2>/dev/null)
  if [ -n "$p" ] && ! kill -0 "$p" 2>/dev/null; then echo "ölü kilit (pid $p) temizleniyor"; rm -rf "$K"; continue; fi
  echo "render.kilit dolu (pid ${p:-?}), bekleniyor"; sleep 10
done
echo $$ > "$K/pid"; cat /proc/$$/winpid > "$K/winpid" 2>/dev/null
echo "kilit alındı $(date '+%H:%M:%S')"

ms() { date +%s%3N; }
: > "$SONUC"
echo -e "tur\tsahne\tsaniye\tcikis" >> "$SONUC"

render() {  # $1=sahne $2=çıktı adı $3=TEMP klasörü (boşsa ortak)
  local s=$1 cikti=$2 tmp=$3 t0 k
  mkdir -p "$D/hf-s$s/out"
  t0=$(ms)
  if [ -n "$tmp" ]; then
    mkdir -p "$tmp"
    ( cd "$D/hf-s$s" && TEMP="$(cygpath -w "$tmp")" TMP="$(cygpath -w "$tmp")" HYPERFRAMES_RENDER_LOCK=off \
        node "$L" --cli-version 0.9.104 render --quality looks --workers auto -o "out/$cikti" > "out/$cikti.log" 2>&1 )
  else
    ( cd "$D/hf-s$s" && node "$L" --cli-version 0.9.104 render --quality looks --workers auto -o "out/$cikti" > "out/$cikti.log" 2>&1 )
  fi
  k=$?
  echo "$k $(( $(ms) - t0 ))"
}

echo "== SIRALI =="
st=$(ms)
for s in $SAHNELER; do
  r=$(render "$s" "sirali-s$s.mp4" "")
  echo "sirali: s$s çıkış=${r% *} $(( ${r#* } ))ms"
  echo -e "sirali\ts$s\t$(( ${r#* } ))\t${r% *}" >> "$SONUC"
done
sirali_toplam=$(( $(ms) - st ))
echo -e "sirali\ttoplam\t$sirali_toplam\t-" >> "$SONUC"
echo "sıralı toplam: ${sirali_toplam} ms"

echo "== PARALEL =="
st=$(ms)
pids=()
for s in $SAHNELER; do
  ( r=$(render "$s" "paralel-s$s.mp4" "$D/tmp-s$s"); echo "$s ${r% *} ${r#* }" > "$D/paralel-s$s.sonuc" ) &
  pids+=($!)
done
wait "${pids[@]}"
paralel_toplam=$(( $(ms) - st ))
for s in $SAHNELER; do
  read -r _ k m < "$D/paralel-s$s.sonuc"
  echo "paralel: s$s çıkış=$k ${m}ms"
  echo -e "paralel\ts$s\t$m\t$k" >> "$SONUC"
done
echo -e "paralel\ttoplam\t$paralel_toplam\t-" >> "$SONUC"
echo "paralel toplam: ${paralel_toplam} ms"
