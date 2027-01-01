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
