extends Node2D

const ALAN := 8
const ENERJI_SINIRI := 10
const NEKTAR_SINIRI := 3
const KOVAN := Vector2i.ZERO
const YONLER := {
	"yukari": Vector2i.UP,
	"asagi": Vector2i.DOWN,
	"sol": Vector2i.LEFT,
	"sag": Vector2i.RIGHT,
}

const IZGARA := Vector2(118, 151)
const ADIM := 62
const KARE := 58
const ZEMIN := Color("#101f1b")
const PANEL := Color("#192f28")
const CERCEVE := Color("#30483c")
const ACIK := Color("#f6f1d9")
const SOLUK := Color("#acbfaa")
const ALTIN := Color("#f4c56d")
const BAL_KOYU := Color("#30200e")
const YAPRAK := Color("#96c58f")
const MERCAN := Color("#ffae8f")
const CAYIR := [Color("#294536"), Color("#2c4938"), Color("#304d3b")]
const UZAK_CAYIR := [Color("#233b30"), Color("#253e32"), Color("#284134")]
const TAC_YAPRAKLAR := [
	Color("#edacbe"), Color("#c0a9ef"), Color("#ffbf85"),
	Color("#a7d5eb"), Color("#f4d281"), Color("#ea9f9c"),
]

var konum := KOVAN
var enerji := ENERJI_SINIRI
var tasinan := 0
var bal := 0
var bitti := false
var cicekler: Array[Dictionary] = []

var ari_merkezi := Vector2.ZERO
var ari_yonu := 1.0
var zaman := 0.0
var son_olay := ""
var cikan_bal := 0
var etki_kalan := 0.0
var kutu_stilleri: Dictionary = {}
var yazi := FontVariation.new()

@onready var bal_etiketi: Label = $BalEtiketi
@onready var yeni_dugmesi: Button = $YeniOyun


func _ready() -> void:
	yazi.base_font = ThemeDB.fallback_font
	yazi.variation_embolden = 0.65
	bal_etiketi.add_theme_font_override("font", yazi)
	yeni_dugmesi.add_theme_font_override("font", yazi)
	yeni_dugmesi.add_theme_font_size_override("font_size", 17)
	yeni_dugmesi.add_theme_color_override("font_color", ACIK)
	yeni_dugmesi.add_theme_color_override("font_hover_color", BAL_KOYU)
	yeni_dugmesi.add_theme_color_override("font_pressed_color", BAL_KOYU)
	yeni_dugmesi.add_theme_stylebox_override("normal", _stil(PANEL, 12, CERCEVE))
	yeni_dugmesi.add_theme_stylebox_override("hover", _stil(ALTIN, 12))
	yeni_dugmesi.add_theme_stylebox_override("pressed", _stil(Color("#e8a84c"), 12))
	yeni_dugmesi.pressed.connect(_rastgele_oyun)
	_rastgele_oyun()


func yeni_oyun(tohum: int) -> void:
	konum = KOVAN
	enerji = ENERJI_SINIRI
	tasinan = 0
	bal = 0
	bitti = false
	cicekler.clear()

	var rastgele := RandomNumberGenerator.new()
	rastgele.seed = tohum

	# İlk çiçek iki adım ötede. Her çiçek bir gidiş dönüşte ulaşılabilir.
	var ilk_x := rastgele.randi_range(0, 2)
	var ilk := Vector2i(ilk_x, 2 - ilk_x)
	cicekler.append({"konum": ilk, "nektar": rastgele.randi_range(2, 3)})
	var adaylar: Array[Vector2i] = []
	for y in range(ALAN):
		for x in range(ALAN):
			var hucre := Vector2i(x, y)
			if (x + y) * 2 <= ENERJI_SINIRI and hucre != KOVAN and hucre != ilk:
				adaylar.append(hucre)
	for i in range(5):
		var secim := rastgele.randi_range(0, adaylar.size() - 1)
		cicekler.append({
			"konum": adaylar[secim],
			"nektar": rastgele.randi_range(2, 3),
		})
		adaylar.remove_at(secim)

	ari_merkezi = _ari_hedefi()
	ari_yonu = 1.0
	son_olay = ""
	cikan_bal = 0
	etki_kalan = 0.0
	_guncelle()


