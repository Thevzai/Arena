extends Control

const IZGARA_BOYUT: int = 8
const KENAR: float = 24.0
const HUCRE: float = 72.0
const TAHTA_BOYUT: float = KENAR * 2.0 + HUCRE * IZGARA_BOYUT

const CICEK_RENKLERI: Array = [
	Color(0.94, 0.40, 0.55),
	Color(0.62, 0.47, 0.93),
	Color(0.36, 0.65, 0.96),
	Color(0.97, 0.55, 0.25),
	Color(0.90, 0.36, 0.62),
	Color(0.96, 0.65, 0.32),
]

var _konum_x: int = 0
var _konum_y: int = 0
var _enerji: int = 10
var _tasinan: int = 0
var _bal: int = 0
var _bitti: bool = false
var _cicekler: Array = []

var _zaman: float = 0.0
var _ari_yon: Vector2 = Vector2(1.0, 0.0)
var _ari_ofset: Vector2 = Vector2.ZERO
var _carpisma_ofset: Vector2 = Vector2.ZERO
var _carpisma_kenar: String = ""
var _carpisma_sure: float = 0.0
var _kovan_parlama: float = 0.0

var _iz: Array = []
var _parcaciklar: Array = []
var _yuzer_yazilar: Array = []
var _cimen_dekor: Array = []

var _stil_cerceve: StyleBoxFlat
var _stil_ic_golge: StyleBoxFlat
var _stil_bitti_karti: StyleBoxFlat


func _ready() -> void:
	focus_mode = Control.FOCUS_NONE
	_stilleri_hazirla()
	_cimen_dekorunu_hazirla()


func _stilleri_hazirla() -> void:
	_stil_cerceve = StyleBoxFlat.new()
	_stil_cerceve.bg_color = Color(0.49, 0.33, 0.18)
	_stil_cerceve.border_color = Color(0.35, 0.22, 0.10)
	_stil_cerceve.set_border_width_all(3)
	_stil_cerceve.set_corner_radius_all(18)
	_stil_cerceve.shadow_color = Color(0.24, 0.16, 0.08, 0.22)
	_stil_cerceve.shadow_size = 12
	_stil_cerceve.shadow_offset = Vector2(0.0, 6.0)

	_stil_ic_golge = StyleBoxFlat.new()
	_stil_ic_golge.bg_color = Color(0.0, 0.0, 0.0, 0.0)
	_stil_ic_golge.border_color = Color(0.33, 0.21, 0.10, 0.65)
	_stil_ic_golge.set_border_width_all(2)
	_stil_ic_golge.set_corner_radius_all(6)

	_stil_bitti_karti = StyleBoxFlat.new()
	_stil_bitti_karti.bg_color = Color(0.99, 0.96, 0.89, 0.97)
	_stil_bitti_karti.border_color = Color(0.84, 0.57, 0.14)
	_stil_bitti_karti.set_border_width_all(3)
	_stil_bitti_karti.set_corner_radius_all(16)
	_stil_bitti_karti.shadow_color = Color(0.15, 0.09, 0.03, 0.35)
	_stil_bitti_karti.shadow_size = 16
	_stil_bitti_karti.shadow_offset = Vector2(0.0, 8.0)


func _cimen_dekorunu_hazirla() -> void:
	_cimen_dekor.clear()
	var rng := RandomNumberGenerator.new()
	rng.seed = 202607
	for y in range(IZGARA_BOYUT):
		for x in range(IZGARA_BOYUT):
			var ogeler: Array = []
			var adet: int = rng.randi_range(2, 4)
			for _i in range(adet):
				ogeler.append({
					"dx": rng.randf_range(10.0, HUCRE - 10.0),
					"dy": rng.randf_range(12.0, HUCRE - 10.0),
					"boy": rng.randf_range(4.0, 7.5),
					"tur": rng.randi_range(0, 3),
				})
			_cimen_dekor.append(ogeler)


func oyunu_sifirla(yeni_durum: Dictionary) -> void:
	durumu_guncelle(yeni_durum)
	_ari_yon = Vector2(1.0, 0.0)
	_ari_ofset = Vector2.ZERO
	_carpisma_ofset = Vector2.ZERO
	_carpisma_kenar = ""
	_carpisma_sure = 0.0
	_kovan_parlama = 0.5
	_iz.clear()
	_iz.append(_hucre_merkezi(0, 0))
	_parcaciklar.clear()
	_yuzer_yazilar.clear()
	queue_redraw()


