extends Control

const TarlaScript = preload("res://tarla.gd")
const SagPanelScript = preload("res://sag_panel.gd")

const IZGARA_BOYUT: int = 8
const CICEK_SAYISI: int = 6
const MAKS_ENERJI: int = 10
const MAKS_TASINAN: int = 3

var _konum_x: int = 0
var _konum_y: int = 0
var _enerji: int = MAKS_ENERJI
var _tasinan: int = 0
var _bal: int = 0
var _bitti: bool = false
var _cicekler: Array = []

var _son_tohum: int = 42
var _tohum_sayaci: int = 42
var _mesaj: String = "Yön tuşlarıyla uç, çiçeklerden nektar topla."
var _mesaj_turu: String = "normal"

var _tarla: TarlaScript = null
var _sag_panel: SagPanelScript = null
var _bal_etiketi: Label = null
var _yeni_oyun_dugme: Button = null
var _ayni_tarla_dugme: Button = null


func _ready() -> void:
	focus_mode = Control.FOCUS_NONE
	_dugumleri_bagla()
	_dugmeleri_susle()
	yeni_oyun(_son_tohum)


func _dugumleri_bagla() -> void:
	_tarla = get_node_or_null("Tarla") as TarlaScript
	_sag_panel = get_node_or_null("SagPanel") as SagPanelScript
	_bal_etiketi = get_node_or_null("SagPanel/BalEtiketi") as Label
	if _bal_etiketi == null:
		_bal_etiketi = find_child("BalEtiketi", true, false) as Label

	_yeni_oyun_dugme = get_node_or_null("SagPanel/YeniOyunDugme") as Button
	_ayni_tarla_dugme = get_node_or_null("SagPanel/AyniTarlaDugme") as Button

	if _yeni_oyun_dugme != null:
		_yeni_oyun_dugme.focus_mode = Control.FOCUS_NONE
		if not _yeni_oyun_dugme.pressed.is_connected(_yeni_oyun_tiklandi):
			_yeni_oyun_dugme.pressed.connect(_yeni_oyun_tiklandi)

	if _ayni_tarla_dugme != null:
		_ayni_tarla_dugme.focus_mode = Control.FOCUS_NONE
		if not _ayni_tarla_dugme.pressed.is_connected(_ayni_tarla_tiklandi):
			_ayni_tarla_dugme.pressed.connect(_ayni_tarla_tiklandi)


func _dugmeleri_susle() -> void:
	if _bal_etiketi != null:
		_bal_etiketi.add_theme_font_size_override("font_size", 34)
		_bal_etiketi.add_theme_color_override("font_color", Color(0.36, 0.20, 0.03))
		_bal_etiketi.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		_bal_etiketi.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT

	if _yeni_oyun_dugme != null:
		_dugme_stili_uygula(
			_yeni_oyun_dugme,
			Color(0.95, 0.69, 0.14),
			Color(0.99, 0.76, 0.22),
			Color(0.84, 0.56, 0.08),
			Color(0.68, 0.44, 0.05),
			Color(0.24, 0.13, 0.02)
		)

	if _ayni_tarla_dugme != null:
		_dugme_stili_uygula(
			_ayni_tarla_dugme,
			Color(0.95, 0.90, 0.78),
			Color(0.99, 0.95, 0.85),
			Color(0.87, 0.80, 0.66),
			Color(0.74, 0.64, 0.48),
			Color(0.30, 0.20, 0.09)
		)


func _dugme_stili_uygula(dugme: Button, normal_bg: Color, hover_bg: Color, pressed_bg: Color, border_col: Color, font_col: Color) -> void:
	dugme.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	dugme.add_theme_font_size_override("font_size", 16)
	dugme.add_theme_color_override("font_color", font_col)
	dugme.add_theme_color_override("font_hover_color", font_col)
	dugme.add_theme_color_override("font_pressed_color", font_col)

	var sb_normal := StyleBoxFlat.new()
	sb_normal.bg_color = normal_bg
	sb_normal.border_color = border_col
	sb_normal.set_border_width_all(2)
	sb_normal.set_corner_radius_all(10)

	var sb_hover := sb_normal.duplicate() as StyleBoxFlat
	sb_hover.bg_color = hover_bg

	var sb_pressed := sb_normal.duplicate() as StyleBoxFlat
	sb_pressed.bg_color = pressed_bg

	dugme.add_theme_stylebox_override("normal", sb_normal)
	dugme.add_theme_stylebox_override("hover", sb_hover)
	dugme.add_theme_stylebox_override("pressed", sb_pressed)
	dugme.add_theme_stylebox_override("focus", StyleBoxEmpty.new())


func _yeni_oyun_tiklandi() -> void:
	_tohum_sayaci += 1
	yeni_oyun(_tohum_sayaci)


