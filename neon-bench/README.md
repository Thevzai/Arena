# neon-bench

![Test gorseli](onizleme/kart.jpg)

*Temsili cizim: Codex (GPT-6.3 Astra) ile uretildi, test ciktisi degil.*


## Amaç
Gemini 4 Neon'u (agy komut satırı üzerinden) sabit bir test setiyle ölçmek ve Opus 4.6 ile karşılaştırmak. Sonuçlar, hangi işin hangi modele verileceğine karar vermek için ölçümdür.

## Nasıl yapıldı
Ayrıntılı tarif ve tablolar [SKILL.md](SKILL.md) dosyasında. Test seti `bench/` klasöründe:

| Test | İş | Puanlama |
|---|---|---|
| t0 ping | "Say OK" | süre |
| t1 taslak | Godot 4 için tam sayı para bölme ve taksit planı + kendi testi ([t1_draft.md](bench/t1_draft.md)) | gizli test dosyası [t1_key_test.gd](bench/t1_key_test.gd) (17 kontrol) |
| t2 Türkçe | 8 yerel dil satırı ([t2_turkish.md](bench/t2_turkish.md)) | betik ve insan okuması |
| t3 inceleme | 4 gizli hatası olan dosya ([t3_review.md](bench/t3_review.md)) | 4 hatanın kaçı bulundu |

Üç kademeli iş testleri `bench/orch/` klasöründe: geniş arama ([l1_search.md](bench/orch/l1_search.md)), başka bir ajanın kod incelemesini tekrar etme ([l2_review.md](bench/orch/l2_review.md)), danışman incelemesini tekrar etme ([l3_advisor.md](bench/orch/l3_advisor.md)). Çalıştırma betiği: [scripts/neon_bench.ps1](scripts/neon_bench.ps1).

## Sonuç (2026-11-20, SKILL.md tablosundan)

| Model | t1 kod | t2 Türkçe | t3 hata bulma |
|---|---|---|---|
| Opus 4.6 | 22 sn, anahtar 17/17, kendi testinde bir ayrıştırma hatası | 15 sn, biçim doğru, bir tuhaf deyim | 20 sn, 4/4, 1 yanlış alarm |
| Gemini 4 Neon (orta) | 52 sn, anahtar 17/17, kendi testi 15/15, uyarı yok | 51 sn, biçim doğru, ton uygun | 37 sn, 4/4, 0 yanlış alarm |

Kademeli iş testleri:

| Kademe | Model | Süre | Sonuç |
|---|---|---|---|
| L1 geniş arama | Neon (orta) | 181 sn | 35/35 çağrıyı ve 9/9 kontrolsüz çağrıyı buldu, yanlış yok. Arayan kişinin kaçırdığı bir yeri de buldu. |
| L2 kod incelemesi tekrar | Neon (yüksek) | 439 sn | Dört gerçek bulgunun 4'ünü yakaladı (birinin bir kısmı eksik). 1 yanlış alarm. |
| L3 danışman tekrar | Neon (çok yüksek) | 425 sn | 4 bulgudan 3'ü, gerçek danışmanla aynı. |

## Görseller
Yok.

## Dosyalar
- [SKILL.md](SKILL.md): bench tarifi, cevap anahtarı ve sonuç tabloları. (Not: cevap anahtarı içerir.)
- `bench/`: istemler ve gizli test.
- `scripts/`: çalıştırma betiği.