func durumu_guncelle(yeni_durum: Dictionary) -> void:
	var konum: Array = yeni_durum["konum"]
	_konum_x = int(konum[0])
	_konum_y = int(konum[1])
	_enerji = int(yeni_durum["enerji"])
	_tasinan = int(yeni_durum["tasinan"])
	_bal = int(yeni_durum["bal"])
	_bitti = bool(yeni_durum["bitti"])
	_cicekler = yeni_durum["cicekler"]
	queue_redraw()


func hareket_efekti(eski_x: int, eski_y: int, yeni_x: int, yeni_y: int, nektar_alindi: bool, cicek_bitti: bool, bal_teslim: int, kovan_yenilendi: bool) -> void:
	var dx: float = float(yeni_x - eski_x)
	var dy: float = float(yeni_y - eski_y)
	_ari_yon = Vector2(dx, dy)
	_ari_ofset = Vector2(-dx * 20.0, -dy * 20.0)

	var hedef_merkez: Vector2 = _hucre_merkezi(yeni_x, yeni_y)
	_iz.append(hedef_merkez)
	if _iz.size() > 8:
		_iz.remove_at(0)

	if nektar_alindi:
		var parcacik_sayisi: int = 12 if cicek_bitti else 7
		_parcacik_ekle(hedef_merkez, parcacik_sayisi, Color(1.0, 0.80, 0.18), Color(1.0, 0.94, 0.55))
		_yuzer_yazi_ekle(hedef_merkez + Vector2(0.0, -18.0), "+1 Nektar", Color(0.65, 0.36, 0.02))

	if kovan_yenilendi:
		_kovan_parlama = 1.0
		if bal_teslim > 0:
			_parcacik_ekle(hedef_merkez, 16, Color(0.98, 0.72, 0.10), Color(1.0, 0.91, 0.45))
			_yuzer_yazi_ekle(hedef_merkez + Vector2(0.0, -16.0), "+%d Bal!" % bal_teslim, Color(0.58, 0.30, 0.0))
		else:
			_parcacik_ekle(hedef_merkez, 8, Color(0.45, 0.84, 0.48), Color(0.82, 0.98, 0.78))
			_yuzer_yazi_ekle(hedef_merkez + Vector2(0.0, -16.0), "Enerji 10", Color(0.16, 0.50, 0.22))

	queue_redraw()


func carpisma_efekti(yon: String) -> void:
	_carpisma_kenar = yon
	_carpisma_sure = 0.26
	match yon:
		"yukari":
			_carpisma_ofset = Vector2(0.0, -6.0)
			_ari_yon = Vector2(0.0, -1.0)
		"asagi":
			_carpisma_ofset = Vector2(0.0, 6.0)
			_ari_yon = Vector2(0.0, 1.0)
		"sol":
			_carpisma_ofset = Vector2(-6.0, 0.0)
			_ari_yon = Vector2(-1.0, 0.0)
		"sag":
			_carpisma_ofset = Vector2(6.0, 0.0)
			_ari_yon = Vector2(1.0, 0.0)
	queue_redraw()


func _parcacik_ekle(merkez: Vector2, adet: int, renk1: Color, renk2: Color) -> void:
	for i in range(adet):
		var aci: float = (TAU * float(i) / float(adet)) + randf_range(-0.25, 0.25)
		var hiz: float = randf_range(38.0, 96.0)
		var renk: Color = renk1 if (i % 2 == 0) else renk2
		_parcaciklar.append({
			"pos": merkez + Vector2(cos(aci), sin(aci)) * 6.0,
			"vel": Vector2(cos(aci), sin(aci)) * hiz,
			"renk": renk,
			"yaricap": randf_range(2.8, 5.2),
			"sure": 0.0,
			"maks_sure": randf_range(0.38, 0.65),
		})