func hareket(yon: String) -> bool:
	if bitti or not YONLER.has(yon):
		return false
	var fark: Vector2i = YONLER[yon]
	var hedef := konum + fark
	if hedef.x < 0 or hedef.x >= ALAN or hedef.y < 0 or hedef.y >= ALAN:
		return false

	konum = hedef
	enerji -= 1
	if fark.x != 0:
		ari_yonu = float(fark.x)
	son_olay = ""
	etki_kalan = 0.0

	if tasinan < NEKTAR_SINIRI:
		for i in range(cicekler.size()):
			var cicek := cicekler[i]
			if cicek["konum"] == konum and cicek["nektar"] > 0:
				tasinan += 1
				cicek["nektar"] -= 1
				if cicek["nektar"] == 0:
					cicekler.remove_at(i)
				son_olay = "nektar"
				etki_kalan = 0.65
				break

	if konum == KOVAN:
		cikan_bal = tasinan
		bal += tasinan
		tasinan = 0
		enerji = ENERJI_SINIRI
		if cikan_bal > 0:
			son_olay = "bal"
			etki_kalan = 0.65

	if enerji == 0:
		bitti = true
	_guncelle()
	return true


func durum() -> Dictionary:
	var gorunen_cicekler: Array = []
	for cicek in cicekler:
		var hucre: Vector2i = cicek["konum"]
		gorunen_cicekler.append({"konum": [hucre.x, hucre.y], "nektar": cicek["nektar"]})
	return {
		"konum": [konum.x, konum.y],
		"enerji": enerji,
		"tasinan": tasinan,
		"bal": bal,
		"bitti": bitti,
		"cicekler": gorunen_cicekler,
	}


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_up"):
		hareket("yukari")
	elif event.is_action_pressed("ui_down"):
		hareket("asagi")
	elif event.is_action_pressed("ui_left"):
		hareket("sol")
	elif event.is_action_pressed("ui_right"):
		hareket("sag")
	elif event is InputEventKey and event.pressed and not event.echo:
		if event.physical_keycode == KEY_R:
			_rastgele_oyun()


func _rastgele_oyun() -> void:
	yeni_oyun(randi())


func _guncelle() -> void:
	if is_instance_valid(bal_etiketi):
		bal_etiketi.text = str(bal)
	queue_redraw()


func _process(delta: float) -> void:
	zaman = fmod(zaman + delta, TAU * 200.0)
	ari_merkezi = ari_merkezi.move_toward(_ari_hedefi(), delta * 530.0)
	etki_kalan = maxf(0.0, etki_kalan - delta)
	queue_redraw()


func _hucre_basi(hucre: Vector2i) -> Vector2:
	return IZGARA + Vector2(hucre) * ADIM


func _ari_hedefi() -> Vector2:
	return _hucre_basi(konum) + Vector2(36, 23)


func _draw() -> void:
	_arka_plan()
	_ust_serit()
	_cayir()
	_bilgi_paneli()


func _arka_plan() -> void:
	draw_rect(Rect2(0, 0, 1280, 720), ZEMIN)
	for satir in range(24):
		for sutun in range(41):
			var nokta := Vector2(15 + sutun * 32 + (satir % 2) * 16, 12 + satir * 31)
			draw_circle(nokta, 1.0, Color("#20362c"))
	draw_line(Vector2(52, 95), Vector2(1228, 95), CERCEVE, 1.0)


func _ust_serit() -> void:
	_altigen(Vector2(77, 54), 26.0, Color("#263d30"))
	_altigen(Vector2(77, 54), 26.0, CERCEVE, 1.0)
	_ari(Vector2(77, 55), 0.70, 1.0, 0.0)
	_metin("Arı Kovanı", Vector2(116, 59), 35, ACIK, true)
	_metin("Nektar topla, kovana dön.", Vector2(118, 81), 15, SOLUK)