func _ayni_tarla_tiklandi() -> void:
	yeni_oyun(_son_tohum)


func yeni_oyun(tohum: int) -> void:
	_son_tohum = tohum
	_konum_x = 0
	_konum_y = 0
	_enerji = MAKS_ENERJI
	_tasinan = 0
	_bal = 0
	_bitti = false
	_cicekler.clear()

	var adaylar: Array = []
	for y in range(IZGARA_BOYUT):
		for x in range(IZGARA_BOYUT):
			if x == 0 and y == 0:
				continue
			adaylar.append([x, y])

	var rng := RandomNumberGenerator.new()
	rng.seed = tohum

	for i in range(CICEK_SAYISI):
		var secilen_idx: int = rng.randi_range(i, adaylar.size() - 1)
		var gecici: Array = adaylar[i]
		adaylar[i] = adaylar[secilen_idx]
		adaylar[secilen_idx] = gecici

		var hucre: Array = adaylar[i]
		var nektar: int = rng.randi_range(2, 3)
		_cicekler.append({
			"x": int(hucre[0]),
			"y": int(hucre[1]),
			"nektar": nektar,
		})

	_mesaj = "Yön tuşlarıyla uç, çiçeklerden nektar topla."
	_mesaj_turu = "normal"
	_guncelle_arayuz(true)


func hareket(yon: String) -> bool:
	if _bitti:
		return false

	var dx: int = 0
	var dy: int = 0
	match yon:
		"yukari":
			dy = -1
		"asagi":
			dy = 1
		"sol":
			dx = -1
		"sag":
			dx = 1
		_:
			return false

	var yeni_x: int = _konum_x + dx
	var yeni_y: int = _konum_y + dy
	if yeni_x < 0 or yeni_x >= IZGARA_BOYUT or yeni_y < 0 or yeni_y >= IZGARA_BOYUT:
		_mesaj = "Tarlanın dışına çıkamazsın!"
		_mesaj_turu = "uyari"
		if _tarla != null:
			_tarla.carpisma_efekti(yon)
		_guncelle_arayuz(false)
		return false

	var eski_x: int = _konum_x
	var eski_y: int = _konum_y

	# 1. Arı bir hücre hareket eder, enerji 1 azalır
	_konum_x = yeni_x
	_konum_y = yeni_y
	_enerji -= 1

	var nektar_alindi: bool = false
	var cicek_bitti: bool = false
	var sepet_doluydu: bool = false
	var bal_teslim: int = 0
	var kovan_yenilendi: bool = false

	# 2. Çiçek üzerindeyse ve nektar > 0 ve taşınan < 3 ise topla
	for i in range(_cicekler.size()):
		var c: Dictionary = _cicekler[i]
		if int(c["x"]) == _konum_x and int(c["y"]) == _konum_y:
			if int(c["nektar"]) > 0:
				if _tasinan < MAKS_TASINAN:
					_tasinan += 1
					c["nektar"] = int(c["nektar"]) - 1
					nektar_alindi = true
					if int(c["nektar"]) <= 0:
						_cicekler.remove_at(i)
						cicek_bitti = true
				else:
					sepet_doluydu = true
			break

	# 3. Kovan üzerindeyse balı bırak ve enerjiyi yenile
	if _konum_x == 0 and _konum_y == 0:
		bal_teslim = _tasinan
		_bal += _tasinan
		_tasinan = 0
		_enerji = MAKS_ENERJI
		kovan_yenilendi = true

	# 4. Enerji 0 olduysa oyun biter
	if _enerji == 0:
		_bitti = true

	_mesaji_guncelle(nektar_alindi, cicek_bitti, sepet_doluydu, bal_teslim, kovan_yenilendi)
	_guncelle_arayuz(false)

	if _tarla != null:
		_tarla.hareket_efekti(eski_x, eski_y, _konum_x, _konum_y, nektar_alindi, cicek_bitti, bal_teslim, kovan_yenilendi)

	return true


