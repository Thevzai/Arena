import subprocess, sys, numpy as np
v = sys.argv[1]; W, H = 854, 480
def fr(t):
    raw = subprocess.run(["ffmpeg","-v","error","-ss",str(t),"-i",v,"-frames:v","1","-f","rawvideo","-pix_fmt","rgb24","-"],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(H,W,3).astype(int)
for a,b in [(3059.5,3060.5),(1859.5,1860.5),(2009.9,2010.1)]:
    A,B=fr(a),fr(b); print("sayi", a,b, "bolge fark", np.abs(A[15:45,805:850]-B[15:45,805:850]).mean().round(1), "kontrol bolge", np.abs(A[15:45,700:745]-B[15:45,700:745]).mean().round(1))
sr=16000
x=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",v,"-vn","-ac","1","-ar",str(sr),"-af","highpass=f=1200,highpass=f=1200","-f","f32le","-"],capture_output=True,check=True).stdout,np.float32)
db=lambda a,b:20*np.log10(np.sqrt((x[int(a*sr):int(b*sr)]**2).mean())+1e-12)
print("1200 Hz ustu: yatak",round(db(1000,1010),1),"fisilti",round(db(1351,1354),1),"banana",round(db(3482,3483.2),1))