func _cayir() -> void:
	_kutu(Rect2(52, 118, 628, 558), Color("#0a1713"), 21)
	_kutu(Rect2(52, 113, 628, 558), PANEL, 21, CERCEVE)
	for i in range(ALAN):
		_ortala("ABCDEFGH".substr(i, 1), Vector2(147 + i * ADIM, 139), 13, SOLUK, true)
		_ortala(str(i + 1), Vector2(88, 185 + i * ADIM), 13, SOLUK, true)

	for y in range(ALAN):
		for x in range(ALAN):
			var hucre := Vector2i(x, y)
			var kutu := Rect2(_hucre_basi(hucre), Vector2(KARE, KARE))
			var desen := (x * 11 + y * 7 + x * y) % 3
			var renk: Color = CAYIR[desen] if (x + y) * 2 <= ENERJI_SINIRI else UZAK_CAYIR[desen]
			var kenar := Color.TRANSPARENT
			if hucre == KOVAN:
				renk = Color("#645027")
				kenar = Color("#ac8b4f")
			if hucre == konum:
				renk = Color("#705b30") if hucre == KOVAN else Color("#405e43")
				kenar = ALTIN if hucre == KOVAN else YAPRAK
				if bitti:
					kenar = MERCAN
			_kutu(kutu, renk, 9, kenar)
			if hucre != KOVAN:
				_cimen(kutu.position, x, y)

	_kovan(_hucre_basi(KOVAN) + Vector2(23, 36))
	for cicek in cicekler:
		var hucre: Vector2i = cicek["konum"]
		var nektar: int = cicek["nektar"]
		_cicek(hucre, nektar)

	var salinim := 0.0 if bitti else sin(zaman * 6.0) * 1.8
	var kanat := 0.0 if bitti else sin(zaman * 41.0) * 2.6
	_oval(ari_merkezi + Vector2(-1, 14), Vector2(17, 5), Color("#13251fb0"))
	_ari(ari_merkezi + Vector2(0, salinim), 0.93, ari_yonu, kanat)
	if etki_kalan > 0.0:
		_parilti()


func _cimen(baslangic: Vector2, x: int, y: int) -> void:
	var a := baslangic + Vector2(9 + (x * 5 + y * 3) % 11, 46 - (x * 3 + y) % 6)
	var b := baslangic + Vector2(47 - (x + y * 3) % 7, 13 + (x * 4 + y) % 7)
	var renk := Color("#8cac832e")
	draw_polyline(PackedVector2Array([a + Vector2(-3, -5), a, a + Vector2(3, -7)]), renk, 1.3, true)
	draw_circle(b, 1.3, renk, true, -1.0, true)
	draw_circle(b + Vector2(-4, 4), 1.0, renk)


func _kovan(merkez: Vector2) -> void:
	_oval(merkez + Vector2(0, 12), Vector2(16, 4), Color("#3929128c"))
	_kutu(Rect2(merkez + Vector2(-13, 2), Vector2(26, 10)), Color("#c17f39"), 4)
	_kutu(Rect2(merkez + Vector2(-17, -5), Vector2(34, 10)), Color("#df9d49"), 5)
	_kutu(Rect2(merkez + Vector2(-14, -12), Vector2(28, 10)), Color("#edb35e"), 5)
	_kutu(Rect2(merkez + Vector2(-9, -17), Vector2(18, 8)), ALTIN, 4)
	_kutu(Rect2(merkez + Vector2(-5, 0), Vector2(10, 8)), Color("#53331b"), 4)
	draw_circle(merkez + Vector2(-7, -8), 1.9, Color("#ffe0a0"), true, -1.0, true)


func _cicek(hucre: Vector2i, nektar: int) -> void:
	var baslangic := _hucre_basi(hucre)
	var merkez := baslangic + Vector2(26, 24)
	var tac: Color = TAC_YAPRAKLAR[(hucre.x * 5 + hucre.y * 7) % TAC_YAPRAKLAR.size()]
	_oval(merkez + Vector2(1, 17), Vector2(13, 4), Color("#182d24a0"))
	draw_line(merkez + Vector2(1, -1), merkez + Vector2(-2, 17), YAPRAK, 2.4, true)
	draw_colored_polygon(PackedVector2Array([
		merkez + Vector2(-1, 15), merkez + Vector2(5, 8),
		merkez + Vector2(12, 7), merkez + Vector2(7, 14),
	]), Color("#78a97b"))
	draw_colored_polygon(PackedVector2Array([
		merkez + Vector2(-2, 14), merkez + Vector2(-11, 12),
		merkez + Vector2(-13, 6), merkez + Vector2(-6, 8),
	]), Color("#91bd87"))
	for i in range(6):
		var aci := i * TAU / 6.0 - PI / 2.0
		var yaprak := merkez + Vector2.from_angle(aci) * 8.4
		draw_circle(yaprak + Vector2(0, 1.5), 5.9, tac.darkened(0.23), true, -1.0, true)
		draw_circle(yaprak, 5.5, tac, true, -1.0, true)
	draw_circle(merkez, 5.4, Color("#e39a4d"), true, -1.0, true)
	draw_circle(merkez - Vector2(1.2, 1.2), 3.5, Color("#ffdf8c"), true, -1.0, true)
	for i in range(3):
		var nokta := baslangic + Vector2(21 + i * 8, 49)
		draw_circle(nokta, 2.15, ACIK if i < nektar else Color("#688073"), true, -1.0, true)


