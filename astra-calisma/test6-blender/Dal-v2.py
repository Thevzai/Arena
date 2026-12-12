import bpy, math, random, sys, os, time
from math import pi, sin, cos, sqrt, exp, atan2
from mathutils import Vector as V, Matrix as M, Euler
import numpy as np
root=os.path.dirname(os.path.abspath(__file__)) if os.path.isfile(__file__) else bpy.path.abspath('//')
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
mode=args[0] if args else 'v2-preview'
final=mode=='final'
random.seed(721)
rng=np.random.default_rng(177)
U=random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
pr=bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type='OPTIX'
for dev in pr.get_devices_for_type('OPTIX'): dev.use=dev.type=='OPTIX'
sc.cycles.device='GPU'
sc.cycles.samples=96 if final else 12
sc.cycles.use_denoising=True
sc.cycles.max_bounces=7
sc.cycles.diffuse_bounces=3
sc.cycles.transparent_max_bounces=12
sc.cycles.adaptive_threshold=.012 if final else .055
sc.render.resolution_x=1920
sc.render.resolution_y=1080
sc.render.resolution_percentage=100 if final or mode=='detail' else 60
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.render.image_settings.color_depth='16' if final else '8'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
def group(name):
 global coll
 coll=bpy.data.collections.new(name)
 sc.collection.children.link(coll)
def obj(name,data,mat=None):
 o=bpy.data.objects.new(name,data)
 coll.objects.link(o)
 if mat:data.materials.append(mat)
 return o
def rgb(h):
 if not isinstance(h,str):return h
 return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4])+(1,)
def nd(m,kind,x,y):
 n=m.node_tree.nodes.new('ShaderNode'+kind);n.location=(x,y);return n
