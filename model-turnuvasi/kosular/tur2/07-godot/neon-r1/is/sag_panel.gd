extends Control

const PANEL_W: float = 508.0
const PANEL_H: float = 624.0

var _enerji: int = 10
var _tasinan: int = 0
var _bal: int = 0
var _bitti: bool = false
var _cicek_sayisi: int = 6
var _mesaj: String = "Yön tuşlarıyla uç, çiçeklerden nektar topla."
var _mesaj_turu: String = "normal"

var _stil_panel: StyleBoxFlat
var _stil_bal_karti: StyleBoxFlat
var _stil_kart: StyleBoxFlat
var _stil_rehber: StyleBoxFlat
var _stil_mesaj_normal: StyleBoxFlat
var _stil_mesaj_olumlu: StyleBoxFlat
var _stil_mesaj_uyari: StyleBoxFlat
var _stil_mesaj_bitti: StyleBoxFlat


func _ready() -> void:
	focus_mode = Control.FOCUS_NONE
	_stilleri_hazirla()


func _stilleri_hazirla() -> void:
	_stil_panel = _kutu(Color(0.985, 0.96, 0.90), Color(0.82, 0.72, 0.54), 18, 2, 12)
	_stil_bal_karti = _kutu(Color(1.0, 0.96, 0.80), Color(0.87, 0.62, 0.13), 14, 2, 0)
	_stil_kart = _kutu(Color(1.0, 0.99, 0.96), Color(0.86, 0.78, 0.64), 12, 1, 0)
	_stil_rehber = _kutu(Color(0.95, 0.91, 0.82), Color(0.85, 0.77, 0.63), 12, 1, 0)
	_stil_mesaj_normal = _kutu(Color(0.96, 0.93, 0.85), Color(0.82, 0.74, 0.58), 10, 1, 0)
	_stil_mesaj_olumlu = _kutu(Color(0.89, 0.96, 0.87), Color(0.45, 0.74, 0.44), 10, 1, 0)
	_stil_mesaj_uyari = _kutu(Color(1.0, 0.94, 0.80), Color(0.88, 0.62, 0.16), 10, 1, 0)
	_stil_mesaj_bitti = _kutu(Color(0.99, 0.89, 0.87), Color(0.84, 0.34, 0.28), 10, 1, 0)


func _kutu(bg: Color, border: Color, yaricap: int, kenar_kalinlik: int, golge: int) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(kenar_kalinlik)
	s.set_corner_radius_all(yaricap)
	if golge > 0:
		s.shadow_color = Color(0.24, 0.16, 0.08, 0.16)
		s.shadow_size = golge
		s.shadow_offset = Vector2(0.0, 5.0)
	return s


func durumu_guncelle(yeni_durum: Dictionary, mesaj: String, mesaj_turu: String) -> void:
	_enerji = int(yeni_durum["enerji"])
	_tasinan = int(yeni_durum["tasinan"])
	_bal = int(yeni_durum["bal"])
	_bitti = bool(yeni_durum["bitti"])
	var cicekler: Array = yeni_durum["cicekler"]
	_cicek_sayisi = cicekler.size()
	_mesaj = mesaj
	_mesaj_turu = mesaj_turu
	queue_redraw()


func _altigen_noktalari(merkez: Vector2, yaricap: float, aci_ofset: float = PI / 6.0) -> PackedVector2Array:
	var noktalar := PackedVector2Array()
	for i in range(6):
		var aci: float = aci_ofset + TAU * float(i) / 6.0
		noktalar.append(merkez + Vector2(cos(aci), sin(aci)) * yaricap)
	return noktalar


func _ortali_yazi_ciz(font: Font, merkez: Vector2, genislik: float, metin: String, boyut: int, renk: Color) -> void:
	if font == null:
		return
	var ascent: float = font.get_ascent(boyut)
	var descent: float = font.get_descent(boyut)
	var taban_y: float = merkez.y + (ascent - descent) * 0.5
	draw_string(font, Vector2(merkez.x - genislik * 0.5, taban_y), metin, HORIZONTAL_ALIGNMENT_CENTER, genislik, boyut, renk)


