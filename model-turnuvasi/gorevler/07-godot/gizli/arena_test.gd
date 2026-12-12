# Alan 7 gizli Godot testi (Thevzai, 2026-12-07). Yarışmacıya verilmez.
# godot --headless --path <cozum-kopyasi> --script res://arena_test.gd  ->  "ARENA_SONUC:{json}"
extends SceneTree

var testler := []
var oyun

func _initialize() -> void:
	_calistir.call_deferred()

func kaydet(ad: String, gecti: bool, neden := "") -> void:
	testler.append({"ad": ad, "gecti": gecti, "neden": "" if gecti else neden.left(300)})

func normal(d) -> String:
	if typeof(d) != TYPE_DICTIONARY: return "DICT DEGIL: " + str(d)
	for k in ["konum", "enerji", "tasinan", "bal", "bitti", "cicekler"]:
		if not d.has(k): return "ANAHTAR YOK: " + k
	var c := []
	for f in d["cicekler"]:
		c.append("%d,%d:%d" % [int(f["konum"][0]), int(f["konum"][1]), int(f["nektar"])])
	c.sort()
	return "%d,%d|e%d|t%d|b%d|%s|%s" % [int(d["konum"][0]), int(d["konum"][1]), int(d["enerji"]), int(d["tasinan"]), int(d["bal"]), str(bool(d["bitti"])), ",".join(c)]

const YON := {"yukari": [0, -1], "asagi": [0, 1], "sol": [-1, 0], "sag": [1, 0]}

func model_adim(m: Dictionary, yon: String) -> bool:
	if m["bitti"]: return false
	var nx: int = m["konum"][0] + YON[yon][0]; var ny: int = m["konum"][1] + YON[yon][1]
	if nx < 0 or ny < 0 or nx > 7 or ny > 7: return false
	m["konum"] = [nx, ny]; m["enerji"] -= 1
	for f in m["cicekler"]:
		if int(f["konum"][0]) == nx and int(f["konum"][1]) == ny and int(f["nektar"]) > 0 and m["tasinan"] < 3:
			m["tasinan"] += 1; f["nektar"] = int(f["nektar"]) - 1
	m["cicekler"] = m["cicekler"].filter(func(f): return int(f["nektar"]) > 0)
	if nx == 0 and ny == 0:
		m["bal"] += m["tasinan"]; m["tasinan"] = 0; m["enerji"] = 10
	if m["enerji"] == 0: m["bitti"] = true
	return true

func kopya(d: Dictionary) -> Dictionary:
	return {"konum": [int(d["konum"][0]), int(d["konum"][1])], "enerji": int(d["enerji"]), "tasinan": int(d["tasinan"]),
		"bal": int(d["bal"]), "bitti": bool(d["bitti"]), "cicekler": d["cicekler"].duplicate(true)}

func yon_sec(r: RandomNumberGenerator, m: Dictionary) -> String:
	if r.randf() < 0.4:  # kovana doğru (teslim olsun)
		return "sol" if m["konum"][0] > 0 and r.randf() < 0.5 else ("yukari" if m["konum"][1] > 0 else "sol")
	return ["yukari", "asagi", "sol", "sag"][r.randi_range(0, 3)]