func _mesaji_guncelle(nektar_alindi: bool, cicek_bitti: bool, sepet_doluydu: bool, bal_teslim: int, kovan_yenilendi: bool) -> void:
	if _bitti:
		_mesaj = "Enerjin tükendi! Oyun bitti. Toplam bal: %d" % _bal
		_mesaj_turu = "bitti"
	elif kovan_yenilendi:
		if bal_teslim > 0:
			if _cicekler.is_empty():
				_mesaj = "+%d bal bırakıldı! Tüm çiçekler toplandı!" % bal_teslim
			else:
				_mesaj = "+%d bal kovana bırakıldı! Enerji doldu." % bal_teslim
			_mesaj_turu = "olumlu"
		else:
			_mesaj = "Kovanda dinlendin. Enerji yenilendi!"
			_mesaj_turu = "olumlu"
	elif nektar_alindi:
		if _tasinan >= MAKS_TASINAN:
			_mesaj = "+1 nektar! Sepet doldu (3/3), kovana dön!"
			_mesaj_turu = "uyari"
		elif cicek_bitti:
			_mesaj = "+1 nektar toplandı! Bu çiçek tükendi."
			_mesaj_turu = "olumlu"
		else:
			_mesaj = "+1 nektar toplandı! (%d / 3)" % _tasinan
			_mesaj_turu = "olumlu"
	elif sepet_doluydu:
		_mesaj = "Sepet dolu (3/3)! Önce kovana dön."
		_mesaj_turu = "uyari"
	else:
		var eve_mesafe: int = _konum_x + _konum_y
		if _enerji <= eve_mesafe:
			_mesaj = "Dikkat! Enerjin azalıyor, hemen kovana dön!"
			_mesaj_turu = "uyari"
		elif _cicekler.is_empty() and _tasinan == 0:
			_mesaj = "Tarladaki tüm çiçekler toplandı! Harika iş!"
			_mesaj_turu = "olumlu"
		else:
			_mesaj = "Çiçeklerden nektar topla ve kovana götür."
			_mesaj_turu = "normal"


func durum() -> Dictionary:
	var cicek_listesi: Array = []
	for c in _cicekler:
		cicek_listesi.append({
			"konum": [int(c["x"]), int(c["y"])],
			"nektar": int(c["nektar"]),
		})
	return {
		"konum": [int(_konum_x), int(_konum_y)],
		"enerji": int(_enerji),
		"tasinan": int(_tasinan),
		"bal": int(_bal),
		"bitti": bool(_bitti),
		"cicekler": cicek_listesi,
	}


func _guncelle_arayuz(sifirlandi: bool) -> void:
	if _bal_etiketi == null:
		_bal_etiketi = get_node_or_null("SagPanel/BalEtiketi") as Label
		if _bal_etiketi == null:
			_bal_etiketi = find_child("BalEtiketi", true, false) as Label

	if _bal_etiketi != null:
		_bal_etiketi.text = "Bal: %d" % _bal

	var anlik: Dictionary = durum()
	if _tarla != null:
		if sifirlandi:
			_tarla.oyunu_sifirla(anlik)
		else:
			_tarla.durumu_guncelle(anlik)

	if _sag_panel != null:
		_sag_panel.durumu_guncelle(anlik, _mesaj, _mesaj_turu)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_up"):
		hareket("yukari")
		_girdiyi_isle()
	elif event.is_action_pressed("ui_down"):
		hareket("asagi")
		_girdiyi_isle()
	elif event.is_action_pressed("ui_left"):
		hareket("sol")
		_girdiyi_isle()
	elif event.is_action_pressed("ui_right"):
		hareket("sag")
		_girdiyi_isle()
	elif event is InputEventKey:
		var tus: InputEventKey = event as InputEventKey
		if tus.pressed and not tus.echo and tus.keycode == KEY_R:
			_tohum_sayaci += 1
			yeni_oyun(_tohum_sayaci)
			_girdiyi_isle()


func _girdiyi_isle() -> void:
	if is_inside_tree() and get_viewport() != null:
		get_viewport().set_input_as_handled()


func _draw() -> void:
	# Sicak gunesli cayir arka plan gecisi
	var w: float = maxf(size.x, 1280.0)
	var h: float = maxf(size.y, 720.0)
	var ust_renk := Color(0.96, 0.93, 0.83)
	var alt_renk := Color(0.89, 0.85, 0.71)
	var serit_sayisi: int = 24
	var serit_h: float = h / float(serit_sayisi)
	for i in range(serit_sayisi):
		var t: float = float(i) / float(serit_sayisi - 1)
		draw_rect(Rect2(0.0, float(i) * serit_h, w, serit_h + 1.0), ust_renk.lerp(alt_renk, t), true)

	# Kose petek filigranlari
	var petek_rengi := Color(0.85, 0.74, 0.48, 0.22)
	var merkezler: Array = [
		Vector2(30.0, 28.0),
		Vector2(86.0, 28.0),
		Vector2(58.0, 76.0),
		Vector2(1248.0, 692.0),
		Vector2(1192.0, 692.0),
		Vector2(1220.0, 644.0),
		Vector2(1244.0, 42.0),
		Vector2(32.0, 692.0),
	]
	for m in merkezler:
		var noktalar := PackedVector2Array()
		for k in range(7):
			var aci: float = (PI / 6.0) + TAU * float(k % 6) / 6.0
			noktalar.append(m + Vector2(cos(aci), sin(aci)) * 28.0)
		draw_polyline(noktalar, petek_rengi, 2.0, true)