func _sol_yazi_ciz(font: Font, sol_x: float, merkez_y: float, metin: String, boyut: int, renk: Color) -> void:
	if font == null:
		return
	var ascent: float = font.get_ascent(boyut)
	var descent: float = font.get_descent(boyut)
	var taban_y: float = merkez_y + (ascent - descent) * 0.5
	draw_string(font, Vector2(sol_x, taban_y), metin, HORIZONTAL_ALIGNMENT_LEFT, -1.0, boyut, renk)


func _sag_yazi_ciz(font: Font, sag_x: float, merkez_y: float, genislik: float, metin: String, boyut: int, renk: Color) -> void:
	if font == null:
		return
	var ascent: float = font.get_ascent(boyut)
	var descent: float = font.get_descent(boyut)
	var taban_y: float = merkez_y + (ascent - descent) * 0.5
	draw_string(font, Vector2(sag_x - genislik, taban_y), metin, HORIZONTAL_ALIGNMENT_RIGHT, genislik, boyut, renk)


func _draw() -> void:
	var font: Font = get_theme_default_font()

	if _stil_panel != null:
		draw_style_box(_stil_panel, Rect2(0.0, 0.0, PANEL_W, PANEL_H))
	else:
		draw_rect(Rect2(0.0, 0.0, PANEL_W, PANEL_H), Color(0.985, 0.96, 0.90), true)

	_baslik_ciz(font)
	_bal_kartini_ciz(font)
	_enerji_kartini_ciz(font)
	_tasinan_kartini_ciz(font)
	_mesaj_kutusunu_ciz(font)
	_rehber_kutusunu_ciz(font)


func _baslik_ciz(font: Font) -> void:
	# Petek armasi
	var amblem := Vector2(52.0, 52.0)
	draw_colored_polygon(_altigen_noktalari(amblem, 24.0), Color(0.75, 0.48, 0.06))
	draw_colored_polygon(_altigen_noktalari(amblem, 21.0), Color(0.99, 0.77, 0.18))
	draw_colored_polygon(_altigen_noktalari(amblem + Vector2(-7.0, -4.0), 6.5), Color(0.93, 0.65, 0.11))
	draw_colored_polygon(_altigen_noktalari(amblem + Vector2(6.0, -4.0), 6.5), Color(0.93, 0.65, 0.11))
	draw_colored_polygon(_altigen_noktalari(amblem + Vector2(0.0, 7.0), 6.5), Color(0.93, 0.65, 0.11))

	_sol_yazi_ciz(font, 88.0, 40.0, "ARI KOVANI", 28, Color(0.24, 0.14, 0.05))
	_sol_yazi_ciz(font, 88.0, 69.0, "Çiçeklerden nektar topla, kovana bal taşı!", 14, Color(0.49, 0.36, 0.22))
	draw_line(Vector2(24.0, 94.0), Vector2(PANEL_W - 24.0, 94.0), Color(0.86, 0.78, 0.63), 1.5)


func _bal_kartini_ciz(font: Font) -> void:
	var r := Rect2(24.0, 108.0, 460.0, 86.0)
	if _stil_bal_karti != null:
		draw_style_box(_stil_bal_karti, r)

	# Bal kavanozu / petek ikonu
	var m := Vector2(66.0, 151.0)
	draw_circle(m, 25.0, Color(0.98, 0.87, 0.50))
	draw_colored_polygon(_altigen_noktalari(m, 18.0), Color(0.76, 0.45, 0.03))
	draw_colored_polygon(_altigen_noktalari(m, 15.0), Color(0.99, 0.75, 0.14))
	draw_circle(m + Vector2(-4.0, -4.0), 3.5, Color(1.0, 0.96, 0.75, 0.85))

	# Kalan cicek bilgisi (sag tarafta, BalEtiketi ile cakismaz)
	draw_line(Vector2(342.0, 122.0), Vector2(342.0, 180.0), Color(0.88, 0.72, 0.34, 0.75), 1.5)
	_ortali_yazi_ciz(font, Vector2(412.0, 136.0), 128.0, "KALAN ÇİÇEK", 11, Color(0.55, 0.38, 0.12))
	_ortali_yazi_ciz(font, Vector2(412.0, 165.0), 128.0, str(_cicek_sayisi), 24, Color(0.39, 0.24, 0.05))