func _ari(merkez: Vector2, olcek: float, yon: float, kanat: float) -> void:
	draw_set_transform(merkez, 0.0, Vector2(olcek * yon, olcek))
	var koyu := Color("#302219")
	draw_line(Vector2(7, -6), Vector2(7, -15), koyu, 2.0, true)
	draw_line(Vector2(12, -6), Vector2(17, -13), koyu, 2.0, true)
	draw_circle(Vector2(7, -15), 2.1, koyu, true, -1.0, true)
	draw_circle(Vector2(17, -13), 2.1, koyu, true, -1.0, true)
	_oval(Vector2(-9, -10 - kanat), Vector2(9, 6), Color("#9ec6bd"), -0.51)
	_oval(Vector2(-9, -11 - kanat), Vector2(8, 4.8), Color("#f1f7df"), -0.51)
	_oval(Vector2(-2, -15 + kanat), Vector2(6.8, 4.6), Color("#f5fbeb"), 0.52)
	draw_colored_polygon(PackedVector2Array([
		Vector2(-22, 4), Vector2(-13, 0), Vector2(-14, 8),
	]), koyu)
	_oval(Vector2(-4, 3), Vector2(15.6, 10.1), koyu)
	_oval(Vector2(-4, 2.5), Vector2(13.9, 8.6), Color("#e8a44d"))
	_oval(Vector2(-5, 0), Vector2(12.2, 6.1), ALTIN)
	_oval(Vector2(-12, 2), Vector2(2.7, 7.3), koyu, -0.28)
	_oval(Vector2(-4, 2), Vector2(3.1, 8.4), koyu, -0.24)
	draw_circle(Vector2(10, 0), 10.5, koyu, true, -1.0, true)
	draw_circle(Vector2(10, -0.5), 8.8, Color("#ffd883"), true, -1.0, true)
	draw_circle(Vector2(14, -2), 2.65, koyu, true, -1.0, true)
	draw_circle(Vector2(14.7, -3), 0.9, Color("#fff7de"), true, -1.0, true)
	draw_circle(Vector2(10, 2.7), 1.8, Color("#efac68"), true, -1.0, true)
	draw_set_transform(Vector2.ZERO)


func _parilti() -> void:
	var ilerleme := 1.0 - etki_kalan / 0.65
	var merkez := _ari_hedefi()
	var parlak := Color(ALTIN, etki_kalan / 0.65)
	for i in range(6):
		var disari := Vector2.from_angle(i * TAU / 6.0 + PI / 8.0)
		var nokta := merkez + disari * (15.0 + ilerleme * 16.0)
		draw_line(nokta - disari * 2.5, nokta + disari * 2.5, parlak, 2.0, true)


func _bilgi_paneli() -> void:
	_bal_karti()
	_gosterge(Rect2(706, 282, 253, 122), "Enerji", enerji, ENERJI_SINIRI, YAPRAK)
	_gosterge(Rect2(975, 282, 253, 122), "Taşınan nektar", tasinan, NEKTAR_SINIRI, ALTIN)
	_durum_karti()
	_tus_karti()


func _bal_karti() -> void:
	_kutu(Rect2(706, 118, 522, 151), Color("#0a1713"), 21)
	_kutu(Rect2(706, 113, 522, 151), ALTIN, 21)
	_metin("Kovandaki bal", Vector2(733, 151), 17, BAL_KOYU, true)
	_metin("bal damlası", Vector2(735, 244), 15, Color("#66491f"))
	var altigen_kenar := Color("#c59146")
	for merkez in [Vector2(1167, 154), Vector2(1091, 154), Vector2(1091, 219)]:
		_altigen(merkez, 24.6, altigen_kenar, 1.3)
	var orta := Vector2(1129, 187)
	_altigen(orta, 41.5, Color("#ffda91"))
	_altigen(orta, 41.5, Color("#67471e"), 1.6)
	_damla(orta, 1.46, Color("#ac6d29"))
	draw_line(Vector2(958, 141), Vector2(958, 236), Color("#d9a656"), 1.0)