func _yuzer_yazi_ekle(pos: Vector2, metin: String, renk: Color) -> void:
	_yuzer_yazilar.append({
		"pos": pos,
		"metin": metin,
		"renk": renk,
		"sure": 0.0,
		"maks_sure": 0.95,
	})


func _process(delta: float) -> void:
	_zaman += delta
	var yenile: bool = true

	if _ari_ofset.length_squared() > 0.04:
		_ari_ofset = _ari_ofset.lerp(Vector2.ZERO, minf(1.0, delta * 24.0))
	else:
		_ari_ofset = Vector2.ZERO

	if _carpisma_ofset.length_squared() > 0.04:
		_carpisma_ofset = _carpisma_ofset.lerp(Vector2.ZERO, minf(1.0, delta * 20.0))
	else:
		_carpisma_ofset = Vector2.ZERO

	if _carpisma_sure > 0.0:
		_carpisma_sure = maxf(0.0, _carpisma_sure - delta)

	if _kovan_parlama > 0.0:
		_kovan_parlama = maxf(0.0, _kovan_parlama - delta * 1.4)

	var i: int = _parcaciklar.size() - 1
	while i >= 0:
		var p: Dictionary = _parcaciklar[i]
		p["sure"] = float(p["sure"]) + delta
		if float(p["sure"]) >= float(p["maks_sure"]):
			_parcaciklar.remove_at(i)
		else:
			var pos: Vector2 = p["pos"]
			var vel: Vector2 = p["vel"]
			p["pos"] = pos + vel * delta
			p["vel"] = vel * maxf(0.0, 1.0 - delta * 3.8)
		i -= 1

	var j: int = _yuzer_yazilar.size() - 1
	while j >= 0:
		var yz: Dictionary = _yuzer_yazilar[j]
		yz["sure"] = float(yz["sure"]) + delta
		if float(yz["sure"]) >= float(yz["maks_sure"]):
			_yuzer_yazilar.remove_at(j)
		else:
			var pos: Vector2 = yz["pos"]
			yz["pos"] = pos + Vector2(0.0, -34.0 * delta)
		j -= 1

	if yenile:
		queue_redraw()


func _hucre_merkezi(x: int, y: int) -> Vector2:
	return Vector2(KENAR + (float(x) + 0.5) * HUCRE, KENAR + (float(y) + 0.5) * HUCRE)


func _hucre_dikdortgeni(x: int, y: int) -> Rect2:
	return Rect2(KENAR + float(x) * HUCRE, KENAR + float(y) * HUCRE, HUCRE, HUCRE)


func _elips_noktalari(merkez: Vector2, rx: float, ry: float, aci: float = 0.0, parca: int = 20) -> PackedVector2Array:
	var noktalar := PackedVector2Array()
	var ca: float = cos(aci)
	var sa: float = sin(aci)
	for i in range(parca):
		var t: float = TAU * float(i) / float(parca)
		var lx: float = cos(t) * rx
		var ly: float = sin(t) * ry
		noktalar.append(merkez + Vector2(lx * ca - ly * sa, lx * sa + ly * ca))
	return noktalar


func _ortali_yazi_ciz(font: Font, merkez: Vector2, genislik: float, metin: String, boyut: int, renk: Color) -> void:
	if font == null:
		return
	var ascent: float = font.get_ascent(boyut)
	var descent: float = font.get_descent(boyut)
	var taban_y: float = merkez.y + (ascent - descent) * 0.5
	draw_string(font, Vector2(merkez.x - genislik * 0.5, taban_y), metin, HORIZONTAL_ALIGNMENT_CENTER, genislik, boyut, renk)


func _draw() -> void:
	var font: Font = get_theme_default_font()

	if _stil_cerceve != null:
		draw_style_box(_stil_cerceve, Rect2(0.0, 0.0, TAHTA_BOYUT, TAHTA_BOYUT))
	else:
		draw_rect(Rect2(0.0, 0.0, TAHTA_BOYUT, TAHTA_BOYUT), Color(0.49, 0.33, 0.18), true)

	_koordinat_etiketlerini_ciz(font)
	_tarla_hucrelerini_ciz()
	_ucus_izini_ciz()
	_kovani_ciz(font)
	_cicekleri_ciz(font)
	_ariyi_ciz()
	_efektleri_ciz(font)

	if _stil_ic_golge != null:
		draw_style_box(_stil_ic_golge, Rect2(KENAR - 1.0, KENAR - 1.0, HUCRE * IZGARA_BOYUT + 2.0, HUCRE * IZGARA_BOYUT + 2.0))

	_carpisma_kenarini_ciz()

	if _bitti:
		_oyun_bitti_katmanini_ciz(font)


