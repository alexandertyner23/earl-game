# Run: python3 polyhaven/build_polyhaven.py  -- builds polyhaven/index.html from the main game, swapping in Poly Haven textures.
import os
HERE=os.path.dirname(os.path.abspath(__file__))
src=os.path.join(HERE,'..','index.html')
dst=os.path.join(HERE,'index.html')
s=open(src).read()
NAMES=['aerial_grass_rock','rocks_ground_02','coast_sand_01','snow_02','brown_mud_leaves_01','aerial_rocks_04','moon_dusted_01','concrete_tiles_02','rock_face_03','wooden_planks','metal_plate','clay_roof_tiles_02','bark_brown_02','castle_wall_slates']
LIST=','.join("'%s_%s'"%(n,k) for n in NAMES for k in ('diff','nor'))
HELP=r"""/* Poly Haven textures (CC0, polyhaven.com) */
const PHC={};
function phMap(name,o){o=o||{};const sat=o.sat??.25,mean=o.mean??.8,con=o.con??1.2,rep=o.rep||1,key=name+'|'+sat+'|'+mean+'|'+con;let t=PHC[key];
  if(!t){const im=PHIMG[name+'_diff'];if(!im)return null;const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
    const d=g.getImageData(0,0,c.width,c.height),a=d.data;let sum=0;for(let i=0;i<a.length;i+=4)sum+=.3*a[i]+.59*a[i+1]+.11*a[i+2];const m=sum/(a.length/4)/255;
    for(let i=0;i<a.length;i+=4){const L=(.3*a[i]+.59*a[i+1]+.11*a[i+2])/255;for(let k=0;k<3;k++){let v=a[i+k]/255;v=L+(v-L)*sat;v=(v-m)*con+mean;a[i+k]=v<0?0:v>1?255:v*255}}
    g.putImageData(d,0,0);t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());PHC[key]=t}
  if(rep===1)return t;const k2=key+'|r'+rep;if(!PHC[k2]){const t2=t.clone();t2.needsUpdate=true;t2.repeat.set(rep,rep);PHC[k2]=t2}return PHC[k2]}
function phNor(name,rep){rep=rep||1;const key='n|'+name+'|'+rep;if(PHC[key])return PHC[key];const im=PHIMG[name+'_nor'];if(!im)return null;
  const t=new THREE.Texture(im);t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());PHC[key]=t;return t}
function phSkin(m,o){if(o.map||o.emissive||o.transparent||o.vertexColors||o.normalMap||!PHIMG.rock_face_03_diff)return m;const h={};m.color.getHSL(h);
  if(o.flatShading){m.map=phMap('rock_face_03',{sat:.1,mean:.85,con:1.35});m.normalMap=phNor('rock_face_03')}
  else if(m.metalness>=.5){m.normalMap=phNor('metal_plate');m.normalScale.set(.6,.6)}
  else if(h.h>.03&&h.h<.12&&h.s>.2&&h.l<.3){m.map=phMap('bark_brown_02',{sat:.1,mean:.9,con:1.35});m.normalMap=phNor('bark_brown_02')}
  return m}
"""
E=[
("<title>Earl: Galactic Conquest</title>","<title>Earl: Galactic Conquest (Poly Haven look)</title>"),
("(async()=>{","const PHIMG={},PH_LIST=["+LIST+"];\n(async()=>{"),
("  $('#ltxt').textContent='Building Zorblax Minor…';",
 "  $('#ltxt').textContent='Loading Poly Haven textures…';\n  await Promise.race([Promise.all(PH_LIST.map(n=>new Promise(r=>{const im=new Image();im.onload=()=>{PHIMG[n]=im;r()};im.onerror=()=>r();im.src='tex/'+n+'.jpg'}))),new Promise(r=>setTimeout(r,20000))]);\n  $('#ltxt').textContent='Building Zorblax Minor…';"),
("const M=(color,o={})=>new THREE.MeshStandardMaterial(Object.assign({color,roughness:.6,metalness:0},o));",
 HELP+"const M=(color,o={})=>phSkin(new THREE.MeshStandardMaterial(Object.assign({color,roughness:.6,metalness:0},o)),o);"),
("function groundTex(pi){",
 "const PH_GROUND=['aerial_grass_rock','rocks_ground_02','coast_sand_01','snow_02','brown_mud_leaves_01','aerial_rocks_04','moon_dusted_01','concrete_tiles_02',null];\nfunction groundTex(pi){const n=PH_GROUND[pi],t=n&&phMap(n,{sat:.35,mean:.82,con:1.3,rep:55});return t||groundTex0(pi)}\nfunction groundNorm(pi){const n=PH_GROUND[pi],t=n&&phNor(n,55);return t?{normalMap:t,normalScale:new THREE.Vector2(1.4,1.4)}:{bumpMap:groundTex0(pi),bumpScale:.35}}\nfunction groundTex0(pi){"),
("map:groundTex(pi),bumpMap:groundTex(pi),bumpScale:.35}","map:groundTex(pi),...groundNorm(pi)}"),
("const plankTex=canTex(","let plankTex=canTex("),
("plankTex.wrapS=plankTex.wrapT=THREE.RepeatWrapping;","plankTex.wrapS=plankTex.wrapT=THREE.RepeatWrapping;{const t=phMap('wooden_planks',{sat:.15,mean:.85,con:1.25});if(t)plankTex=t}"),
("mesh(cone(2.7,2.2,14),M(roofC,{roughness:.7})","mesh(cone(2.7,2.2,14),M(roofC,{roughness:.7,map:phMap('clay_roof_tiles_02',{sat:.1,mean:.9,con:1.3,rep:2}),normalMap:phNor('clay_roof_tiles_02',2)})"),
("const st=M(0x8a8478,{roughness:.95,flatShading:true}),dk=M(0x5a564e,{roughness:.95,flatShading:true});",
 "const st=M(0x8a8478,{roughness:.95,map:phMap('castle_wall_slates',{sat:.1,mean:.85,con:1.3,rep:3}),normalMap:phNor('castle_wall_slates',3)}),dk=M(0x5a564e,{roughness:.95,map:phMap('castle_wall_slates',{sat:.1,mean:.85,con:1.3}),normalMap:phNor('castle_wall_slates')});"),
("Version '+GAME_VERSION","Version '+GAME_VERSION+' · Poly Haven look'"),
]
for o,n in E:
  c=s.count(o);assert c==1,(c,o[:70]);s=s.replace(o,n)
open(dst,'w').write(s);print('built',len(E))