func _gosterge(
	alan: Rect2, baslik: String, deger: int, sinir: int, vurgu: Color
) -> void:
	_kutu(alan, PANEL, 17, CERCEVE)
	var sol := alan.position
	var renk := MERCAN if sinir == ENERJI_SINIRI and deger <= 3 else vurgu
	_metin(baslik, sol + Vector2(19, 32), 15, SOLUK, true)
	var deger_yazisi := str(deger)
	_metin(deger_yazisi, sol + Vector2(19, 78), 35, ACIK, true)
	var x := 19.0 + _yazi_genisligi(deger_yazisi, 35, true) + 8.0
	_metin("/ %d" % sinir, sol + Vector2(x, 76), 17, SOLUK)
	if sinir == ENERJI_SINIRI:
		var kivilcim := sol + Vector2(218, 42)
		draw_colored_polygon(PackedVector2Array([
			kivilcim + Vector2(2, -14), kivilcim + Vector2(-9, 2),
			kivilcim + Vector2(-1, 2), kivilcim + Vector2(-3, 13),
			kivilcim + Vector2(9, -3), kivilcim + Vector2(1, -3),
		]), renk)
	else:
		_damla(sol + Vector2(217, 42), 0.72, ALTIN)
	var genislik := (alan.size.x - 38.0 - (sinir - 1) * 4.0) / sinir
	for i in range(sinir):
		_kutu(Rect2(sol + Vector2(19 + i * (genislik + 4), 95), Vector2(genislik, 8)),
			renk if i < deger else Color("#30483c"), 4)


func _durum_karti() -> void:
	var baslik := "Kovan hazır"
	var aciklama := "Çiçekteki noktalar kalan nektarı gösterir."
	var vurgu := YAPRAK
	if bitti:
		baslik = "Enerjin tükendi"
		aciklama = "Yeni bir uçuş için R tuşuna bas."
		vurgu = MERCAN
	elif son_olay == "bal":
		baslik = "Kovana %d bal geldi" % cikan_bal
		aciklama = "Enerjin doldu. Çayır seni bekliyor."
		if cicekler.is_empty():
			baslik = "Bütün nektar kovanda"
			aciklama = "Çayırı bitirdin. Yeni bir uçuş için R’ye bas."
		vurgu = ALTIN
	elif konum.x + konum.y > enerji:
		baslik = "Kovan menzil dışında"
		aciklama = "Kalan enerjin kovana dönmeye yetmiyor."
		vurgu = MERCAN
	elif tasinan == NEKTAR_SINIRI:
		baslik = "Nektar çantan doldu"
		aciklama = "Bal yapmak için sol üstteki kovana dön."
		vurgu = ALTIN
	elif son_olay == "nektar":
		baslik = "Bir nektar topladın"
		aciklama = "Yeniden uğrayıp kalan nektarı alabilirsin."
		vurgu = ALTIN
	elif konum != KOVAN:
		var mesafe := konum.x + konum.y
		baslik = "Kovan %d adım ötede" % mesafe
		aciklama = "Kovana ulaştığında enerjin yenilenir."
		if mesafe >= enerji - 1:
			baslik = "Kovana dönme zamanı"
			aciklama = "En kısa dönüş yolu %d adım." % mesafe
			vurgu = MERCAN

	_kutu(Rect2(706, 421, 522, 111), PANEL, 17, CERCEVE)
	_altigen(Vector2(746, 476), 19.0, Color(vurgu, 0.17))
	_altigen(Vector2(746, 476), 19.0, Color(vurgu, 0.45), 1.15)
	draw_circle(Vector2(746, 476), 4.0, vurgu, true, -1.0, true)
	_metin(baslik, Vector2(777, 471), 23, ACIK, true)
	_metin(aciklama, Vector2(777, 498), 16, SOLUK)