func _koordinat_etiketlerini_ciz(font: Font) -> void:
	var etiket_rengi := Color(0.95, 0.87, 0.72, 0.85)
	for i in range(IZGARA_BOYUT):
		var x_merkez: float = KENAR + (float(i) + 0.5) * HUCRE
		_ortali_yazi_ciz(font, Vector2(x_merkez, KENAR * 0.5), HUCRE, str(i), 12, etiket_rengi)
		var y_merkez: float = KENAR + (float(i) + 0.5) * HUCRE
		_ortali_yazi_ciz(font, Vector2(KENAR * 0.5, y_merkez), KENAR, str(i), 12, etiket_rengi)


func _tarla_hucrelerini_ciz() -> void:
	var acik_cimen := Color(0.79, 0.88, 0.60)
	var koyu_cimen := Color(0.73, 0.84, 0.53)
	var kovan_zemin := Color(0.95, 0.87, 0.60)

	for y in range(IZGARA_BOYUT):
		for x in range(IZGARA_BOYUT):
			var r: Rect2 = _hucre_dikdortgeni(x, y)
			var renk: Color
			if x == 0 and y == 0:
				renk = kovan_zemin
			elif (x + y) % 2 == 0:
				renk = acik_cimen
			else:
				renk = koyu_cimen
			draw_rect(r, renk, true)
			draw_rect(r, Color(0.45, 0.57, 0.28, 0.22), false, 1.0)

			if not (x == 0 and y == 0):
				var idx: int = y * IZGARA_BOYUT + x
				if idx < _cimen_dekor.size():
					var ogeler: Array = _cimen_dekor[idx]
					for oge in ogeler:
						var px: float = r.position.x + float(oge["dx"])
						var py: float = r.position.y + float(oge["dy"])
						var boy: float = float(oge["boy"])
						var tur: int = int(oge["tur"])
						if tur == 0:
							draw_circle(Vector2(px, py), 1.8, Color(0.96, 0.98, 0.86, 0.55))
						else:
							var ot_renk := Color(0.56, 0.72, 0.36, 0.50)
							draw_line(Vector2(px, py), Vector2(px - 2.0, py - boy), ot_renk, 1.3, true)
							draw_line(Vector2(px + 1.5, py), Vector2(px + 3.0, py - boy * 0.85), ot_renk, 1.3, true)

	if not _bitti:
		var ari_hucre: Rect2 = _hucre_dikdortgeni(_konum_x, _konum_y)
		var nabiz: float = 0.20 + 0.08 * sin(_zaman * 4.5)
		draw_rect(ari_hucre.grow(-2.0), Color(1.0, 0.93, 0.45, nabiz), true)
		draw_rect(ari_hucre.grow(-2.0), Color(0.95, 0.72, 0.14, 0.75), false, 2.0)

		if _enerji > 0:
			var komsular: Array[Vector2i] = [
				Vector2i(_konum_x, _konum_y - 1),
				Vector2i(_konum_x, _konum_y + 1),
				Vector2i(_konum_x - 1, _konum_y),
				Vector2i(_konum_x + 1, _konum_y),
			]
			for k: Vector2i in komsular:
				if k.x >= 0 and k.x < IZGARA_BOYUT and k.y >= 0 and k.y < IZGARA_BOYUT:
					var km: Vector2 = _hucre_merkezi(k.x, k.y)
					draw_circle(km, 3.2, Color(1.0, 0.98, 0.85, 0.35))


func _ucus_izini_ciz() -> void:
	if _iz.size() < 2:
		return
	for i in range(_iz.size() - 1):
		var a: Vector2 = _iz[i]
		var b: Vector2 = _iz[i + 1]
		var oran: float = float(i + 1) / float(_iz.size())
		var renk := Color(1.0, 0.97, 0.82, 0.14 + 0.34 * oran)
		var orta: Vector2 = a.lerp(b, 0.5)
		draw_circle(a.lerp(b, 0.25), 2.3, renk)
		draw_circle(orta, 2.6, renk)
		draw_circle(a.lerp(b, 0.75), 2.3, renk)


