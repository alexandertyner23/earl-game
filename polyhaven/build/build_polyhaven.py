# Run: python3 polyhaven/build/build_polyhaven.py
# Builds polyhaven/index.html from the main game's index.html, with Poly Haven textures, models and sky lighting,
# and unique NPC designs (build/npcs.js). Never edit polyhaven/index.html by hand: rerun this after main-game updates.
import os
HERE=os.path.dirname(os.path.abspath(__file__))
src=os.path.join(HERE,'..','..','index.html')
dst=os.path.join(HERE,'..','index.html')
s=open(src).read()
NAMES=['aerial_grass_rock','rocks_ground_02','coast_sand_01','snow_02','brown_mud_leaves_01','aerial_rocks_04','moon_dusted_01','concrete_tiles_02','rock_face_03','wooden_planks','metal_plate','clay_roof_tiles_02','bark_brown_02','castle_wall_slates']
MODEL_TEX=['boulder_01','namaqualand_boulder_02','rock_moss_set_02','dead_tree_trunk_02']
IMGS=[("%s_%s"%(n,k),"tex/%s_%s.jpg"%(n,k)) for n in NAMES for k in ('diff','nor')]+[("%s_%s"%(n,k),"mdl/%s_%s.jpg"%(n,k)) for n in MODEL_TEX for k in ('diff','nor')]
LIST=','.join("['%s','%s']"%x for x in IMGS)
MODELS=','.join("'%s'"%m for m in ['rockA','rockB','rockC','log'])
HELP=r"""/* Poly Haven textures (CC0, polyhaven.com) */
const PHC={};
function phMap(name,o){o=o||{};const sat=o.sat??.25,mean=o.mean??.8,con=o.con??1.2,rep=o.rep||1,nf=o.noflip?1:0,key=name+'|'+sat+'|'+mean+'|'+con+'|'+nf;let t=PHC[key];
  if(!t){const im=PHIMG[name+'_diff'];if(!im)return null;const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
    const d=g.getImageData(0,0,c.width,c.height),a=d.data;let sum=0;for(let i=0;i<a.length;i+=4)sum+=.3*a[i]+.59*a[i+1]+.11*a[i+2];const m=sum/(a.length/4)/255;
    for(let i=0;i<a.length;i+=4){const L=(.3*a[i]+.59*a[i+1]+.11*a[i+2])/255;for(let k=0;k<3;k++){let v=a[i+k]/255;v=L+(v-L)*sat;v=(v-m)*con+mean;a[i+k]=v<0?0:v>1?255:v*255}}
    g.putImageData(d,0,0);t=new THREE.CanvasTexture(c);if(nf)t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());PHC[key]=t}
  if(rep===1)return t;const k2=key+'|r'+rep;if(!PHC[k2]){const t2=t.clone();t2.needsUpdate=true;t2.repeat.set(rep,rep);PHC[k2]=t2}return PHC[k2]}
function phNor(name,rep,noflip){rep=rep||1;const key='n|'+name+'|'+rep+'|'+(noflip?1:0);if(PHC[key])return PHC[key];const im=PHIMG[name+'_nor'];if(!im)return null;
  const t=new THREE.Texture(im);if(noflip)t.flipY=false;t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());PHC[key]=t;return t}
function phSkin(m,o){if(o.map||o.emissive||o.transparent||o.vertexColors||o.normalMap||!PHIMG.rock_face_03_diff)return m;const h={};m.color.getHSL(h);
  if(o.flatShading){m.map=phMap('rock_face_03',{sat:.3,mean:.85,con:1.35});m.normalMap=phNor('rock_face_03')}
  else if(m.metalness>=.5){m.normalMap=phNor('metal_plate');m.normalScale.set(.6,.6);m.roughnessMap=null}
  else if(h.h>.03&&h.h<.12&&h.s>.2&&h.l<.3){m.map=phMap('bark_brown_02',{sat:.3,mean:.9,con:1.35});m.normalMap=phNor('bark_brown_02')}
  return m}
"""
PRELOAD=r"""  $('#ltxt').textContent='Loading Poly Haven textures and models…';
  await Promise.race([Promise.all([
    ...PH_LIST.map(([k,u])=>new Promise(r=>{const im=new Image();im.onload=()=>{PHIMG[k]=im;r()};im.onerror=()=>r();im.src=u})),
    new Promise(r=>{const sc=document.createElement('script');sc.src='mdl/data.js';sc.onerror=()=>r();sc.onload=()=>{try{const D=window.PH_DATA||{},ab=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer};
      for(const k of PH_MODELS)if(D[k])PHMDL[k]=ab(D[k]);
      if(D.sky&&THREE.RGBELoader){const L=new THREE.RGBELoader().setDataType(THREE.FloatType),x=L.parse(ab(D.sky));if(x&&x.data)PHHDR={image:{width:x.width,height:x.height,data:x.data},flipY:true}}}catch(e){console.warn('Poly Haven data',e)}r()};document.head.appendChild(sc)})
  ]),new Promise(r=>setTimeout(r,25000))]);
  $('#ltxt').textContent='Building Zorblax Minor…';"""