def link(m,a,out,b,inp):m.node_tree.links.new(a.outputs[out],b.inputs[inp])
def material(name,color,rough=.55,sub=0,sheen=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF')
 b.inputs['Base Color'].default_value=rgb(color)
 b.inputs['Roughness'].default_value=rough
 b.inputs['Subsurface Weight'].default_value=sub
 b.inputs['Subsurface Scale'].default_value=.043
 b.inputs['Sheen Weight'].default_value=sheen
 m.diffuse_color=rgb(color)
 return m
def bs(m):return m.node_tree.nodes.get('Principled BSDF')
def ramp(m,items,x=-420,y=100):
 r=nd(m,'ValToRGB',x,y);els=r.color_ramp.elements
 for i,(p,c) in enumerate(items):
  e=els[i] if i<2 else els.new(p);e.position=p;e.color=rgb(c)
 return r
def texture(m,scale,items=None,strength=0,distance=.01,stretch=None):
 t=nd(m,'TexCoord',-1250,100);n=nd(m,'TexNoise',-780,100)
 if stretch:
  v=nd(m,'VectorMath',-1040,100);v.operation='MULTIPLY';v.inputs[1].default_value=stretch;link(m,t,'Object',v,0);link(m,v,0,n,'Vector')
 else:link(m,t,'Object',n,'Vector')
 n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=4
 if items:
  r=ramp(m,items);link(m,n,0,r,0);link(m,r,0,bs(m),'Base Color')
 if strength:
  d=nd(m,'Bump',-270,-180);d.inputs['Strength'].default_value=strength;d.inputs['Distance'].default_value=distance;link(m,n,0,d,'Height');link(m,d,0,bs(m),'Normal')
 return n
def lightmat(name,col,power):
 m=material(name,col)
 b=bs(m);b.inputs['Emission Color'].default_value=rgb(col);b.inputs['Emission Strength'].default_value=power
 return m
furjobs=[]
def mesh(name,verts,faces,mat,sub=0):
 d=bpy.data.meshes.new(name);d.from_pydata(verts,[],faces);d.update()
 o=obj(name,d,mat)
 d.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
 if sub:
  md=o.modifiers.new('Polish','SUBSURF');md.levels=md.render_levels=sub
 return o
def grid(N,K,wrap=True):
 return [(i*K+j,i*K+(j+1)%K,(i+1)*K+(j+1)%K,(i+1)*K+j) for i in range(N-1) for j in range(K if wrap else K-1)]
def ball(name,p,s,m,rot=(0,0,0),shape=None,k=40):
 R=Euler(rot).to_matrix();P=V(p);verts=[]
 for i in range(k//2+1):
  a=pi*(i/k*2-.5)
  for j in range(k):
   b=2*pi*j/k;x,y,z=cos(a)*cos(b),cos(a)*sin(b),sin(a)
   if shape:x,y,z=shape(x,y,z)
   verts.append(P+R@V((x*s[0],y*s[1],z*s[2])))
 return mesh(name,verts,grid(k//2+1,k),m)
def samples(path,n):
 a=[V(pt) for pt in path];out=[]
 for i in range(len(a)-1):
  p,q=a[i:i+2];d=(q-a[max(0,i-1)])*.5;e=(a[min(len(a)-1,i+2)]-p)*.5
  for j in range(n):
   t=j/n
   out.append(p+(d+((3*(q-p)-2*d-e)+(2*(p-q)+d+e)*t)*t)*t)
 return out+[a[-1]]
def tube(name,path,mat,n=5,k=16,squash=1,ref=(0,1,0),flute=0):
 arr=samples(path,n);pts=[V(v[:3]) for v in arr];verts=[];axis=V(ref)
 for i,p in enumerate(pts):
  t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
  if abs(axis.dot(t))>.9999:axis=t.orthogonal()
  b=t.cross(axis).normalized();axis=b.cross(t).normalized()
  for j in range(k):
   a=j*2*pi/k;u=i/len(pts)
   r=max(.0002,arr[i][3])*(1+flute*(.052*sin(8*a+4*u)+.034*cos(13*a-8*u)+.021*sin(21*a+4*sin(5*u+2*a))+.013*cos(33*a-12*u)))
   verts.append(p+r*(axis*cos(a)*squash+b*sin(a)))
 f=grid(len(pts),k);f+=[tuple(reversed(range(k))),tuple(range(len(verts)-k,len(verts)))]
 return mesh(name,verts,f,mat)
def stroke(name,pts,r,mat,**kw):
 return tube(name,[(*p,rad) for p,rad in zip(pts,r)],mat,**kw)
def furmat(name,cols):
 m=material(name,cols[1],.54,0,.075)
 h=nd(m,'HairInfo',-910,140);r=ramp(m,[(0,cols[0]),(.55,cols[1]),(1,cols[2])])
 link(m,h,'Random',r,0);link(m,r,0,bs(m),'Base Color')
 tr=nd(m,'BsdfTranslucent',0,-250);link(m,r,0,tr,0)
 mx=nd(m,'MixShader',330,0);mx.inputs[0].default_value=.23;link(m,bs(m),0,mx,1);link(m,tr,0,mx,2);link(m,mx,0,m.node_tree.nodes.get('Material Output'),'Surface')
 return m
def coat(o,mat,length,flow=(0,0,-1),density=1,width=.0026):
 furjobs.append((o,mat,length,flow,density,width))
 return o
def groom():
 for o,mt,L,flow,dens,width in furjobs:
  d=o.data
  verts=np.empty(len(d.vertices)*3,np.float32);d.vertices.foreach_get('co',verts);verts=verts.reshape(-1,3)
  normals=np.empty_like(verts);d.vertices.foreach_get('normal',normals.ravel())
  ids=np.empty(len(d.loop_triangles)*3,np.int32);d.loop_triangles.foreach_get('vertices',ids);ids=ids.reshape(-1,3)
  A,B,C=verts[ids].transpose(1,0,2)
  weights=np.linalg.norm(np.cross(B-A,C-A),axis=1)*.5
  count=int(weights.sum()*dens*(14800 if mode!='quick' else 5200))
  picks=ids[rng.choice(len(ids),count,p=weights.astype(float)/weights.astype(float).sum())]
  w=rng.dirichlet([1,1,1],count)[:,:,None]
  P=(verts[picks]*w).sum(axis=1)
  def norm(v):return v/np.maximum(.00001,np.linalg.norm(v,axis=1,keepdims=True))
  N=norm((normals[picks]*w).sum(axis=1))
  if o.name=='Crown':
   valid=(P[:,1]>-.282)|((P[:,0]/.537)**2+((P[:,2]+.052+.098*np.exp(-(P[:,0]/.145)**2)*(P[:,2]>.15))/.475)**2>1)
   P,N=P[valid],N[valid];count=len(P)
  D=flow(P,N) if callable(flow) else np.array(flow)
  F=norm(D-N*(D*N).sum(axis=1,keepdims=True)+.16*N)
  wave=np.sin(37*P[:,[1,2,0]]+np.sin(19*P)*2)
  rand=rng.normal(0,1,P.shape)
  F=norm(F+.18*wave+.145*rand)
  size=L*rng.uniform(.61,1.28,(count,1))
  base=P-N*.003
  mid=P+size*(.31*N+.35*F)
  end=P+size*(.36*N+.86*F+.08*rand)
  coords=np.stack([base,mid,end],axis=1).astype('f')
  h=bpy.data.hair_curves.new(o.name+' | strands')
  h.add_curves([3]*count);h.position_data.foreach_set('vector',coords.ravel())
  rad=h.attributes.new('radius','FLOAT','POINT')
  rad.data.foreach_set('value',(width*rng.uniform(.64,1.15,(count,1))*np.array([1,.72,.048])).astype('f').ravel())
  ob=obj(o.name+' | down',h,mt);ob.parent=o;ob.matrix_basis=M.Identity(4)
group('01   /   Tamarind • monkey')
monkey=coll
copper=material('Burnt cinnamon','88320E',.78,0,.08)
fur=furmat('Sable • ginger',['792307','B54911','FF9C3B'])
flame=furmat('Amber • ruff',['AF400F','E76B18','FFAD47'])
light=material('Honey fleece','F5BA69',.75,0,.13)
silk=furmat('Honey • soft',['DC8F3A','FFC572','FFE4A3'])
dark=material('Roasted coffee','4A1C10',.64,0,.12)
umber=furmat('Espresso • velvet',['36130C','612514','963C13'])
skin=material('Apricot • skin','F8955F',.52,.095)
texture(skin,125,None,.13,.003)
palms=material('Toffee • hands and feet','B95632',.56,.09)
nail=material('Fingertips','E58D66',.4,.08)
ear=material('Rosy ear','D85B40',.64,.12)
ink=material('Lash','271016',.47)
lip=material('Smile','582021',.57)
mask=material('Buttercream','FFCC8B',.66,.065,.1)
texture(mask,135,None,.14,.003)
muzzle=material('Peach fuzz','FFAF74',.55,.11)
texture(muzzle,120,None,.13,.003)
eye=material('Obsidian','150B0C',.15)
iris=material('Molasses','753008',.23)
pupil=material('Pupils','09060B',.14)
glint=lightmat('Window • sparkle','FFF6DA',3.8)

# head, modeled in its own frame
head_start=set(coll.objects)
def comb(P,N):
 x,y,z=P.T
 return np.stack((1.6*x,-y*.3+.3,z*1.5-.16),axis=1)
coat(ball('Crown',(0,0,0),(.683,.587,.642),copper,k=72),fur,.103,comb)
for s in [-1,1]:
 coat(ball('Ear | shell',(.669*s,-.012,-.044),(.296,.142,.315),copper,(0,s*.24,s*.32),k=52),flame,.053,(s*.6,0,-1))
 ball('Ear | rim',(.691*s,-.097,-.038),(.25,.112,.273),skin,(0,s*.23,s*.39),k=56)
 ball('Ear | concha',(.702*s,-.122,-.039),(.193,.1,.211),ear,(0,s*.23,s*.39),k=54)
 stroke('Ear | fold',[(s*x,y-.016,z) for x,y,z in [(.71,-.202,-.15),(.79,-.178,-.088),(.78,-.18,.009),(.728,-.201,.047),(.705,-.203,.027)]],[.004,.025,.022,.013,.002],skin)
 for i in range(3):
  x=.495+i*.006;z=-.075-i*.102
  coat(tube('Ruff',[(s*x,-.205,z,.145),(s*(x+.095),-.23,z-.036,.107),(s*(.768-i*.049),-.219,z-.084-i*.04,.003)],copper,k=24),flame,.071,(s*.8,-.15,-.55))
def face_shape(x,y,z):
 return (x*(1-.105*z),y,z-.215*exp(-(x/.235)**2)*max(z,0)**2)
face=ball('Heart-shaped mask',(0,-.403,-.051),(.576,.239,.526),mask,shape=face_shape,k=128)
t=nd(mask,'TexCoord',-1150,535);vec=nd(mask,'VectorMath',-963,559);vec.operation='ABSOLUTE';link(mask,t,'Object',vec,0)
dist=nd(mask,'VectorMath',-760,567);dist.operation='DISTANCE';dist.inputs[1].default_value=(.404,-.575,-.185);link(mask,vec,0,dist,0)
blush=ramp(mask,[(0,'F37D4B'),(.074,'FF9A62'),(.156,'FFCC8B')],-438,563)
blush.color_ramp.interpolation='EASE'
link(mask,dist,1,blush,0);link(mask,blush,0,bs(mask),0)
for s in [-1,1]:
 cheek=ball('Cheek',(s*.293,-.473,-.194),(.259,.132,.201),mask,(0,-s*.18,s*.26),k=56)

 for i,(x,z) in enumerate([(.376,-.19),(.414,-.173),(.426,-.212)]):
  pts=[q.ray_cast((s*x,-1,z),(0,1,0))[1] for q in [face,cheek]]
  ball('Freckle',(s*x,min(q.y for q in pts)+.002,z),(.011,.006,.009),palms,k=20)
 # eyes
 x=s*.246
 ball('Eye | liner',(x,-.589,.032),(.167,.087,.191),dark,(0,0,s*.21),k=60)
 ball('Eye | globe',(x,-.601,.026),(.157,.099,.177),eye,(0,0,s*.21),k=60)
 ball('Eye | amber',(x+.012,-.628,.026),(.134,.08,.152),iris,(0,0,s*.19),k=54)
 ball('Eye | pupil',(x+.024,-.651,.049),(.113,.07,.129),pupil,(0,0,s*.15),k=54)
 ball('Catchlight',(x-.023,-.715,.108),(.034,.015,.034),glint,k=32)
 ball('Catchlight',(x+.072,-.716,.023),(.013,.008,.013),glint,k=24)
 stroke('Brow',[(s*.125,-.6,.281),(s*.194,-.575,.332+.021*s),(s*.278,-.538,.343+.023*s),(s*.354,-.491,.31+.024*s)],[.005,.031,.03,.004],dark,k=20)
ball('Muzzle',(0,-.575,-.256),(.354,.165,.206),muzzle,k=72)
ball('Button nose',(0,-.704,-.146),(.117,.063,.066),palms,shape=lambda x,y,z:(x*(1+.24*z),y,z),k=48)
for s in [-1,1]:
 ball('Nostril',(s*.048,-.761,-.154),(.024,.01,.014),lip,(0,s*.43,0),k=28)
def mouthy(x,z):return -.575-.165*sqrt(max(.01,1-(x/.354)**2-((z+.256)/.206)**2))
pts=[(-.223,-.26),(-.175,-.301),(-.08,-.338),(.026,-.342),(.14,-.307),(.217,-.246)]
stroke('Grin',[(x,mouthy(x,z),z) for x,z in pts],[.005,.012,.013,.014,.012,.004],lip,k=14)
for x,z in [pts[0],pts[-1]]:
 ball('Dimple',(x,mouthy(x,z),z),(.017,.009,.016),palms,k=20)
for i in range(3):
 x=-.18+i*.144
 coat(tube('Quiff',[(x,.033,.489,.141),(x-.033,-.058,.66,.106),(x-.11,-.043,.775+.07*(i==1),.054),(x-.213,.025,.788+.073*(i==1),.001)],copper,k=28),flame,.064,(-1,.22,.35))
headmat=M.Translation((.345,-.348,.211))@Euler((.084,-.2,.454)).to_matrix().to_4x4()@M.Scale(.951,4)
headparts=set(coll.objects)-head_start
pivot=obj('Head • tilt',None);pivot.empty_display_size=.28;pivot.matrix_world=headmat
for o in headparts:o.parent=pivot
# torso
coat(tube('Torso',[(.253,.03,-.162,.154),(.242,.045,-.39,.379),(.204,.054,-.684,.358),(.126,.106,-1.042,.396),(.088,.119,-1.272,.423),(.083,.142,-1.443,.327),(.083,.14,-1.564,.019)],copper,n=8,k=48,squash=.852),fur,.095)
coat(ball('Belly',(.197,-.136,-.897),(.309,.164,.57),light,(.06,.142,.22),k=56),silk,.065)
# tail
tail=[(.027,.291,-1.32,.134),(.22,.46,-1.63,.118),(.665,.443,-1.98,.103),(1.254,.295,-2.117,.089),(1.895,.142,-2.024,.08),(2.385,-.056,-1.69,.077),(2.518,-.184,-1.19,.074),(2.266,-.212,-.835,.076),(1.885,-.229,-.84,.081),(1.739,-.245,-1.122,.084),(1.867,-.255,-1.32,.091),(2.033,-.266,-1.311,.093),(2.098,-.267,-1.231,.047),(2.098,-.267,-1.213,.002)]
def follows(path):
 arr=np.array([x[:3] for x in samples(path,5)])
 tang=np.gradient(arr,axis=0)
 def flow(P,N):
  ix=np.concatenate([((p[:,None,:]-arr)**2).sum(axis=2).argmin(axis=1) for p in np.array_split(P,1+len(P)//2000)])
  return tang[ix]/np.linalg.norm(tang[ix],axis=1)[:,None]
 return flow
coat(tube('Tail',tail,copper,n=9,k=28),fur,.081,follows(tail))
# limb poses
for s in [-1,1]:
 leg=([(-.104,.063,-1.273,.215),(-.307,-.042,-1.23,.223),(-.617,-.233,-1.277,.179),(-.708,-.266,-1.36,.164),(-.681,-.205,-1.51,.139),(-.594,-.168,-1.77,.102),(-.567,-.213,-1.872,.073)] if s<0 else [(.298,.069,-1.296,.211),(.533,-.078,-1.158,.218),(.758,-.241,-.882,.167),(.867,-.297,-.918,.159),(.965,-.279,-1.066,.141),(1.095,-.243,-1.266,.103),(1.145,-.282,-1.355,.068)])
 coat(tube('Bent leg',leg,copper,n=7,k=32),fur,.075,follows(leg))
 ankle=V(leg[-1][:3]);R=Euler((-.21 if s<0 else .29,.28 if s<0 else -.69,s*.44)).to_matrix()
 def ft(x,y,z):return ankle+R@V((x,y,z))
 tube('Sole',[(*ft(*p),r) for p,r in [((0,0,.05),.074),((0,0,-.055),.112),((0,-.094,-.155),.122),((.006*s,-.171,-.204),.068)]],palms,k=26,ref=R@V((1,0,0)),squash=1.19)
 for j in range(4):
  a=(j-1.5)*s*.061;z=-.316+.012*j
  stroke('Toes',[ft(a,-.14,-.164),ft(a*1.14,-.208,-.218),ft(a*1.24,-.242,z+.032),ft(a*1.24,-.223,z),ft(a*1.24,-.201,z-.004)],[.04,.038,.033,.024,.003],palms,k=14)
 stroke('Big toe',[ft(-.068*s,-.078,-.11),ft(-.141*s,-.126,-.135),ft(-.189*s,-.174,-.204),ft(-.177*s,-.172,-.229),ft(-.171*s,-.171,-.236)],[.06,.054,.043,.029,.004],palms)
def branch(x):return 1.547-.112*(x-.2)+.058*(x-.2)**2
def radius(x):return .14-.017*x
for s,x in [(-1,-.883),(1,1.42)]:
 z=branch(x);r=radius(x)
 arm=[( .226+s*.16,.08,-.59,.178),(.245+s*.39,.065+s*.066,-.398+.04*s,.183),(.21+s*.733,.047+s*.056,.037+.033*s,.149),(.207+s*.898,.048+s*.037,.41,.129),(x-s*.162,.05,z-.79,.131),(x-s*.054,.083,z-.437,.098),(x-s*.019,.104,z-.277,.084),(x,.123,z-.217,.064)]
 coat(tube('Reaching arm',arm,copper,n=7,k=32),fur,.069,(s*.16,.01,.99))
 # local branch basis, fingers curl around its cross section
 def hand(a,y,h):return V((x+a,y,branch(x+a)+h))
 stroke('Palm',[hand(-s*.024,.1,-.319),hand(-s*.008,.106,-.194),hand(0,r+.038,-.059),hand(0,r+.037,.029),hand(0,r+.016,.074)],[.068,.09,.098,.089,.064],palms,k=28,ref=(1,0,0),squash=1.56)
 for j in range(4):
  a=(j-1.5)*.081; rr=radius(x+a)
  rank=j if s==1 else 3-j
  reach=([.10,.225,.098,-.17] if s<0 else [.15,.28,.12,-.124])[rank]
  angles=[-.2,.28,.78,1.29,1.73,2.16,2.59,2.93+reach,3.14+reach,3.23+reach]
  def finger(t,offset=.031):
   return hand(a*(.985+.032*sin(t))-.013*s*t+.003*s*sin(t*2+rank),(rr+offset)*cos(t),(rr+offset)*sin(t))
  stroke('Grip | digit '+str(j+1),[finger(t) for t in angles],[.047,.049,.046,.045,.044,.041,.043,.04,.03,.003],palms,k=18)
  t=angles[-3]
  ball('Nail',finger(t,.068),(.025,.009,.031),nail,(t-pi,0,0),k=32)
 stroke('Thumb lock',[hand(-s*.053,.104,-.17),hand(-s*.123,.058,-r-.022),hand(-s*.167,-.043,-r-.027),hand(-s*.162,-.115,-r+.018),hand(-s*.137,-r-.023,-.059),hand(-s*.124,-r-.019,-.042)],[.067,.061,.054,.05,.036,.003],palms,k=20)
 ball('Thumb | nail',hand(-s*.144,-r-.054,-.084),(.027,.009,.031),nail,(.5,-s*.31,.02),k=32)

group('02   /   Mango tree • wood')
def wood(name,stretch):
 m=material(name,'623620',.81)
 n=texture(m,5,[(.2,'261223'),(.43,'582924'),(.59,'723C26'),(.78,'AC6B3E')],.53,.083,stretch)
 n.inputs['Distortion'].default_value=.71
 grain=nd(m,'TexNoise',-780,-296);grain.inputs['Scale'].default_value=21;grain.inputs['Detail'].default_value=3;grain.inputs['Distortion'].default_value=.7
 link(m,n.inputs['Vector'].links[0].from_node,0,grain,0)
 fine=nd(m,'Bump',-465,-416);fine.inputs['Strength'].default_value=.41;fine.inputs['Distance'].default_value=.016
 link(m,grain,0,fine,'Height');link(m,fine,0,bs(m).inputs['Normal'].links[0].from_node,'Normal')
 return m
bark=wood('Bark • trunk',(4.1,4.1,.25))
branchmat=wood('Bark • branch',(.55,4.3,4.3))
trunk=[(-3.45,.5,-3.91,.976),(-3.667,.412,-2.2,.748),(-3.517,.257,-1.153,.617),(-3.395,.231,-.469,.582),(-3.486,.192,.52,.575),(-3.727,.188,1.294,.667),(-3.834,.166,1.822,.641),(-3.741,.21,2.656,.505),(-3.119,.14,3.954,.35)]
tree=tube('Old mango tree',trunk,bark,k=108,n=9,flute=1)
bow=[(-3.95,.195,1.04,.55),(-3.404,.103,1.472,.445),(-2.834,.053,1.837,.303),(-2.287,.01,1.994,.229),(-1.617,0,1.936,.185),(-1.123,0,branch(-1.123),.162)]+[(x,0,branch(x),radius(x)) for x in [-.8,-.4,.1,.6,1,1.4]]+[(1.896,.008,1.502,.101),(2.603,.093,1.607,.085),(3.23,.183,1.82,.065),(3.91,.2,2.041,.032),(4.46,.246,2.22,.001)]
bough=tube('Spring • bearing weight',bow,branchmat,n=7,k=72,flute=.52)
# ridges along the fork and the trunk
ridge=wood('Bark • ridge',(5.7,5.7,.38))
tube('Branch collar',[(-3.56,-.124,-.67,.082),(-3.531,-.282,.202,.134),(-3.45,-.419,.758,.152),(-3.35,-.398,1.163,.151),(-3.179,-.289,1.493,.102),(-2.86,-.18,1.777,.066),(-2.609,-.11,1.913,.001)],ridge,n=9,k=32,flute=.81)
tube('Branch collar',[(-3.542,-.322,.306,.054),(-3.763,-.409,.86,.104),(-3.817,-.476,1.271,.116),(-3.786,-.435,1.733,.117),(-3.61,-.264,2.269,.098),(-3.534,-.053,2.554,.001)],ridge,n=8,k=24,flute=.72)
tube('Spur',[(-3.54,-.033,-2.033,.029),(-3.52,-.19,-1.24,.136),(-3.32,-.254,-.86,.173),(-3.22,-.309,-.459,.2),(-3.17,-.386,-.288,.153),(-3.142,-.453,-.205,.126)],bark,n=7,k=36,flute=.56)
scar=material('Healed bark','341B16',.83)
ball('Knot',(-3.144,-.449,-.202),(.127,.03,.123),scar,(-.88,.1,.23))
path=[]
for i in range(58):
 a=i*.239;r0=.018+.002*i
 path.append((-3.138+r0*cos(a),-.473+r0*.69*sin(a),-.193+r0*.72*sin(a),.012+.00012*i))
tube('Annual rings',path,branchmat,n=2,k=10)
# moss cushions, growing from the actual surface
from mathutils.bvhtree import BVHTree
def bv(o):
 return BVHTree.FromPolygons([v.co for v in o.data.vertices],[f.vertices[:] for f in o.data.polygons])
bb=bv(bough)
# Fit the pads to the fluted cross section. Tiny offset prevents light leaks.
def clearance(v):
 p,n,tri,d=bb.find_nearest(v.co)
 return (v.co-p).dot(n),p,n
for digit in bpy.data.objects:
 if not digit.name.startswith(('Thumb lock','Grip | digit','Nail','Thumb | nail','Palm','Reaching arm')):continue
 if 'nail' in digit.name.lower():
  assert not bb.overlap(bv(digit))
  continue
 verts=digit.data.vertices
 before=min(clearance(v)[0] for v in verts)
 for repeat in range(2):
  for v in verts:
   gap,p,n=clearance(v)
   if gap<.0025:
    v.co=p+n*(-.0005+max(0,gap+.003)**2*.1)
 digit.data.update()
 gaps=np.array([clearance(v)[0] for v in verts])
 print('FIT',digit.name,round(before,5),round(gaps.min(),5),'pad points',sum(gaps<.001),flush=True)
 if digit.name.startswith(('Thumb lock','Grip | digit')):
  assert sum(gaps<.001)>12 and gaps.min()>-.0015
moss=material('Moss • cushion','769013',.9,0,.16)
texture(moss,24,[(.17,'234222'),(.49,'607E17'),(.78,'B8CE27')],.39,.031)
sprout=furmat('Moss • tiny stems',['365004','819A0F','C6D336'])
random.seed(564)
def mossbed(meshob,sites,up):
 treegeo=BVHTree.FromPolygons([v.co for v in meshob.data.vertices],[f.vertices[:] for f in meshob.data.polygons])
 verts=[];faces=[]
 for x,y,z,l,rad in sites:
  for j in range(int(47*l)):
   u=U(-1,1)
   target=V((x+u*l,y+U(-rad,rad)*sqrt(1-u*u),z)) if up else V((x+U(-rad,rad)*sqrt(1-u*u),y,z+u*l))
   p,N,i,d=treegeo.find_nearest(target)
   r=U(.029,.105)*(1-.65*abs(u))
   for a in range(7):
    t=U(0,pi*2);p2=p+V((cos(t),sin(t) if up else 0,0 if up else sin(t)))*U(0,.86*r)
    q,N,i,d=treegeo.find_nearest(p2)
    q-=N*.008
    sz=r*U(.25,.74)
    ix=len(verts);K=9
    for h in range(6):
     phi=pi*(h/5-.5)
     for k in range(K):
      t=k*2*pi/K
      v=V((cos(phi)*cos(t),cos(phi)*sin(t),sin(phi)))
      verts.append(q+sz*(v-.29*N.dot(v)*N))
    faces.extend([tuple(ix+m for m in f) for f in grid(6,K)])
 coat(mesh('Velvet moss',verts,faces,moss),sprout,.018,(.12,-.24,1),.86,.0017)
mossbed(bough,[(-2.792,-.077,2.22,.539,.21),(-2.135,-.077,2.31,.343,.11),(-1.703,-.039,2.22,.182,.071)],True)
mossbed(tree,[(-3.045,-.19,.46,.467,.179),(-3.764,-.347,-.608,.721,.139),(-3.586,-.369,1.894,.436,.156)],False)
random.seed(721)
group('03   /   Mango tree • canopy')
vein=material('Veins • lime','74962C',.54,.09)
stem=material('Stems','697018',.75)
def leafmat(name,colors):
 m=material(name,colors[1],.43)
 texture(m,38,None,.17,.012)
 a=nd(m,'Attribute',-1020,511);a.attribute_name='Blade'
 r=ramp(m,[(0,colors[0]),(.54,colors[1]),(1,colors[2])],-470,500)
 link(m,a,'Fac',r,0);link(m,r,0,bs(m),'Base Color')
 tr=nd(m,'BsdfTranslucent',25,-184);link(m,r,0,tr,0)
 mix=nd(m,'MixShader',340,40);mix.inputs[0].default_value=.32
 link(m,bs(m),0,mix,1);link(m,tr,0,mix,2)
 link(m,mix,0,m.node_tree.nodes.get('Material Output'),'Surface')
 return m
greens=[leafmat('Jade',['032734','096252','45AA67']),leafmat('Viridian',['05383B','228742','8BC838']),leafmat('Young leaves',['325922','79B827','D4DF55']),leafmat('Malachite',['072431','08483E','19704A'])]
def leaf(p,delta,wide,col=1,turn=0,bend=.12,detail=True):
 P=V(p);D=V(delta);L=D.length;axis=D.normalized()
 side=axis.cross(V((0,-1,0))).normalized()
 if side.length<.01:side=V((1,0,0))
 twist=U(-.67,.67);curl=U(-.2,.2);phase=U(0,6)
 def blade(t,u):
  a=turn+twist*(t-.3)
  W=M.Rotation(a,3,axis)@side;N=W.cross(axis)
  fac=sin(pi*t)**.82*(1.13-.29*t)
  mid=P+D*t+V((0,0,bend*L*sin(pi*t)))+side*(curl*L*sin(pi*t))+N*(L*.048*sin(2*pi*t))
  z=wide*fac*(-.46*abs(u)+.062*u**2+.077*u*u*sin(12*t+phase+2*u))
  return mid+N*z+W*wide*fac*u
 n=27;k=13;verts=[];c=[]
 for i in range(n):
  t=i/(n-1)
  for j in range(k):
   u=j*2/(k-1)-1
   verts.append(blade(t,u))
   c.append(.1+.69*t+.15*abs(u)+.084*sin(t*38-abs(u)*3)+.05*u)
 o=mesh('Mango | leaf',verts,grid(n,k,False),greens[col])
 a=o.data.attributes.new('Blade','FLOAT','POINT');a.data.foreach_set('value',np.array(c,dtype='f'))
 if detail:
  tube('Midrib',[(*blade(t,0),.007*L*(1.01-t)) for t in [0,.12,.29,.47,.67,.87,.976]],vein,n=3,k=7)
  for j in range(1,6):
   for s in (-1,1):
    t=.036+.126*j
    tube('Vein',[(*blade(t+.145*u,u*s),L*.0023*(1-u)) for u in (0,.34,.63,.91)],vein,n=2,k=5)
def spray(p,items):
 for x,y,z,w,c,a in items:leaf(p,(x,y,z),w,c,a)
def twig(pts):
 tube('Twig',pts,branchmat,n=5,k=14,flute=.45)
 return pts[-1][:3]
# fruit
fruit=material('Mango • gold','EFA617',.44,.085)
dots=texture(fruit,48,None,.22,.006)
tc=nd(fruit,'TexCoord',-940,500);sep=nd(fruit,'SeparateXYZ',-707,528)
link(fruit,tc,'Generated',sep,0)
grad=ramp(fruit,[(0,'F9B621'),(.34,'FFA20B'),(.65,'FF530D'),(.87,'CC2811'),(1,'812511')],-448,522)
link(fruit,sep,2,grad,0);flecks=ramp(fruit,[(.65,(0,0,0,1)),(.732,(.65,.65,.65,1))],-430,-10);link(fruit,dots,0,flecks,0)
mix=nd(fruit,'MixRGB',-174,434);mix.inputs[2].default_value=rgb('FFDF73')
link(fruit,flecks,0,mix,0);link(fruit,grad,0,mix,1);link(fruit,mix,0,bs(fruit),0)
p=twig([(2.57,.095,1.6,.055),(2.812,.031,1.493,.038),(2.903,-.095,1.324,.024),(2.948,-.13,1.122,.022)])
def mango(x,y,z):return (x*(1+.17*z)-.223*z*z+.145*z,y*(1+.14*z),z)
ball('Sun-ripe mango',(2.99,-.124,.73),(.315,.293,.436),fruit,(.08,.091,.03),shape=mango,k=72)
ball('Calyx',p,(.065,.066,.053),stem)
spray((2.85,.0,1.456),[(-.645,-.22,-.484,.151,2,-.37),(.665,-.22,-.51,.155,1,.14),(-.429,.35,-.647,.158,0,.3)])
twig([(3.07,.155,1.778,.05),(3.32,.21,2.035,.032),(3.42,.151,2.427,.023),(3.68,.22,2.741,.005)])
spray((3.48,.17,2.51),[(-1.03,-.35,-.195,.224,1,.54),(-.831,.04,-.58,.18,2,-.58),(.78,.53,-.442,.194,0,-.2),(.72,-.38,-.021,.204,1,.65)])
spray((4.106,.215,2.119),[(-.568,-.327,-.827,.19,1,.45),(.006,.1,-1.064,.24,0,-.63),(.624,-.48,-.797,.202,1,.3),(.66,.14,.143,.201,2,.34),(-.725,.34,-.447,.152,3,.11)])
spray((3.643,.19,1.96),[(-.292,.397,-.67,.164,3,.58),(.312,.232,-.682,.152,1,-.44)])
# crown framing
twig([(-3.74,.16,2.308,.218),(-3.1,.41,2.704,.157),(-2.534,.34,2.884,.112),(-1.525,.13,2.845,.068),(-.751,-.13,3.152,.038)])
for p in [(-3.13,.4,2.73),(-2.45,.32,2.88),(-1.44,.13,2.84),(-.897,-.1,3.08)]:
 for j in range(6):
  a=-1.43+j*.586
  leaf(p,(sin(a)*U(.8,1.51),U(-.74,.77),-cos(a)*U(.61,1.22)),U(.18,.32),random.choice([0,0,1,2,3]),U(-1.2,1.2))
p=twig([(-3.366,.199,.46,.151),(-3.01,.29,.571,.106),(-2.766,.301,.839,.071),(-2.531,.331,.96,.044),(-2.223,.316,1.084,.006)])
spray(p,[(-.236,-.318,.438,.148,0,.47),(.473,-.224,.253,.124,2,.56),(.71,.06,-.147,.159,1,-.76),(.451,-.39,-.604,.181,0,.51),(.045,.17,-.691,.177,1,-.58)])
spray((-2.77,.3,.838),[(.408,-.595,-.521,.16,0,.22),(-.253,-.265,.65,.164,1,-.37),(-.088,-.417,-.753,.204,3,-.54)])
# low branch, coming towards the lens
twig([(-3.529,.136,-1.536,.205),(-3.4,-.492,-1.759,.145),(-3.05,-1.03,-1.804,.1),(-2.813,-1.576,-1.634,.069),(-2.426,-1.97,-1.547,.026),(-2.293,-2.41,-1.619,.007)])
for p in [(-3.39,-.525,-1.73),(-2.896,-1.52,-1.657),(-2.293,-2.41,-1.619)]:
 for j in range(7):
  a=-2.32+j*.708
  # lay out the foreground sprigs by hand
  if j==0:
   if p[0]<-3:
    spray(p,[(-1,-.19,.57,.27,0,-.85),(-1.1,.3,-.054,.34,1,.65),(-.6,-.43,-.99,.41,3,-.3),(-.29,-.46,.81,.169,0,.8)])
   elif p[0]<-2.5:
    spray(p,[(-.57,-.695,.646,.249,1,-.49),(.135,-.121,.719,.194,1,.27),(.755,.36,.401,.209,2,.71),(-.72,-.52,-.581,.3,0,.14)])
   else:
    spray(p,[(.972,-.47,-.137,.222,0,.55),(.725,-.36,-.88,.317,3,-.3),(-.123,-.43,-1.06,.31,0,-.57),(-.754,-.566,-.933,.281,3,.65),(.746,.133,.267,.155,1,-.39)])
# far left fork
twig([(-3.563,.34,-.984,.335),(-4.079,.36,-.257,.26),(-4.233,.419,.662,.226),(-4.681,.247,1.327,.122),(-4.893,.1,1.838,.02)])
for p in [(-4.414,.33,1.04),(-4.68,.249,1.327),(-3.94,.19,2.24)]:
 for j in range(6):
  leaf(p,(U(-.953,.811),U(-1.21,.83),U(-1.111,.755)),U(.173,.33),random.choice([0,1,3]),U(-1.3,1.3))

group('04   /   Daylight')
world=bpy.data.worlds.new('Blue skylight');world.use_nodes=True;sc.world=world
bg=world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value=rgb('B4D6FF');bg.inputs['Strength'].default_value= .195
def lamp(name,p,target,power,color,size):
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=rgb(color)[:3];d.shape='DISK';d.size=size
 o=obj(name,d);o.location=p;o.rotation_euler=(V(target)-V(p)).to_track_quat('-Z','Y').to_euler()
lamp('Sun through the canopy',(3.4,3.3,1.96),(.25,0,0),3040,'FFD78C',1.2)
lamp('Sky fill',(3.77,-3.3,2.9),(.08,0,0),455,'FFEBC9',2.6)
lamp('Bounce',(-2,-3,-1.5),(0,0,0),155,'CDDBFF',4.4)
sun=bpy.data.lights.new('Raking light','SUN');sun.energy=5.1;sun.angle=.1;sun.color=rgb('FFDF9C')[:3]
obj('Late sun',sun).rotation_euler=V((-.67,-1,-.49)).to_track_quat('-Z','Y').to_euler()
lamp('Edge',(-2.65,2.7,1.58),(0,0,0),835,'FFE8C0',1.9)
sky=material('Painted light','FFFFFF')
t=nd(sky,'TexCoord',-1160,0)
v=nd(sky,'SeparateXYZ',-920,0);link(sky,t,'Generated',v,0)
r=ramp(sky,[(.04,'FFC070'),(.216,'FFDD93'),(.43,'58C3C2'),(.81,'0B5572')])
noise=nd(sky,'TexNoise',-802,-215);link(sky,t,'Generated',noise,0)
noise.inputs['Scale'].default_value=6;noise.inputs['Detail'].default_value=3;noise.inputs['Roughness'].default_value=.53
slope=nd(sky,'Math',-620,-11);slope.operation='MULTIPLY_ADD';slope.inputs[1].default_value=.204;slope.inputs[2].default_value=-.086
link(sky,noise,0,slope,0)
add=nd(sky,'Math',-531,130);add.operation='ADD';link(sky,slope,0,add,0);link(sky,v,'Z',add,1);link(sky,add,0,r,0)
dist=nd(sky,'VectorMath',-577,-342);dist.operation='DISTANCE';dist.inputs[1].default_value=(2.65,7,.48)
link(sky,t,'Object',dist,0)
fade=nd(sky,'MapRange',-325,-295);fade.interpolation_type='SMOOTHERSTEP'
fade.inputs['From Max'].default_value=5.62;fade.inputs['To Min'].default_value=.83;fade.inputs['To Max'].default_value=0
link(sky,dist,'Value',fade,'Value')
glow=nd(sky,'MixRGB',-82,-163);glow.blend_type='ADD';glow.inputs[2].default_value=(1.62,.86,.31,1)
link(sky,fade,0,glow,0);link(sky,r,0,glow,1)
em=nd(sky,'Emission',-90,50);em.inputs[1].default_value=1.17;link(sky,glow,0,em,0)
link(sky,em,0,sky.node_tree.nodes.get('Material Output'),'Surface')
o=mesh('Sky',[(-11,7,-5.4),(11,7,-5.4),(11,7,5.4),(-11,7,5.4)],[(0,1,2,3)],sky)
o.visible_shadow=False;o.visible_diffuse=False;o.visible_glossy=False
cam=bpy.data.cameras.new('Portrait • 70mm');c=obj('Camera',cam);sc.camera=c
c.location=(.68,-17.98,-.28);c.rotation_euler=(V((0,0,0))-c.location).to_track_quat('-Z','Y').to_euler()
cam.lens=70.5
cam.dof.use_dof=True;cam.dof.focus_distance=17.53;cam.dof.aperture_fstop=1.05
cam.dof.aperture_blades=9
group('05   /   Coat • combed fibers')
bpy.context.view_layer.update()
groom()
# Grips remain editable as two independent groups. Center each pivot on the wood.
hand_parts=('Grip | digit','Nail','Thumb lock','Thumb | nail','Palm')
for x,side in [(-.883,'L'),(1.42,'R')]:
 handle=obj('Grip.'+side,None);handle.location=(x,0,branch(x));handle.empty_display_size=.16
 handle.empty_display_type='CIRCLE';handle.rotation_euler.y=pi/2
 bpy.context.view_layer.update()
 fingers=[o for o in monkey.objects if o.name.startswith(hand_parts) and (o.data.vertices[0].co.x*x>0)]
 for o in fingers:
  o.parent=handle;o.matrix_parent_inverse=handle.matrix_world.inverted()
  if 'nail' in o.name.lower():
   hits=[p.name for p in fingers if p.name.startswith(('Grip | digit','Thumb lock')) and bv(o).overlap(bv(p))]
   print('NAIL CHECK',side,o.name,hits,flush=True)
  if o.name.startswith('Grip | digit'):
   print('PALM CHECK',side,o.name,any(bv(o).overlap(bv(p)) for p in fingers if p.name.startswith('Palm')),flush=True)
bpy.context.view_layer.update()
if mode.startswith('v2-grip'):
 sc.render.resolution_percentage=240
 sc.render.use_border=True;sc.render.use_crop_to_border=True
 sc.render.border_min_x=.345;sc.render.border_max_x=.707
 sc.render.border_min_y=.714;sc.render.border_max_y=.917
 sc.cycles.samples=20;sc.cycles.adaptive_threshold=.033
sc.render.filepath=os.path.join(root,'Dalda-v2.png' if final else mode+'.png')
if final:
 bpy.context.preferences.filepaths.save_version=0
 for area in bpy.context.screen.areas:
  if area.type=='VIEW_3D':
   sp=area.spaces.active;sp.region_3d.view_perspective='CAMERA';sp.overlay.show_overlays=False
   sp.shading.color_type='MATERIAL';sp.shading.light='STUDIO'
 with open(__file__,'r',encoding='utf-8-sig') as src:bpy.data.texts.new('Dal-v2.py').write(src.read())
 sc.render.filepath='//Dalda-v2.png'
 bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'Dalda-v2.blend'),compress=True)
 sc.render.filepath=os.path.join(root,'Dalda-v2.png')
bpy.ops.render.render(write_still=True)
