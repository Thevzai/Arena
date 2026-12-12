from pathlib import Path
import json, cv2, numpy as np, time, sys
ids=['V-kJADrnpqQ','lQ82FOa4kIM','2ewtjuax4ME','tlFGXRGnqFk','XhVoJW1Msic']
out=Path('inceleme')
out.mkdir(exist_ok=True)
def run(i):
    f=Path('yayin')/(ids[i]+'.mp4')
    c=cv2.VideoCapture(str(f))
    fps=c.get(5)
    print(f,fps,c.get(7),c.get(7)/fps,flush=True)
    n=0
    buf=[]
    diff=[]
    p=None
    while True:
        ok,img=c.read()
        if not ok: break
        g=cv2.resize(img,(80,45),interpolation=cv2.INTER_AREA)
        d=cv2.absdiff(g,p).mean() if p is not None else 0
        diff.append(round(d,3))
        p=g
        if n==round((len(buf)+0.45)*fps) or n==int(c.get(7))-1 and n/fps>=len(buf):
            tile=cv2.resize(img,(160,90),interpolation=cv2.INTER_AREA)
            t=len(buf)
            cv2.rectangle(tile,(0,0),(31,10),(0,0,0),-1)
            cv2.putText(tile,'%d:%02d'%divmod(t,60),(1,9),0,.31,(100,255,255),1,16)
            buf.append(tile)
        n+=1
    assert n==int(c.get(7))
    for k in range(0,len(buf),100):
        z=buf[k:k+100]
        while len(z)%10: z.append(np.zeros_like(z[0]))
        cv2.imwrite(str(out/f'{i}-{k//100}.jpg'),np.vstack([np.hstack(z[j:j+10]) for j in range(0,len(z),10)]),[1,89])
    np.save(out/f'diff{i}.npy',np.array(diff))
    print(i,n,len(buf),flush=True)
if __name__=='__main__':
    for i in [4,3,2,1,0]:
        for a in range(180):
            if (Path('yayin')/(ids[i]+'.mp4')).exists(): break
            time.sleep(5)
        time.sleep(2)
        run(i)
