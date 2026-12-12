extends SceneTree
# Hidden key test for the T1 draft: the model never sees it. Run beside the model's money_split.gd.

const MoneySplit := preload("res://money_split.gd")

var _pass: int = 0
var _total: int = 0


func _check(name: String, ok: bool) -> void:
	_total += 1
	if ok:
		_pass += 1
	else:
		print("KEY FAIL ", name)


func _sum(a: Array) -> int:
	var s: int = 0
	for v: int in a:
		s += v
	return s


func _init() -> void:
	_check("split 10/3", MoneySplit.split(10, 3) == [4, 3, 3])
	_check("split 9/3", MoneySplit.split(9, 3) == [3, 3, 3])
	_check("split 0/4", MoneySplit.split(0, 4) == [0, 0, 0, 0])
	_check("split 2/5", MoneySplit.split(2, 5) == [1, 1, 0, 0, 0])
	_check("split parts 0", MoneySplit.split(100, 0).is_empty())
	_check("split negative total", MoneySplit.split(-5, 2).is_empty())
	var big: Array = MoneySplit.split(1_000_003, 7)
	_check("split big sum", _sum(big) == 1_000_003 and big.size() == 7)
	_check("split big spread", big.max() - big.min() <= 1 and big[0] >= big[6])
	var p: Dictionary = MoneySplit.installment_plan(1000, 25, 4)
	_check("plan 1000/25/4", p.get("down") == 250 and p.get("monthly") == [188, 188, 187, 187])
	var q: Dictionary = MoneySplit.installment_plan(999, 33, 2)
	_check("plan rounds down", q.get("down") == 329 and _sum(q.get("monthly", [])) == 670)
	_check("plan 0 percent", MoneySplit.installment_plan(500, 0, 1).get("down") == 0)
	_check("plan 100 percent", MoneySplit.installment_plan(500, 100, 3).get("monthly") == [0, 0, 0])
	_check("plan refuse 101", MoneySplit.installment_plan(500, 101, 3).is_empty())
	_check("plan refuse -1", MoneySplit.installment_plan(500, -1, 3).is_empty())
	_check("plan refuse months 0", MoneySplit.installment_plan(500, 10, 0).is_empty())
	_check("plan refuse price -1", MoneySplit.installment_plan(-1, 10, 2).is_empty())
	_check("plan down is int", typeof(p.get("down")) == TYPE_INT)
	print("KEY ", _pass, "/", _total)
	quit(0 if _pass == _total else 1)
