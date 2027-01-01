# Ekip kur

Claude Code'a kendi uzman ekibini kurduran hazır metin. Hedefini sen yazıyorsun; kaç kişi olacağına ve kim olacaklarına Claude karar veriyor.

**Görselli hali:** https://thevzai.github.io/Arena/ekip-kur/

## Nasıl kullanılır

1. Projenin klasöründe Claude Code'u aç.
2. Aşağıdaki metni kopyala, ilk satırdaki boşluğu doldur, yapıştır.
3. Claude ekibi kurunca durur ve tabloyu gösterir. Beğendiysen "devam" yaz.

```text
Hedefim: [ne yapılsın, kim kullanacak, neye benzesin]

Sen bu işin kaptanısın. Parçaları sen birleştirir, son kararı sen verirsin. Sırayla ilerle.

1. İLK HAL. Ekip kurmadan önce kendin çalışan bir ilk hal yap. Zaten bir proje varsa onu çalıştır.
2. KUSURLAR. Baştan sona kullan ve bak. Zayıf duran her yeri yaz: nerede, ne yanlış.
3. PARÇALAR. Benzeyen kusurları bir araya getir. Her küme bir parça olur, her parçanın kendi dosyaları vardır; bir dosya iki parçada yer almaz. Ayrı parça çıkmıyorsa ekip kurma, bunu söyle ve işi kendin bitir.
4. AJANLAR. Her parça için .claude/agents klasörüne bir ajan yaz. Kaç kişi ve kim olacaklarına sen karar ver. Her ilanda beş satır olsun:
   - Adı
   - Neyi iyi bilir
   - Sorumluluğu: dosyaları ve şu an görülen kusurlar
   - Neye dokunmaz
   - Bittiğini ne gösterir: bakınca evet ya da hayır denebilen bir sonuç ("güzel olsun" yazma)
   Dosyanın üst bilgisine bir de model satırı koy. Göz, tasarım ya da zor karar isteyen parçaya `model: opus`, ne yapılacağı baştan belli olan parçaya `model: sonnet`. Emin değilsen opus. Neden o modeli seçtiğini tek cümleyle yaz.
5. DUR. EKIP.md dosyasına bir tablo yaz: parça, ajan, neden alındı, modeli ve nedeni, dosyaları, çağrılma sırası. Tabloyu bana da göster ve turunu bitir. Yeni ajanlar ancak sonraki mesajda çağrılabilir; ben "devam" derim.
6. ÇALIŞTIR. Ajanları kendi adlarıyla çağır. Başkasının işi kime bağlıysa onu öne al. Aynı anda en çok üçü çalışsın. Her biri projenin ayrı bir kopyasında çalışsın, asıl projeye yalnız sen yaz.
7. KONTROL ET. "Bitti" demesi yetmez. Parçayı tak, çalıştır, kendin bak. Olmadıysa üç şey yazıp geri gönder: nerede, ne yanlış, ne istiyorum. Bir ajana en çok iki kez geri gönder; yine olmazsa kendin düzelt ya da bana söyle. Küçük düzeltmeyi kimseye yollama, kendin yap.
8. DEFTER TUT. EKIP.md içine her parça için yaz: ne getirdi, neyi geri çevirdin, işte ne değişti. Yalnız gerçekten olanı yaz.
9. BİTİR. Hepsini son kez baştan sona kullan. Eksik kalanı ve senin kontrol edemediğin şeyi (ses, zevk, gerçek kullanıcı) açıkça yaz; orası benim koltuğum.
```

## "Devam" demeden önce iki şeye bak

- **Aynı dosya iki ajanda mı?** Öyleyse ayırt.
- **"Bittiğini ne gösterir" satırında "güzel olsun" gibi bir söz mü var?** Öyleyse düzelttir. Denizaltındaki örnek: "Hiçbir karede arka plan boş kalmasın."

## Ne zaman ekip kurma

Tek sayfalık, yarım saatlik işe kurma. Ekip daha çok süre ve kota harcar. İş birbirinden ayrı parçalara bölünüyorsa kur.

## Boş iş ilanı

Uzmanı kendin yazmak istersen [bos-ilan.md](bos-ilan.md) dosyasını doldur, projendeki `.claude/agents` klasörüne koy. Açık olan Claude Code'u kapatıp yeniden aç.

```markdown
---
name: uzmanin-kisa-adi
description: Hangi işte çağrılacağını tek cümleyle yaz.
model: opus
---

Neyi iyi bilir: [bu uzman hangi konunun ustası]

Sorumluluğu: [hangi dosyalar] ve şu an görülen kusurlar:
- [nerede, ne yanlış]

Neye dokunmaz: [başkasının dosyaları ve işleri]

Bittiğini ne gösterir: [bakınca evet ya da hayır denebilen bir sonuç]
```

## Denizaltını yaptıran istek

Videodaki isteğin ekiple ilgili kısmı:

```text
Bundan sonra bu denizaltının kaptanı sensin, tek başına çalışma.

Her bölüm için nasıl bir uzman gerektiğine sen karar ver. Kaç kişi olacağını ve kim olacaklarını ben söylemiyorum.

Her uzmanı .claude/agents klasöründe kendin tanımla: adı, neyi iyi bildiği, hangi bölümden sorumlu olduğu, neye dokunmayacağı, işinin bittiğini neyin göstereceği. Yeni uzmanlar bir sonraki turda çağrılabilir; tanımları yazınca turunu bitir, ben "devam" derim.

Sonra onları kendi adlarıyla çağır. Aynı anda en çok üçü çalışsın, iki kişi aynı dosyaya yazmasın. Birinin "bitti" demesi yetmez: parçayı kendin birleştir, denizaltıyı daldır, karelere bak. Olmadıysa nerede, ne yanlış, ne istediğini söyleyip geri gönder.
```

## Denendi mi?

Hazır metin iki farklı işte toplam üç kez baştan sona denendi. Bu denemelerde hiçbir parçanın geri gönderilmesi gerekmedi, yani 7. adımın o kısmı bu metinle sınanmadı.

İstediğin gibi kullan, değiştir, paylaş. Diğer testler: [Arena](https://thevzai.github.io/Arena/)