func _tus_karti() -> void:
	_kutu(Rect2(706, 549, 522, 122), PANEL, 17, CERCEVE)
	var alan := Vector2(726, 574)
	_ok_tusu(alan + Vector2(36, 0), -PI / 2.0)
	_ok_tusu(alan + Vector2(0, 36), PI)
	_ok_tusu(alan + Vector2(36, 36), PI / 2.0)
	_ok_tusu(alan + Vector2(72, 36), 0.0)
	_metin("Ok tuşlarıyla uç", Vector2(850, 603), 21, ACIK, true)
	_metin("Her adım bir enerji harcar.", Vector2(850, 628), 16, SOLUK)


func _ok_tusu(baslangic: Vector2, aci: float) -> void:
	_kutu(Rect2(baslangic + Vector2(0, 2), Vector2(31, 30)), ZEMIN, 6)
	_kutu(Rect2(baslangic, Vector2(31, 30)), Color("#2a4438"), 6, Color("#3d594a"))
	var merkez := baslangic + Vector2(15.5, 15)
	var uc := merkez + Vector2(5, 0).rotated(aci)
	draw_line(merkez + Vector2(-6, 0).rotated(aci), uc, ACIK, 1.55, true)
	draw_polyline(PackedVector2Array([
		merkez + Vector2(0, -4).rotated(aci), uc,
		merkez + Vector2(0, 4).rotated(aci),
	]), ACIK, 1.55, true)


func _damla(merkez: Vector2, olcek: float, renk: Color) -> void:
	var noktalar := PackedVector2Array()
	for i in range(28):
		var aci := i * TAU / 28.0
		var nokta := Vector2(cos(aci) * 10.0, sin(aci) * 10.0)
		if nokta.y < 0.0:
			nokta.x *= 1.0 + nokta.y / 16.0
			nokta.y *= 1.63
		noktalar.append(merkez + nokta * olcek)
	draw_colored_polygon(noktalar, renk)
	draw_arc(merkez, 5.9 * olcek, 0.62, 2.1, 9, Color("#fff1b8"), 1.4, true)


func _altigen(merkez: Vector2, yaricap: float, renk: Color, cizgi: float = 0.0) -> void:
	var noktalar := PackedVector2Array()
	for i in range(6):
		noktalar.append(merkez + Vector2.from_angle(i * TAU / 6.0) * yaricap)
	if cizgi > 0.0:
		noktalar.append(noktalar[0])
		draw_polyline(noktalar, renk, cizgi, true)
	else:
		draw_colored_polygon(noktalar, renk)


func _oval(merkez: Vector2, yaricap: Vector2, renk: Color, aci: float = 0.0) -> void:
	var noktalar := PackedVector2Array()
	for i in range(24):
		var nokta := Vector2.from_angle(i * TAU / 24.0) * yaricap
		noktalar.append(merkez + nokta.rotated(aci))
	draw_colored_polygon(noktalar, renk)


func _stil(renk: Color, koseler: int, kenar: Color = Color.TRANSPARENT) -> StyleBoxFlat:
	var anahtar := "%s/%d/%s" % [renk, koseler, kenar]
	if kutu_stilleri.has(anahtar):
		return kutu_stilleri[anahtar]
	var stil := StyleBoxFlat.new()
	stil.bg_color = renk
	stil.set_corner_radius_all(koseler)
	if kenar.a > 0.0:
		stil.set_border_width_all(1)
		stil.border_color = kenar
	kutu_stilleri[anahtar] = stil
	return stil


func _kutu(alan: Rect2, renk: Color, koseler: int, kenar: Color = Color.TRANSPARENT) -> void:
	draw_style_box(_stil(renk, koseler, kenar), alan)


func _metin(icerik: String, taban: Vector2, boyut: int, renk: Color, kalin: bool = false) -> void:
	var font: Font = yazi if kalin else ThemeDB.fallback_font
	draw_string(font, taban, icerik, HORIZONTAL_ALIGNMENT_LEFT, -1, boyut, renk)


func _yazi_genisligi(icerik: String, boyut: int, kalin: bool) -> float:
	var font: Font = yazi if kalin else ThemeDB.fallback_font
	return font.get_string_size(icerik, HORIZONTAL_ALIGNMENT_LEFT, -1, boyut).x


func _ortala(icerik: String, taban: Vector2, boyut: int, renk: Color, kalin: bool) -> void:
	var genislik := _yazi_genisligi(icerik, boyut, kalin)
	_metin(icerik, taban - Vector2(genislik * 0.5, 0), boyut, renk, kalin)