func _kovani_ciz(font: Font) -> void:
	var r: Rect2 = _hucre_dikdortgeni(0, 0)
	var m: Vector2 = _hucre_merkezi(0, 0)

	var eve_mesafe: int = _konum_x + _konum_y
	var donus_uyarisi: bool = (not _bitti) and (_tasinan > 0 or (eve_mesafe > 0 and _enerji <= eve_mesafe + 1))
	if donus_uyarisi or _kovan_parlama > 0.0:
		var parlama_gucu: float = maxf(_kovan_parlama * 0.45, 0.18 + 0.12 * sin(_zaman * 5.0))
		draw_circle(m + Vector2(0.0, -3.0), 30.0, Color(1.0, 0.82, 0.20, parlama_gucu))

	draw_rect(r.grow(-2.0), Color(0.85, 0.60, 0.12, 0.65), false, 2.2)

	# Kovan golgesi
	draw_colored_polygon(_elips_noktalari(m + Vector2(0.0, 14.0), 21.0, 7.0), Color(0.45, 0.32, 0.10, 0.24))

	# Katmanli sepet kovan (skep)
	var katmanlar: Array = [
		{"y": 10.0, "rx": 20.0, "ry": 7.0, "renk": Color(0.87, 0.58, 0.11)},
		{"y": 3.0, "rx": 21.5, "ry": 7.2, "renk": Color(0.95, 0.69, 0.16)},
		{"y": -4.0, "rx": 18.5, "ry": 6.8, "renk": Color(0.98, 0.77, 0.24)},
		{"y": -11.0, "rx": 13.5, "ry": 5.8, "renk": Color(0.94, 0.68, 0.17)},
		{"y": -16.5, "rx": 7.5, "ry": 4.2, "renk": Color(0.86, 0.56, 0.10)},
	]
	for kat in katmanlar:
		var km := Vector2(m.x, m.y + float(kat["y"]))
		var rx: float = float(kat["rx"])
		var ry: float = float(kat["ry"])
		var kat_renk: Color = kat["renk"]
		draw_colored_polygon(_elips_noktalari(km, rx + 1.2, ry + 1.0), Color(0.48, 0.27, 0.05))
		draw_colored_polygon(_elips_noktalari(km, rx, ry), kat_renk)

	# Ust parlama
	draw_colored_polygon(_elips_noktalari(m + Vector2(-5.0, -10.0), 5.0, 2.2, -0.35), Color(1.0, 0.94, 0.65, 0.65))

	# Kemerli giris
	var giris_merkez := Vector2(m.x, m.y + 10.0)
	draw_circle(giris_merkez + Vector2(0.0, -2.0), 6.2, Color(0.30, 0.16, 0.04))
	draw_rect(Rect2(giris_merkez.x - 6.2, giris_merkez.y - 2.0, 12.4, 7.5), Color(0.30, 0.16, 0.04), true)
	draw_arc(giris_merkez + Vector2(0.0, -2.0), 6.2, PI, TAU, 12, Color(0.60, 0.35, 0.06), 1.4, true)

	# Kucuk etiket
	_ortali_yazi_ciz(font, Vector2(m.x, r.position.y + HUCRE - 8.5), HUCRE, "KOVAN", 10, Color(0.46, 0.26, 0.04))


