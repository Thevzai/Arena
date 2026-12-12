# GPT-6.3 Astra test promptları (Codex desktop, high, her biri ayrı oturum)

## Test 1: Kanalın bütün videoları (Persistent mode açık)
Benim YouTube kanalım @Thevzai. Kanaldaki bütün uzun videoları kendin indir (yt-dlp kullanabilirsin) ve hepsini baştan sona gerçekten izle ve dinle: görüntü, ses, kurgu, tempo, ekrandaki her şey. Acele etme, bu işe istediğin kadar zaman ayır.

Sonra bana dürüst ve acımasız bir kanal analizi ver:
- Her videoda izleyicinin büyük ihtimalle nerede kaçtığını saniyesiyle ve nedeniyle söyle.
- Hangi açılışlar işe yarıyor, hangileri yaramıyor, neden?
- Videolar arasında tekrar eden hatalarım neler (ses, görsel, anlatım, tempo, başlık-içerik uyumu)?
- Kanalın güçlü yanı ne, bunu nasıl daha çok kullanırım?
- Bütün bunlardan yola çıkarak bir sonraki videom için konu, başlık, ilk 30 saniyenin tam metni ve sahne sahne akış öner.
Gördüğün şeyleri somut örnekle, video adı ve saniyesiyle göster. Emin olmadığın yerde emin olmadığını söyle.

## Test 4: 1 saatlik video sınavı
Ekteki video yaklaşık 1 saat. Baştan sona izle ve dinle. Bu videonun içine, normalde orada olmaması gereken şeyler gizlendi: görüntüde, seste ya da ikisinde birden. Bazıları çok kısa, bazıları çok sessiz, bazıları zamana yayılmış.

Bulduğun her gizli şeyi şöyle yaz: saniye aralığı, ne olduğu (gördüğün ya da duyduğun şeyin tam içeriği), nasıl fark ettiğin. Emin olmadıklarını ayrı listele. Kaç tane gizlendiğini sana söylemiyorum.

## Test 6: Blender (ortak: Opus 5.5'e de aynı prompt)
Blender'da tek bir ağacın dalına asılmış, ona tutunan bir maymun sahnesi yap. Orman yok; sahnede yalnız bu ağaç ve maymun var. Maymunun ağırlığı dala binsin: kollar gerilsin, dal hafifçe eğilsin, tutuş inandırıcı olsun.

Modelleme, malzeme, ışık, kamera ve arka plan tamamen senin hayal gücüne kalmış. Her şeyi Blender içinde prosedürel ya da modelleyerek kendin üret; dışarıdan hazır model, doku ya da HDRI indirme. Bitince sahneyi 1920x1080 render al, .blend dosyasını ve render'ı kaydet. Önce nasıl kuracağını birkaç satırla anlat, sonra yap; ara render'lara bakıp düzeltmeye devam et.

## Test 5: Müzik koreografisi
Ekteki müziği baştan sona dinle. Bu parçanın görsel bir karşılığını Three.js ile yap: müzik çalarken sahne onunla birlikte yaşasın. Ama bunu ses analizi kodu (FFT, analyser) ile yapma; parçayı sen dinle, anla ve koreografiyi kendin yaz. Bölümler, girişler, yükselişler, düşüşler, sessizlikler: her birinin saniyesini sen belirle ve sahneyi ona göre kur.

Görsel dil, hikaye ve fikir tamamen senin hayal gücüne kalmış. Tek index.html, Three.js CDN'den import map ile, müzik dosyasını aynı klasörden çalsın. Önce parçayı nasıl duyduğunu saniyeleriyle bir bölüm listesi olarak yaz, sonra kodu ver.
