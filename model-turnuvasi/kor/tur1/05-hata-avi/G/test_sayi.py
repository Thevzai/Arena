# -*- coding: utf-8 -*-
import sys, random
sys.stdout.reconfigure(encoding="utf-8")
from sayi_tr import *

bad = 0
ns = list(range(0, 200000)) + [random.randrange(10**12) for _ in range(50000)]
for n in ns:
    w = sayiyi_yaziya(n).split()
    r = yazidan_sayilar(w)
    exp = [] if n == 1 else [(n, 0, len(w))]
    if r != exp:
        bad += 1
        if bad < 10:
            print(n, w, r)
print("bad", bad)
print(sayiyi_yaziya(1000), "|", sayiyi_yaziya(1000000), "|", sayiyi_yaziya(1001001))
print(tr_lower("İSTANBUL ILIK"))
for s in ["saat üç buçukta", "bir buçuk saat", "bir şey", "üçte bir", "beşte", "sürüm iki nokta yirmi",
          "beş nokta altı", "ALTIDA", "yüzde elli", "üç buçuk ayda", "yirmi beş"]:
    print(s, yazidan_sayilar(s.split()))