func _cicekleri_ciz(font: Font) -> void:
	for c in _cicekler:
		var konum: Array = c["konum"]
		var cx: int = int(konum[0])
		var cy: int = int(konum[1])
		var nektar: int = int(c["nektar"])
		var m: Vector2 = _hucre_merkezi(cx, cy)

		var renk_indeks: int = (cx * 7 + cy * 13) % CICEK_RENKLERI.size()
		var ana_renk: Color = CICEK_RENKLERI[renk_indeks]
		var acik_renk: Color = ana_renk.lightened(0.28)
		var koyu_renk: Color = ana_renk.darkened(0.26)

		var olcek: float = 0.85 + 0.08 * float(clampi(nektar, 1, 3))
		var salinim: float = sin(_zaman * 2.4 + float(cx) * 1.1 + float(cy) * 0.8) * 0.08

		# Golge
		draw_colored_polygon(_elips_noktalari(m + Vector2(2.0, 14.0), 18.0 * olcek, 7.0 * olcek), Color(0.24, 0.34, 0.14, 0.22))

		# Yapraklar
		draw_colored_polygon(_elips_noktalari(m + Vector2(-14.0, 10.0), 10.0, 5.0, -0.45), Color(0.29, 0.60, 0.24))
		draw_colored_polygon(_elips_noktalari(m + Vector2(14.0, 9.0), 10.0, 5.0, 0.42), Color(0.35, 0.68, 0.29))

		# 6 tac yaprak
		var yaprak_sayisi: int = 6
		for i in range(yaprak_sayisi):
			var aci: float = salinim + TAU * float(i) / float(yaprak_sayisi)
			var yon := Vector2(cos(aci), sin(aci))
			var yaprak_pos: Vector2 = m + yon * (13.0 * olcek) + Vector2(0.0, -2.0)
			draw_colored_polygon(_elips_noktalari(yaprak_pos, 9.8 * olcek, 6.6 * olcek, aci), koyu_renk)
			draw_colored_polygon(_elips_noktalari(yaprak_pos, 8.6 * olcek, 5.6 * olcek, aci), ana_renk)
			draw_colored_polygon(_elips_noktalari(yaprak_pos - yon * 1.5, 4.6 * olcek, 2.7 * olcek, aci), acik_renk)

		# Polen merkezi
		var merkez_pos: Vector2 = m + Vector2(0.0, -2.0)
		draw_circle(merkez_pos, 9.4 * olcek, Color(0.75, 0.48, 0.05))
		draw_circle(merkez_pos, 8.0 * olcek, Color(0.99, 0.80, 0.18))
		draw_circle(merkez_pos + Vector2(-2.2, -2.2), 2.5 * olcek, Color(1.0, 0.95, 0.65, 0.85))

		# Nektar sayaci rozeti (sag alt)
		var rozet_pos: Vector2 = m + Vector2(20.0, 19.0)
		draw_circle(rozet_pos + Vector2(0.0, 1.5), 11.2, Color(0.20, 0.14, 0.04, 0.24))
		draw_circle(rozet_pos, 11.2, Color(0.79, 0.50, 0.06))
		draw_circle(rozet_pos, 9.6, Color(1.0, 0.96, 0.80))
		_ortali_yazi_ciz(font, rozet_pos, 22.0, str(nektar), 13, Color(0.45, 0.25, 0.02))


