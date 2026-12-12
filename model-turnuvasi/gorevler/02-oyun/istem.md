# Task: a small car-dealer browser game

Build `oyun.html` in the current folder: one self-contained HTML file (HTML + CSS + JS inline). No external files,
no CDN, no network requests, no images from the web (draw with CSS/SVG/canvas if you want). You have about 20 minutes.
You may run `python <file>` or `node <file>` in this folder to test your logic.

Theme: you run a small used-car lot. All visible text in Turkish. Make it look good and feel nice to play at 1280×720:
it will also be judged by people watching it being played. Design, colours and layout are your choice.

## Rules (hidden automated tests check these exactly)
State: money `para` (integer), day `gun` (integer), market `pazar` (cars for sale), garage `garaj` (cars you own).
- Start: `para` = 10000, `gun` = 1, garage empty, market has 4 to 6 cars, each with an integer price between 2000 and 9000.
  Every car has a unique `id` (string, letters/digits/dash only, never reused in a game) and a Turkish name `ad`.
- **Buy** (`al-<id>` button on a market car): if `para >= fiyat`: `para -= fiyat`, the car leaves the market and enters the
  garage with `deger` (value) = its price and a condition `durum` = an integer from 30 to 70.
  If money is not enough: nothing in the state changes and a message is shown in the `mesaj` element.
- **Repair** (`tamir-<id>` button on a garage car): if `para >= 500` and `durum < 100`: `para -= 500`,
  `durum = min(100, durum + 20)`, `deger += 800`. Otherwise nothing changes (show a message).
- **Sell** (`sat-<id>` button on a garage car): `para += deger`, the car leaves the garage.
- **Next day** (`gun-gec` button): `gun += 1`; the market is replaced by 4 to 6 new cars (same price rules, new ids);
  every garage car's `deger` changes by a random amount between −5% and +5% of its current value, rounded to an integer.
- Money is never negative. All numbers stay integers.

## Required hooks (for the tests)
- `data-testid` attributes: `para` (element whose text shows the current money, digits may be grouped like `10.000`),
  `gun` (current day), `mesaj` (message area), `gun-gec` (next day button), `al-<id>`, `tamir-<id>`, `sat-<id>` (buttons).
- A global function `window.oyunDurumu()` returning
  `{para, gun, pazar: [{id, ad, fiyat}], garaj: [{id, ad, deger, durum}]}` that always matches what is on screen.
- At 1280×720 the money, the day, the next-day button and every buy button must be visible without scrolling sideways.

When done, reply with one short paragraph: what you built and how you checked it.