func _enerji_kartini_ciz(font: Font) -> void:
	var r := Rect2(24.0, 208.0, 460.0, 90.0)
	if _stil_kart != null:
		draw_style_box(_stil_kart, r)

	var renk: Color
	if _enerji >= 6:
		renk = Color(0.26, 0.69, 0.36)
	elif _enerji >= 3:
		renk = Color(0.91, 0.60, 0.12)
	elif _enerji >= 1:
		renk = Color(0.86, 0.29, 0.24)
	else:
		renk = Color(0.56, 0.50, 0.44)

	_sol_yazi_ciz(font, 42.0, 232.0, "ENERJİ", 14, Color(0.45, 0.33, 0.19))
	_sag_yazi_ciz(font, 466.0, 232.0, 120.0, "%d / 10" % _enerji, 18, renk.darkened(0.14))

	# 10 bolmeli enerji cubugu
	var bas_x: float = 42.0
	var top_w: float = 424.0
	var bosluk: float = 5.0
	var parca_w: float = (top_w - bosluk * 9.0) / 10.0
	var bar_y: float = 252.0
	var bar_h: float = 28.0

	for i in range(10):
		var px: float = bas_x + float(i) * (parca_w + bosluk)
		var pr := Rect2(px, bar_y, parca_w, bar_h)
		if i < _enerji:
			draw_rect(pr, renk, true)
			draw_rect(Rect2(px + 2.0, bar_y + 2.0, parca_w - 4.0, 6.0), Color(1.0, 1.0, 1.0, 0.28), true)
			draw_rect(pr, renk.darkened(0.25), false, 1.2)
		else:
			draw_rect(pr, Color(0.92, 0.89, 0.81), true)
			draw_rect(pr, Color(0.82, 0.77, 0.66), false, 1.0)


func _tasinan_kartini_ciz(font: Font) -> void:
	var r := Rect2(24.0, 312.0, 460.0, 82.0)
	if _stil_kart != null:
		draw_style_box(_stil_kart, r)

	_sol_yazi_ciz(font, 42.0, 338.0, "TAŞINAN NEKTAR", 14, Color(0.45, 0.33, 0.19))
	if _tasinan >= 3:
		_sol_yazi_ciz(font, 42.0, 368.0, "3 / 3  •  Kovana dön!", 17, Color(0.75, 0.42, 0.02))
	else:
		_sol_yazi_ciz(font, 42.0, 368.0, "%d / 3" % _tasinan, 19, Color(0.32, 0.20, 0.08))

	# 3 nektar damla yuvasi
	for i in range(3):
		var merkez := Vector2(326.0 + float(i) * 54.0, 353.0)
		var dolu: bool = i < _tasinan
		draw_circle(merkez, 20.0, Color(0.92, 0.87, 0.77) if not dolu else Color(1.0, 0.92, 0.64))
		draw_arc(merkez, 20.0, 0.0, TAU, 24, Color(0.80, 0.72, 0.58) if not dolu else Color(0.85, 0.56, 0.08), 2.0, true)
		if dolu:
			_nektar_damlasi_ciz(merkez, 11.5)


