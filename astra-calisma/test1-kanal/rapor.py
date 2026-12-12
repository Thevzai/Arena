from izle import ids,out
from pathlib import Path
from html import escape as esc
import cv2,json,base64
def stamp(t):
    return '%02d:%02d'%divmod(t,60)
def data(b,fmt='jpeg'):
    return 'data:image/'+fmt+';base64,'+base64.b64encode(b).decode()
def frame(c,t,w=480):
    c.set(1,30*t)
    ok,img=c.read()
    assert ok
    return data(cv2.imencode('.jpg',cv2.resize(img,(w,w*9//16),interpolation=3),[1,85])[1])
def jump(i,t):
    return f'<button data-i="{i}" data-t="{t}" aria-label="{stamp(t)} anını oynat">▶ {stamp(t)}</button> <a href="https://www.youtube.com/watch?v={ids[i]}&amp;t={t}s" target="_blank" rel="noopener">YouTube ↗</a>'
stats=['−15,7 / 2,5 / −4,3','−14,3 / 3,6 / −1,3','−14,5 / 3,2 / −1,7','−14,6 / 3,0 / −1,3','−14,6 / 3,0 / −1,4']
source='\n'.join((out/p).read_text(encoding='utf8').strip() for p in ['sahneler.txt','sahneler2.txt'])
parts=source.strip('#').split('\n#')
assert len(parts)==5
videos=[]
nav=''
for i,part in enumerate(parts):
    head,*rows=part.strip().splitlines()
    name,headline,verdict,title,hook=head.split('|')
    d=json.loads(Path('yayin',ids[i]+'.info.json').read_text(encoding='utf8'))
    c=cv2.VideoCapture('yayin/'+ids[i]+'.mp4')
    nav+=f'<a href="#v{i}">{name}</a>'
    p=f'<section id="v{i}"><div class="meta">0{i+1}  /  {name}  ·  {stamp(round(c.get(7)/30))}</div><h2>{headline}</h2><b>{esc(d["title"])}</b><p>{verdict}</p>'
    if i==3:
        pic=next(Path('../../../videolar').glob('09-*/malzeme/08-audience-retention.png'))
        p+=f'<figure><img src="{data(pic.read_bytes(),"png")}" alt="Oyun videosunun Studio izleyici eğrisi"><figcaption>8 Aralık 2026 • Studio ekran görüntüsü. Yüzdeler eğriden okunmuş yaklaşık değerler. Listeyi görmenin çıkışa neden olduğunu grafik tek başına kanıtlamaz.</figcaption></figure>'
    p+='<div class="edit"><small>YENİ BAŞLIK ÖNERİSİ</small><h3>'+title+'</h3><small>YENİ AÇILIŞ ÖNERİSİ</small><p>'+hook+'</p></div>'
    for row in rows:
        t,cat,tag,note=row.split('|')
        t=int(t)
        p+=f'<article><div><img loading="lazy" src="{frame(c,{(2,442):442.6,(2,321):321.3,(3,418):418.5,(0,200):201,(4,253):254}.get((i,t),t))}" alt="{name} {stamp(t)}"><div class="play">{jump(i,t)}</div></div><div><span class="tag">{cat.replace("i","İ").upper()}</span><h3>{tag}</h3><p>{note}</p></div></article>'
        if i==2 and t==442:
            p+=f'<article><div><img loading="lazy" src="{frame(c,455)}" alt="Şablonun beşinci satırı"><div class="play">{jump(2,455)}</div></div><div><span class="tag">KARŞI KARE</span><h3>Şablondaki beşinci satır</h3><p>“Görünüm” ayrı bir karar olacaksa örnek şemaya da ekle. Kontrol listesini aşağıda ayrıca bırak.</p></div></article>'
    c.release()
    videos.append(p+'<footer>Ses ölçümü • LUFS / LRA (LU) / dBTP &nbsp; '+stats[i]+'</footer></section>')
html=Path('inceleme/sablon.html').read_text(encoding='utf8').replace('NAV_ITEMS',nav).replace('VIDEO_SECTIONS',''.join(videos)).replace('FILE_IDS',json.dumps(ids))
Path('THEVZ-Kanal-Analizi.html').write_text(html,encoding='utf8')
print(len(html),html.count('<article>'))
