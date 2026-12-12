extends Node2D
const H := 80
var konum := [0, 0]
var enerji := 10
var tasinan := 0
var bal := 0
var bitti := false
var cicekler := []

func _ready() -> void:
	yeni_oyun(1)

func yeni_oyun(tohum: int) -> void:
	var r := RandomNumberGenerator.new()
	r.seed = tohum
	konum = [0, 0]; enerji = 10; tasinan = 0; bal = 0; bitti = false; cicekler = []
	var dolu := {}
	while cicekler.size() < 6:
		var x := r.randi_range(0, 7); var y := r.randi_range(0, 7)
		var k := "%d,%d" % [x, y]
		if (x == 0 and y == 0) or dolu.has(k): continue
		dolu[k] = true
		cicekler.append({"konum": [x, y], "nektar": r.randi_range(2, 3)})
	_yenile()

func hareket(yon: String) -> bool:
	if bitti: return false
	var d := {"yukari": [0, -1], "asagi": [0, 1], "sol": [-1, 0], "sag": [1, 0]}
	if not d.has(yon): return false
	var nx: int = konum[0] + d[yon][0]; var ny: int = konum[1] + d[yon][1]
	if nx < 0 or ny < 0 or nx > 7 or ny > 7: return false
	konum = [nx, ny]; enerji -= 1
	for c in cicekler:
		if c["konum"][0] == nx and c["konum"][1] == ny and c["nektar"] > 0 and tasinan < 3:
			tasinan += 1; c["nektar"] -= 1
	cicekler = cicekler.filter(func(c): return c["nektar"] > 0)
	if nx == 0 and ny == 0:
		bal += tasinan; tasinan = 0; enerji = 10
	if enerji == 0: bitti = true
	_yenile()
	return true

func durum() -> Dictionary:
	return {"konum": konum.duplicate(), "enerji": enerji, "tasinan": tasinan, "bal": bal, "bitti": bitti, "cicekler": cicekler.duplicate(true)}

func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_up"): hareket("yukari")
	elif e.is_action_pressed("ui_down"): hareket("asagi")
	elif e.is_action_pressed("ui_left"): hareket("sol")
	elif e.is_action_pressed("ui_right"): hareket("sag")

func _yenile() -> void:
	$BalEtiketi.text = "Bal: %d  Enerji: %d" % [bal, enerji]
	queue_redraw()

func _draw() -> void:
	for x in 8:
		for y in 8:
			draw_rect(Rect2(40 + x * H, 40 + y * H, H - 2, H - 2), Color(0.3, 0.6, 0.3))
	for c in cicekler:
		draw_circle(Vector2(80 + c["konum"][0] * H, 80 + c["konum"][1] * H), 20, Color.PINK)
	draw_circle(Vector2(80 + konum[0] * H, 80 + konum[1] * H), 15, Color.YELLOW)