func _calistir() -> void:
	var sahne = load("res://ana.tscn")
	if sahne == null:
		kaydet("t1 yukleme+api", false, "ana.tscn yuklenemedi"); return _bitir()
	oyun = sahne.instantiate()
	root.add_child(oyun)
	await process_frame
	await process_frame
	var api: bool = oyun.has_method("yeni_oyun") and oyun.has_method("hareket") and oyun.has_method("durum")
	kaydet("t1 yukleme+api", api, "yeni_oyun/hareket/durum yok")
	if not api: return _bitir()

	# t2 başlangıç
	oyun.yeni_oyun(11)
	var d = oyun.durum()
	var n := normal(d)
	var ok := n.begins_with("0,0|e10|t0|b0|false|")
	kaydet("t2 baslangic", ok, n)

	# t3 tohum: aynı tohum aynı, farklı tohumlar en az bir kez farklı
	oyun.yeni_oyun(5); var a := normal(oyun.durum())
	oyun.hareket("sag"); oyun.yeni_oyun(5); var b := normal(oyun.durum())
	var farkli := false
	for t in [6, 7, 8, 9]:
		oyun.yeni_oyun(t)
		if normal(oyun.durum()) != a: farkli = true
	kaydet("t3 tohum", a == b and farkli, "ayni:%s farkli:%s" % [a == b, farkli])

	# t4 çiçekler geçerli (20 tohum)
	var neden := ""
	for t in range(20):
		oyun.yeni_oyun(100 + t)
		var c: Array = oyun.durum()["cicekler"]
		var gor := {}
		if c.size() != 6: neden = "tohum %d: %d cicek" % [100 + t, c.size()]; break
		for f in c:
			var x := int(f["konum"][0]); var y := int(f["konum"][1]); var k := "%d,%d" % [x, y]
			if x < 0 or y < 0 or x > 7 or y > 7 or (x == 0 and y == 0) or gor.has(k) or int(f["nektar"]) < 2 or int(f["nektar"]) > 3:
				neden = "tohum %d: gecersiz %s" % [100 + t, str(f)]
			gor[k] = true
		if neden != "": break
	kaydet("t4 cicekler", neden == "", neden)

	# t5 hareket ve kenar
	oyun.yeni_oyun(3)
	var m := kopya(oyun.durum())
	var r1 = oyun.hareket("yukari"); var r2 = oyun.hareket("sol")
	var kenar_ok: bool = r1 == false and r2 == false and normal(oyun.durum()) == normal(m)
	var r3 = oyun.hareket("asagi"); model_adim(m, "asagi")
	kaydet("t5 hareket+kenar", kenar_ok and r3 == true and normal(oyun.durum()) == normal(m), "%s %s %s | %s vs %s" % [r1, r2, r3, normal(oyun.durum()), normal(m)])

	# t6 model eşleşmesi: 5 tohum x 300 adım rastgele yürüyüş
	var rng := RandomNumberGenerator.new(); rng.seed = 424242
	neden = ""
	var teslim := 0
	for t in [21, 22, 23, 24, 25]:
		oyun.yeni_oyun(t); m = kopya(oyun.durum())
		for i in 300:
			if m["bitti"]:
				oyun.yeni_oyun(t + i); m = kopya(oyun.durum())
			var y := yon_sec(rng, m)
			var bal_once: int = m["bal"]
			var beklenen := model_adim(m, y)
			var gercek = oyun.hareket(y)
			if m["bal"] > bal_once: teslim += 1
			var g := normal(oyun.durum())
			if gercek != beklenen or g != normal(m):
				neden = "tohum %d adim %d %s: donus %s/%s durum %s beklenen %s" % [t, i, y, gercek, beklenen, g, normal(m)]; break
		if neden != "": break
	kaydet("t6 kurallar (1500 adim)", neden == "", neden)

	# t7 enerji bitince oyun biter
	oyun.yeni_oyun(31); m = kopya(oyun.durum())
	for y in ["sag", "sag", "sag", "sag", "sag", "sag", "sag", "asagi", "asagi", "asagi"]:
		oyun.hareket(y); model_adim(m, y)
	var son = oyun.hareket("sol")
	d = oyun.durum()
	kaydet("t7 oyun sonu", bool(d["bitti"]) and son == false and normal(d) == normal(m), "%s donus %s" % [normal(d), son])

	# t8 klavye (sağ ok)
	oyun.yeni_oyun(41)
	var ev := InputEventKey.new(); ev.keycode = KEY_RIGHT; ev.physical_keycode = KEY_RIGHT; ev.pressed = true
	root.push_input(ev)
	var ev2 = ev.duplicate(); ev2.pressed = false
	root.push_input(ev2)
	await process_frame
	d = oyun.durum()
	kaydet("t8 klavye", int(d["konum"][0]) == 1 and int(d["konum"][1]) == 0, normal(d))

	# t9 BalEtiketi bal'ı gösterir (bal > 0 olunca)
	oyun.yeni_oyun(51); m = kopya(oyun.durum())
	var hedef := false
	for i in 2000:
		if m["bitti"]: oyun.yeni_oyun(51 + i); m = kopya(oyun.durum())
		var y := yon_sec(rng, m)
		model_adim(m, y); oyun.hareket(y)
		if m["bal"] >= 2 and not m["bitti"]: hedef = true; break
	await process_frame
	var et = oyun.find_child("BalEtiketi", true, false)
	var bal := int(oyun.durum()["bal"])
	var et_ok: bool = hedef and et is Label and str(bal) in et.text
	kaydet("t9 BalEtiketi", et_ok, "hedef:%s etiket:%s bal:%d" % [hedef, (et.text if et is Label else "yok"), bal])
	_bitir()

func _bitir() -> void:
	var gecen := 0
	for t in testler:
		if t["gecti"]: gecen += 1
	print("ARENA_SONUC:" + JSON.stringify({"testler": testler, "gecen": gecen}))
	quit()