func _ariyi_ciz() -> void:
	var temel_merkez: Vector2 = _hucre_merkezi(_konum_x, _konum_y)
	var suzulme_y: float = 0.0 if _bitti else sin(_zaman * 7.5) * 2.5
	var pos: Vector2 = temel_merkez + _ari_ofset + _carpisma_ofset + Vector2(0.0, suzulme_y - 3.0)

	var yon_x: float = -1.0 if _ari_yon.x < -0.1 else 1.0
	var egim: float = 0.0
	if absf(_ari_yon.y) > 0.5:
		egim = 0.18 * _ari_yon.y * yon_x

	# Zemin golgesi
	var golge_olcek: float = 1.0 - (suzulme_y * 0.03)
	draw_colored_polygon(
		_elips_noktalari(temel_merkez + _ari_ofset + _carpisma_ofset + Vector2(0.0, 17.0), 15.0 * golge_olcek, 5.5 * golge_olcek),
		Color(0.18, 0.15, 0.07, 0.28)
	)

	# Kanatlar
	var kanat_cirpis: float = 0.0 if _bitti else sin(_zaman * 34.0) * 0.38
	var kanat_renk := Color(0.95, 0.99, 1.0, 0.82)
	var kanat_cerceve := Color(0.50, 0.74, 0.86, 0.85)
	var arka_kanat_pos: Vector2 = pos + Vector2(-4.0 * yon_x, -11.5)
	var on_kanat_pos: Vector2 = pos + Vector2(2.0 * yon_x, -12.5)
	var arka_aci: float = (-0.55 - kanat_cirpis) * yon_x
	var on_aci: float = (-0.25 + kanat_cirpis) * yon_x

	draw_colored_polygon(_elips_noktalari(arka_kanat_pos, 11.2, 6.2, arka_aci), kanat_cerceve)
	draw_colored_polygon(_elips_noktalari(arka_kanat_pos, 10.0, 5.2, arka_aci), kanat_renk)
	draw_colored_polygon(_elips_noktalari(on_kanat_pos, 11.8, 6.5, on_aci), kanat_cerceve)
	draw_colored_polygon(_elips_noktalari(on_kanat_pos, 10.6, 5.5, on_aci), kanat_renk)

	# Igne (arka uc)
	var igne_taban: Vector2 = pos + Vector2(-15.5 * yon_x, 1.0)
	var igne_noktalari := PackedVector2Array([
		igne_taban + Vector2(0.0, -3.5),
		igne_taban + Vector2(-7.0 * yon_x, 0.5),
		igne_taban + Vector2(0.0, 3.5),
	])
	draw_colored_polygon(igne_noktalari, Color(0.24, 0.14, 0.06))

	# Govde (dis cizgi + sari govde)
	draw_colored_polygon(_elips_noktalari(pos, 17.6, 12.6, egim), Color(0.26, 0.15, 0.05))
	draw_colored_polygon(_elips_noktalari(pos, 16.0, 11.1, egim), Color(0.99, 0.81, 0.17))

	# Koyu kahverengi cizgiler
	var cizgi_renk := Color(0.24, 0.14, 0.06)
	draw_colored_polygon(_elips_noktalari(pos + Vector2(-8.0 * yon_x, 0.0), 2.8, 9.3, egim), cizgi_renk)
	draw_colored_polygon(_elips_noktalari(pos + Vector2(-1.5 * yon_x, 0.0), 3.1, 10.8, egim), cizgi_renk)
	draw_colored_polygon(_elips_noktalari(pos + Vector2(5.0 * yon_x, 0.0), 2.6, 10.0, egim), cizgi_renk)

	# Govde ust parlama
	draw_colored_polygon(_elips_noktalari(pos + Vector2(-2.0 * yon_x, -5.5), 9.0, 2.8, egim), Color(1.0, 0.96, 0.68, 0.42))

	# Kafa
	var kafa_pos: Vector2 = pos + Vector2(13.0 * yon_x, -1.5)
	draw_circle(kafa_pos, 8.2, Color(0.24, 0.14, 0.06))
	draw_circle(kafa_pos, 6.8, Color(0.32, 0.20, 0.09))

	# Antenler
	var anten_bas: Vector2 = kafa_pos + Vector2(2.5 * yon_x, -5.5)
	var anten1_uc: Vector2 = anten_bas + Vector2(5.5 * yon_x, -7.0)
	var anten2_uc: Vector2 = anten_bas + Vector2(9.5 * yon_x, -4.0)
	draw_line(anten_bas, anten1_uc, Color(0.24, 0.14, 0.06), 1.8, true)
	draw_line(anten_bas, anten2_uc, Color(0.24, 0.14, 0.06), 1.8, true)
	draw_circle(anten1_uc, 2.0, Color(0.24, 0.14, 0.06))
	draw_circle(anten2_uc, 2.0, Color(0.24, 0.14, 0.06))

	# Gozler
	var goz_pos: Vector2 = kafa_pos + Vector2(3.2 * yon_x, -1.2)
	if _bitti:
		draw_line(goz_pos + Vector2(-2.5, -1.5), goz_pos + Vector2(2.5, 1.5), Color(1.0, 0.96, 0.85), 1.7, true)
		draw_line(goz_pos + Vector2(-2.5, 1.5), goz_pos + Vector2(2.5, -1.5), Color(1.0, 0.96, 0.85), 1.7, true)
	else:
		draw_circle(goz_pos, 2.9, Color(1.0, 1.0, 1.0))
		draw_circle(goz_pos + Vector2(0.8 * yon_x, 0.0), 1.7, Color(0.10, 0.06, 0.03))
		draw_circle(goz_pos + Vector2(1.3 * yon_x, -0.7), 0.7, Color(1.0, 1.0, 1.0))

	# Tasinan nektar damlalari (ari altinda gorsel geri bildirim)
	if _tasinan > 0:
		for i in range(_tasinan):
			var ofset_x: float = (float(i) - float(_tasinan - 1) * 0.5) * 9.5
			var damla_pos: Vector2 = pos + Vector2(ofset_x, 14.5)
			draw_circle(damla_pos, 4.3, Color(0.68, 0.38, 0.02))
			draw_circle(damla_pos, 3.3, Color(1.0, 0.78, 0.12))
			draw_circle(damla_pos + Vector2(-1.0, -1.0), 1.1, Color(1.0, 0.96, 0.76))


