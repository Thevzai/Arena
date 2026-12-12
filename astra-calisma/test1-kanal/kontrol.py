import wave, numpy as np, cv2
from izle import ids,out
def aralik(b):
    a=np.flatnonzero(np.diff(np.r_[0,b,0])).reshape(-1,2)
    return sorted(((round((e-s)/50,2),s/50,e/50)for s,e in a),reverse=True)
for i,id in enumerate(ids):
    w=wave.open(str(out/(id+'.wav')),'rb')
    x=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32768
    db=10*np.log10(np.mean(x[:len(x)//320*320].reshape(-1,320)**2,axis=1)+1e-12)
    print(id,len(x)/16000,'<-48dB',aralik(db<-48)[:6])
    d=np.load(out/f'diff{i}.npy')
    print('cuts',[(int(j)//30,round(j/30,2).item())for j in sorted(np.argsort(d)[-12:])])
    print('slow',[(round(t/30,1),round(s/30,1)) for t,s in sorted([(e-s,s)for s,e in np.flatnonzero(np.diff(np.r_[0,d<0.25,0])).reshape(-1,2)],reverse=True)[:4]])