EXTRA=open(os.path.join(HERE,'npcs.js')).read()+open(os.path.join(HERE,'models.js')).read()
E=[
("<title>Earl: Galactic Conquest</title>","<title>Earl: Galactic Conquest (Poly Haven look)</title>"),
("UnrealBloomPass.js',0]];","UnrealBloomPass.js',0],['https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/RGBELoader.js',0]];"),
("(async()=>{","const PHIMG={},PHMDL={},PH_LIST=["+LIST+"],PH_MODELS=["+MODELS+"];let PHHDR=null;\n(async()=>{"),
("  $('#ltxt').textContent='Building Zorblax Minor…';",PRELOAD),
("renderer.shadowMap.enabled=true;","renderer.shadowMap.enabled=true;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;"),
("const M=(color,o={})=>new THREE.MeshStandardMaterial(Object.assign({color,roughness:.6,metalness:0},o));",
 HELP+"const M=(color,o={})=>phSkin(new THREE.MeshStandardMaterial(Object.assign({color,roughness:.6,metalness:0},o)),o);"),
# ground: real colours show through, finer detail
("function groundTex(pi){",
 "const PH_GROUND=['aerial_grass_rock','rocks_ground_02','coast_sand_01','snow_02','brown_mud_leaves_01','aerial_rocks_04','moon_dusted_01','concrete_tiles_02',null];\nfunction groundTex(pi){const n=PH_GROUND[pi],t=n&&phMap(n,{sat:.75,mean:.85,con:1.35,rep:85});return t||groundTex0(pi)}\nfunction groundNorm(pi){const n=PH_GROUND[pi],t=n&&phNor(n,85);return t?{normalMap:t,normalScale:new THREE.Vector2(1.6,1.6)}:{bumpMap:groundTex0(pi),bumpScale:.35}}\nfunction groundTex0(pi){"),
("map:groundTex(pi),bumpMap:groundTex(pi),bumpScale:.35}","map:groundTex(pi),...groundNorm(pi)}"),
("cols.set([c.r*sp*1.15,c.g*sp*1.15,c.b*sp*1.15],i*3)","{const q=PH_GROUND[pi]?.3:0;cols.set([lerp(c.r*sp*1.15,1,q),lerp(c.g*sp*1.15,1,q),lerp(c.b*sp*1.15,1,q)],i*3)}"),
# wood, roofs, walls, ruins
("const plankTex=canTex(","let plankTex=canTex("),
("plankTex.wrapS=plankTex.wrapT=THREE.RepeatWrapping;","plankTex.wrapS=plankTex.wrapT=THREE.RepeatWrapping;{const t=phMap('wooden_planks',{sat:.35,mean:.85,con:1.25});if(t)plankTex=t}"),
("mesh(cone(2.7,2.2,14),M(roofC,{roughness:.7})","mesh(cone(2.7,2.2,14),M(roofC,{roughness:.7,map:phMap('clay_roof_tiles_02',{sat:.15,mean:.9,con:1.3,rep:2}),normalMap:phNor('clay_roof_tiles_02',2)})"),
("const wall=M(0xeadfca,{roughness:.85});","const wall=M(0xeadfca,{roughness:.9,map:phMap('rock_face_03',{sat:0,mean:.92,con:.55,rep:2}),normalMap:phNor('castle_wall_slates',2)});"),
("const st=M(0x8a8478,{roughness:.95,flatShading:true}),dk=M(0x5a564e,{roughness:.95,flatShading:true});",
 "const st=M(0x8a8478,{roughness:.95,map:phMap('castle_wall_slates',{sat:.2,mean:.85,con:1.3,rep:3}),normalMap:phNor('castle_wall_slates',3)}),dk=M(0x5a564e,{roughness:.95,map:phMap('castle_wall_slates',{sat:.2,mean:.85,con:1.3}),normalMap:phNor('castle_wall_slates')});"),
# scanned rocks and logs, real sky lighting
(" rock:()=>({n:130,s:[.4,2.6],tilt:.6,sy:1,y:-.2,col:[.85,.95],parts:[P(rockGeo(T.seed),",
 " rock:()=>({n:130,s:[.4,2.6],tilt:PHMDL.rockA?.12:.6,sy:1,y:-.2,col:[.85,.95],parts:phRockParts()||[P(rockGeo(T.seed),"),
("PLANETS.forEach(P=>{if(P.bossHp)P.bossHp=Math.round(P.bossHp*1.75/10)*10});","PLANETS.forEach(P=>{if(P.bossHp)P.bossHp=Math.round(P.bossHp*1.75/10)*10});[0,1,4].forEach(i=>PLANETS[i].decor.push('log'));"),
("function makeEnv(){","function makeEnv(){if(phEnv())return;"),
# unique NPCs
("function makeNpc(i){","function makeNpc0(i){"),
("function makeFolk(col,rng){","function makeFolk0(col,rng){"),
("function placeCrystal(",EXTRA+"\nfunction placeCrystal("),
("U.bang.position.y=2.75+Math.sin(t*3)*.12;U.bang.rotation.y=t*2}","U.bang.position.y=(U.by||2.75)+Math.sin(t*3)*.12;U.bang.rotation.y=t*2;if(U.anim)U.anim(t)}"),
("g.position.y=height(g.position.x,g.position.z)+(f.idle>0?0:Math.abs(Math.sin(t*7+f.ph))*.12);","g.position.y=height(g.position.x,g.position.z)+(f.idle>0?0:Math.abs(Math.sin(t*7+f.ph))*.12);if(g.userData.anim)g.userData.anim(t+f.ph);"),
("Version '+GAME_VERSION","Version '+GAME_VERSION+' · Poly Haven look'"),
]
for o,n in E:
  c=s.count(o);assert c==1,(c,o[:70]);s=s.replace(o,n)
open(dst,'w').write(s);print('built',len(E))