func _efektleri_ciz(font: Font) -> void:
	for p in _parcaciklar:
		var oran: float = 1.0 - (float(p["sure"]) / float(p["maks_sure"]))
		var pos: Vector2 = p["pos"]
		var renk: Color = p["renk"]
		renk.a = clampf(oran, 0.0, 1.0)
		draw_circle(pos, float(p["yaricap"]) * (0.4 + 0.6 * oran), renk)

	for yz in _yuzer_yazilar:
		var oran: float = 1.0 - (float(yz["sure"]) / float(yz["maks_sure"]))
		var pos: Vector2 = yz["pos"]
		var metin: String = str(yz["metin"])
		var renk: Color = yz["renk"]
		var golge := Color(1.0, 0.98, 0.90, clampf(oran, 0.0, 1.0) * 0.9)
		renk.a = clampf(oran, 0.0, 1.0)
		_ortali_yazi_ciz(font, pos + Vector2(0.0, 1.5), 140.0, metin, 15, golge)
		_ortali_yazi_ciz(font, pos, 140.0, metin, 15, renk)


func _carpisma_kenarini_ciz() -> void:
	if _carpisma_sure <= 0.0:
		return
	var alfa: float = clampf(_carpisma_sure / 0.26, 0.0, 1.0) * 0.85
	var renk := Color(0.92, 0.30, 0.24, alfa)
	var bas: float = KENAR
	var son: float = KENAR + HUCRE * IZGARA_BOYUT
	match _carpisma_kenar:
		"yukari":
			draw_line(Vector2(bas, bas), Vector2(son, bas), renk, 5.0, true)
		"asagi":
			draw_line(Vector2(bas, son), Vector2(son, son), renk, 5.0, true)
		"sol":
			draw_line(Vector2(bas, bas), Vector2(bas, son), renk, 5.0, true)
		"sag":
			draw_line(Vector2(son, bas), Vector2(son, son), renk, 5.0, true)


func _oyun_bitti_katmanini_ciz(font: Font) -> void:
	draw_rect(Rect2(KENAR, KENAR, HUCRE * IZGARA_BOYUT, HUCRE * IZGARA_BOYUT), Color(0.18, 0.12, 0.05, 0.45), true)

	var kart_w: float = 368.0
	var kart_h: float = 176.0
	var kart_r := Rect2((TAHTA_BOYUT - kart_w) * 0.5, (TAHTA_BOYUT - kart_h) * 0.5, kart_w, kart_h)
	if _stil_bitti_karti != null:
		draw_style_box(_stil_bitti_karti, kart_r)
	else:
		draw_rect(kart_r, Color(0.99, 0.96, 0.89), true)

	var mx: float = TAHTA_BOYUT * 0.5
	_ortali_yazi_ciz(font, Vector2(mx, kart_r.position.y + 42.0), kart_w, "OYUN BİTTİ", 28, Color(0.68, 0.22, 0.14))
	_ortali_yazi_ciz(font, Vector2(mx, kart_r.position.y + 78.0), kart_w, "Enerjin tükendi!", 17, Color(0.42, 0.29, 0.16))
	_ortali_yazi_ciz(font, Vector2(mx, kart_r.position.y + 116.0), kart_w, "Toplanan Bal: %d" % _bal, 22, Color(0.62, 0.36, 0.03))
	_ortali_yazi_ciz(font, Vector2(mx, kart_r.position.y + 150.0), kart_w, "Yeni oyun için R tuşuna bas", 14, Color(0.52, 0.39, 0.25))