func _nektar_damlasi_ciz(merkez: Vector2, boyut: float) -> void:
	var damla := PackedVector2Array([
		merkez + Vector2(0.0, -boyut),
		merkez + Vector2(boyut * 0.78, boyut * 0.18),
		merkez + Vector2(boyut * 0.62, boyut * 0.76),
		merkez + Vector2(0.0, boyut),
		merkez + Vector2(-boyut * 0.62, boyut * 0.76),
		merkez + Vector2(-boyut * 0.78, boyut * 0.18),
	])
	draw_colored_polygon(damla, Color(0.96, 0.67, 0.08))
	draw_circle(merkez + Vector2(-2.5, 1.5), boyut * 0.22, Color(1.0, 0.95, 0.72, 0.85))


func _mesaj_kutusunu_ciz(font: Font) -> void:
	var r := Rect2(24.0, 408.0, 460.0, 58.0)
	var stil: StyleBoxFlat = _stil_mesaj_normal
	var yazi_renk := Color(0.35, 0.24, 0.12)

	match _mesaj_turu:
		"olumlu":
			stil = _stil_mesaj_olumlu
			yazi_renk = Color(0.14, 0.42, 0.16)
		"uyari":
			stil = _stil_mesaj_uyari
			yazi_renk = Color(0.58, 0.34, 0.02)
		"bitti":
			stil = _stil_mesaj_bitti
			yazi_renk = Color(0.62, 0.16, 0.12)

	if stil != null:
		draw_style_box(stil, r)
	_ortali_yazi_ciz(font, Vector2(254.0, 437.0), 440.0, _mesaj, 15, yazi_renk)


func _rehber_kutusunu_ciz(font: Font) -> void:
	var r := Rect2(24.0, 480.0, 460.0, 68.0)
	if _stil_rehber != null:
		draw_style_box(_stil_rehber, r)

	# Yön tuşları mini çizim
	_mini_tus_ciz(font, Vector2(68.0, 499.0), "↑")
	_mini_tus_ciz(font, Vector2(46.0, 523.0), "←")
	_mini_tus_ciz(font, Vector2(68.0, 523.0), "↓")
	_mini_tus_ciz(font, Vector2(90.0, 523.0), "→")
	_sol_yazi_ciz(font, 110.0, 505.0, "Yön Tuşları", 13, Color(0.33, 0.22, 0.10))
	_sol_yazi_ciz(font, 110.0, 525.0, "Hareket et", 12, Color(0.52, 0.39, 0.24))

	# Kovan açıklaması
	var km := Vector2(214.0, 514.0)
	draw_circle(km, 13.0, Color(0.95, 0.72, 0.18))
	draw_circle(km + Vector2(0.0, 4.0), 4.0, Color(0.32, 0.17, 0.04))
	_sol_yazi_ciz(font, 234.0, 505.0, "Kovan [0,0]", 13, Color(0.33, 0.22, 0.10))
	_sol_yazi_ciz(font, 234.0, 525.0, "Bal & Enerji", 12, Color(0.52, 0.39, 0.24))

	# Çiçek açıklaması
	var cm := Vector2(354.0, 514.0)
	for i in range(5):
		var a: float = TAU * float(i) / 5.0
		draw_circle(cm + Vector2(cos(a), sin(a)) * 7.0, 5.2, Color(0.94, 0.42, 0.56))
	draw_circle(cm, 4.8, Color(0.99, 0.80, 0.18))
	_sol_yazi_ciz(font, 374.0, 505.0, "Çiçek", 13, Color(0.33, 0.22, 0.10))
	_sol_yazi_ciz(font, 374.0, 525.0, "+1 Nektar", 12, Color(0.52, 0.39, 0.24))


func _mini_tus_ciz(font: Font, merkez: Vector2, sembol: String) -> void:
	var tr := Rect2(merkez.x - 9.5, merkez.y - 9.5, 19.0, 19.0)
	draw_rect(tr, Color(1.0, 0.99, 0.95), true)
	draw_rect(tr, Color(0.68, 0.56, 0.38), false, 1.3)
	_ortali_yazi_ciz(font, merkez, 19.0, sembol, 12, Color(0.32, 0.21, 0.09))
