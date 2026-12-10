
/* Poly Haven look: every named character gets their own body, and villagers are mixed from many parts */
function npcEyes(H,mat,y,z,sp,r){r=r||.13;const W_=M(0xffffff,{roughness:.2});for(const s of[-1,1]){mesh(sph(r,12,10),W_,s*sp,y,z,H);mesh(sph(r*.5,8,6),mat||EM.black,s*sp,y,z+r*.8,H)}}
function npcSmile(H,y,z,r){mesh(tor(r||.1,.022,6,12,Math.PI),EM.black,0,y,z,H).rotation.z=Math.PI}
function npcBang(g,y){const bang=new THREE.Group();bang.position.y=y;g.add(bang);mesh(cyl(.09,.05,.45,8),G(0xffd070,2.6),0,.32,0,bang);mesh(sph(.08,8,6),G(0xffd070,2.6),0,0,0,bang);return bang}
function makeNpc(i){const N=NPCS[i],g=new THREE.Group(),skin=M(N.c,{roughness:.45,emissive:N.c,emissiveIntensity:.15}),hat=M(N.h,{roughness:.6}),H=new THREE.Group();g.add(H);let by=2.75,anim=null;
  const gold=M(0xe0b050,{metalness:.85,roughness:.3}),dark=M(0x2a2a30,{roughness:.6}),wood=M(0x7a4a28,{roughness:.8});
  if(i===0){// Granny Snorf: plump, glasses, hair bun, shawl, cane and knitting
    mesh(lathe([[0,0],[.62,.05],[.72,.45],[.6,.95],[.35,1.2],[0,1.25]],24),skin,0,0,0,g);mesh(lathe([[.66,.55],[.74,.8],[.52,1.12],[.3,1.22]],20),hat,0,0,0,g);
    H.position.y=1.3;mesh(sph(.46,20,14),skin,0,.28,0,H);mesh(sph(.24,14,10),M(0xe8e8f0,{roughness:.9}),0,.78,-.12,H);mesh(sph(.36,14,10),M(0xe8e8f0,{roughness:.9}),0,.5,-.05,H).scale.set(1.25,.6,1.1);
    npcEyes(H,null,.36,.36,.17,.1);for(const s of[-1,1])mesh(tor(.13,.018,6,16),gold,s*.17,.36,.47,H);mesh(cyl(.012,.012,.12,4),gold,0,.37,.47,H).rotation.z=Math.PI/2;npcSmile(H,.14,.42,.08);
    mesh(sph(.12,10,8),skin,0,.24,.46,H);
    const c=mesh(cyl(.035,.035,1.5,6),wood,.75,.75,.2,g);mesh(tor(.1,.035,6,10,Math.PI),wood,.65,1.5,.2,g);
    const yarn=mesh(sph(.16,12,10),M(0xff5a8a,{roughness:.95}),-.55,.75,.45,g);mesh(cyl(.015,.015,.6,4),M(0xd0d0d8,{metalness:.6}),-.45,.85,.5,g).rotation.z=.8;
    anim=t=>{yarn.rotation.y=t*2}}
  else if(i===1){// Twinkle: a slim moth fairy with flapping wings, antennae and a wand
    mesh(lathe([[0,0],[.22,.1],[.32,.6],[.26,1.1],[.16,1.3],[0,1.35]],20),skin,0,0,0,g);mesh(cone(.45,.7,16),hat,0,.35,0,g);
    H.position.y=1.4;mesh(sph(.36,18,14),skin,0,.25,0,H);npcEyes(H,M(0x6a1aa8),.3,.28,.14,.13);npcSmile(H,.1,.32,.07);
    for(const s of[-1,1]){const a=mesh(cyl(.015,.015,.6,4),dark,s*.15,.75,0,H);a.rotation.z=-s*.35;mesh(sph(.06,8,6),G(0xffe0ff,2.5),s*.27,1.03,0,H)}
    const wm=new THREE.MeshStandardMaterial({color:N.h,emissive:N.c,emissiveIntensity:.6,transparent:true,opacity:.8,side:THREE.DoubleSide,roughness:.3}),wings=[];
    for(const s of[-1,1]){const w=new THREE.Group();w.position.set(s*.12,1.05,-.18);g.add(w);const up=mesh(new THREE.CircleGeometry(.6,20),wm,s*.55,.25,0,w);up.scale.set(1,.75,1);const lo=mesh(new THREE.CircleGeometry(.38,16),wm,s*.4,-.35,0,w);mesh(sph(.08,8,6),G(0xffe060,2),s*.6,.3,.01,w);wings.push([w,s])}
    const wand=new THREE.Group();wand.position.set(.42,.9,.25);g.add(wand);mesh(cyl(.02,.02,.6,5),gold,0,.3,0,wand);mesh(new THREE.OctahedronGeometry(.11),G(0xfff0a0,3),0,.65,0,wand);
    by=3.1;anim=t=>{for(const[w,s]of wings)w.rotation.y=s*(.4+Math.sin(t*9)*.45);wand.rotation.z=Math.sin(t*2)*.3}}
  else if(i===2){// Sheriff Dusty: tall and lanky, wide hat, moustache, star badge, poncho and boots
    for(const s of[-1,1]){mesh(cyl(.1,.09,.9,8),M(0x4a3a6a),s*.18,.45,0,g);mesh(new THREE.BoxGeometry(.24,.2,.38),M(0x5a3018,{roughness:.5}),s*.18,.1,.06,g)}
    mesh(lathe([[0,.85],[.34,.9],[.4,1.4],[.3,1.85],[0,1.9]],18),skin,0,0,0,g);mesh(cone(.75,.9,6),M(0xc84a2a,{roughness:.9}),0,1.45,0,g);
    mesh(new THREE.OctahedronGeometry(.11),gold,.18,1.5,.5,g).scale.set(1,1,.3);
    H.position.y=1.9;mesh(sph(.38,18,14),skin,0,.28,0,H);npcEyes(H,null,.36,.3,.14,.1);
    for(const s of[-1,1])mesh(cone(.07,.34,6),M(0x3a2010),s*.15,.16,.36,H).rotation.z=s*Math.PI/2.3;
    mesh(cyl(.75,.75,.06,22),hat,0,.62,0,H);mesh(cyl(.32,.38,.42,16),hat,0,.84,0,H);mesh(tor(.36,.03,6,18),M(0xe0a050),0,.66,0,H).rotation.x=Math.PI/2;by=3.2}
  else if(i===3){// Chef Brrr: a furry snow yeti in a chef's hat with an apron and ladle
    const fur=M(0xf4f8ff,{roughness:.95,map:furTex});mesh(sph(.72,20,16),fur,0,.75,0,g).scale.set(1,1.05,.9);
    mesh(new THREE.CylinderGeometry(.55,.62,.8,18,1,true,-1,2),M(0xffffff,{roughness:.7,side:THREE.DoubleSide}),0,.7,.12,g);
    for(const s of[-1,1]){mesh(sph(.2,12,10),fur,s*.72,.85,.1,g);mesh(cone(.07,.18,6),M(0x9adfff),s*.25,.05,.45,g).rotation.x=Math.PI/2}
    H.position.y=1.45;mesh(sph(.42,18,14),fur,0,.25,0,H);mesh(sph(.28,14,10),skin,0,.22,.22,H).scale.set(1,.9,.6);npcEyes(H,M(0x1a4a8a),.32,.4,.13,.09);npcSmile(H,.12,.4,.09);
    for(const s of[-1,1])mesh(cone(.06,.22,6),M(0xffffff,{roughness:.3}),s*.1,.02,.42,H).rotation.x=Math.PI;
    mesh(cyl(.3,.26,.4,16),M(0xffffff,{roughness:.8}),0,.72,0,H);mesh(sph(.38,16,10),M(0xffffff,{roughness:.8}),0,.98,0,H).scale.set(1,.6,1);
    const ladle=new THREE.Group();ladle.position.set(.75,.95,.3);g.add(ladle);mesh(cyl(.025,.025,.8,5),M(0xc0c8d0,{metalness:.8,roughness:.3}),0,.2,0,ladle);mesh(new THREE.SphereGeometry(.14,12,8,0,TAU,Math.PI/2,Math.PI/2),M(0xc0c8d0,{metalness:.8,roughness:.3,side:THREE.DoubleSide}),0,-.25,0,ladle);
    by=3;anim=t=>{ladle.rotation.x=Math.sin(t*3)*.5}}
  else if(i===4){// Mama Sludge: a wobbly see-through slime with a headscarf and a bubbling stew pot
    const goo=new THREE.MeshStandardMaterial({color:N.c,emissive:N.c,emissiveIntensity:.25,transparent:true,opacity:.75,roughness:.1,metalness:.1});
    const body=mesh(lathe([[0,0],[.9,.05],[.85,.4],[.6,.9],[.3,1.15],[0,1.2]],24),goo,0,0,0,g);for(let k=0;k<5;k++)mesh(sph(.08+k*.02,8,6),G(0xffffaa,.6),Math.cos(k*1.3)*.4,.3+k*.12,Math.sin(k*1.3)*.3,g);
    H.position.y=.95;npcEyes(H,null,.25,.42,.2,.15);npcSmile(H,.02,.5,.13);mesh(new THREE.SphereGeometry(.5,18,10,0,TAU,0,Math.PI/2.2),hat,0,.25,-.05,H);mesh(cone(.12,.3,6),hat,0,.35,-.52,H).rotation.x=-1.2;
    const pot=new THREE.Group();pot.position.set(.95,0,.55);g.add(pot);mesh(lathe([[0,0],[.35,.02],[.42,.3],[.38,.5]],16),M(0x2a2a30,{metalness:.6,roughness:.4,side:THREE.DoubleSide}),0,0,0,pot);mesh(cyl(.36,.36,.04,16),G(0x8aff5a,1.2),0,.45,0,pot);
    const bub=[0,1,2].map(k=>mesh(sph(.06,8,6),G(0xc8ff8a,1.5),Math.cos(k*2)*.15,.5,Math.sin(k*2)*.15,pot));
    by=2.2;anim=t=>{body.scale.set(1+Math.sin(t*3)*.04,1-Math.sin(t*3)*.05,1+Math.sin(t*3)*.04);bub.forEach((b,k)=>{b.position.y=.48+((t*.6+k/3)%1)*.35;b.scale.setScalar(1-((t*.6+k/3)%1))})}}
  else if(i===5){// Smithy Cinder: a stocky iron robot with a furnace belly, goggles, apron and hammer
    const iron=M(0x7a808e,{metalness:.55,roughness:.4});mesh(new THREE.BoxGeometry(1.15,1,.8),iron,0,.95,0,g);
    const fire=mesh(cyl(.25,.25,.05,16),G(0xff6a20,2.6),0,.95,.41,g);fire.rotation.x=Math.PI/2;mesh(tor(.28,.04,6,16),dark,0,.95,.42,g);
    mesh(new THREE.BoxGeometry(.9,.9,.05),M(0x6a3a1a,{roughness:.8}),0,.55,.43,g);
    for(const s of[-1,1]){mesh(cyl(.17,.2,.5,10),iron,s*.3,.25,0,g);mesh(sph(.24,12,10),iron,s*.72,1.2,0,g);mesh(cyl(.11,.11,.6,8),iron,s*.78,.85,0,g)}
    H.position.y=1.45;mesh(new THREE.BoxGeometry(.7,.55,.6),skin,0,.25,0,H);for(const s of[-1,1]){mesh(cyl(.13,.13,.1,14),M(0x1a1a20,{metalness:.6}),s*.17,.32,.3,H).rotation.x=Math.PI/2;mesh(cyl(.09,.09,.02,14),G(0xffa040,1.8),s*.17,.32,.36,H).rotation.x=Math.PI/2}
    mesh(new THREE.BoxGeometry(.75,.06,.04),dark,0,.32,.31,H);mesh(new THREE.BoxGeometry(.3,.06,.05),dark,0,.1,.31,H);
    mesh(cyl(.08,.1,.5,8),dark,.2,.75,-.1,H);const smoke=mesh(sph(.12,8,6),M(0x888888,{transparent:true,opacity:.5}),.2,1.05,-.1,H);
    const ham=new THREE.Group();ham.position.set(.85,.65,.25);g.add(ham);mesh(cyl(.04,.04,.8,6),wood,0,0,0,ham);mesh(new THREE.BoxGeometry(.4,.22,.22),M(0x3a3a40,{metalness:.8,roughness:.3}),0,.4,0,ham);
    by=2.8;anim=t=>{fire.material.emissiveIntensity=2+Math.sin(t*7)*.6;smoke.position.y=1.05+(t*.5%1)*.6;smoke.material.opacity=.5*(1-(t*.5%1));ham.rotation.x=Math.max(0,Math.sin(t*1.5))*-1}}
  else if(i===6){// Professor Hum: a big brain in a glass dome on a hover base, with a monocle and an orbiting atom
    const base=new THREE.Group();g.add(base);mesh(cyl(.6,.4,.35,20),M(0x8a90a4,{metalness:.85,roughness:.3}),0,.55,0,base);mesh(cyl(.32,.32,.04,20),G(0x3affea,2.2),0,.36,0,base);
    for(let k=0;k<5;k++){const tt=mesh(cyl(.05,.02,.55,6),skin,Math.cos(k*1.25)*.35,.15,Math.sin(k*1.25)*.35,base);tt.rotation.z=Math.cos(k*1.25)*.3;tt.rotation.x=-Math.sin(k*1.25)*.3}
    H.position.y=.75;const br=mesh(sph(.48,20,14),M(0xff9ad0,{roughness:.6,emissive:0x8a2a6a,emissiveIntensity:.25}),0,.42,0,H);br.scale.set(1,.85,1.1);
    for(let k=0;k<4;k++)mesh(tor(.3,.035,6,14,Math.PI),M(0xd07aa8,{roughness:.7}),0,.45+k*.02,-.2+k*.14,H).rotation.y=Math.PI/2;
    mesh(new THREE.SphereGeometry(.62,22,14,0,TAU,0,Math.PI/1.7),new THREE.MeshStandardMaterial({color:0xcff8ff,transparent:true,opacity:.22,roughness:.05,metalness:.2}),0,.1,0,H);
    npcEyes(H,null,.32,.48,.15,.11);mesh(tor(.13,.02,6,16),gold,.15,.32,.6,H);
    const atom=new THREE.Group();atom.position.y=1.65;g.add(atom);mesh(sph(.07,8,6),G(0xff4aa0,2),0,0,0,atom);for(let k=0;k<3;k++){const o=mesh(tor(.28,.01,4,24),G(0x3affea,1.5),0,0,0,atom);o.rotation.set(k*1.05,k*.6,0)}const el=mesh(sph(.04,6,4),G(0xffffff,3),.28,0,0,atom);
    by=2.3;anim=t=>{base.position.y=Math.sin(t*2)*.08;H.position.y=.75+Math.sin(t*2)*.08;atom.rotation.y=t*2;atom.rotation.x=t*1.3;el.position.set(Math.cos(t*6)*.28,Math.sin(t*6)*.28,0)}}
  else if(i===7){// Lady Vexa: a tall Kesh noble in a gown with a high collar, tiara and a fan
    mesh(lathe([[0,0],[.85,.02],[.6,.5],[.32,1.1],[.28,1.6],[0,1.65]],24),hat,0,0,0,g);mesh(lathe([[.86,.03],[.88,.12],[.62,.5]],24),gold,0,0,0,g);
    mesh(new THREE.CylinderGeometry(.6,.3,.6,16,1,true,Math.PI*.5,Math.PI),M(N.h,{roughness:.4,side:THREE.DoubleSide,metalness:.5}),0,1.85,-.05,g);
    H.position.y=1.75;mesh(sph(.33,18,14),skin,0,.28,0,H);npcEyes(H,M(0x8a0a3a),.32,.26,.12,.09);mesh(tor(.06,.018,6,10,Math.PI),M(0x8a0a3a),0,.13,.3,H).rotation.z=Math.PI;
    mesh(tor(.28,.03,6,20),gold,0,.55,0,H).rotation.x=Math.PI/2;for(let k=0;k<5;k++)mesh(cone(.05,.22,4),gold,(k-2)*.11,.66,.2,H);mesh(new THREE.OctahedronGeometry(.07),G(0xff4a7a,2.2),0,.72,.25,H);
    for(let k=0;k<3;k++)mesh(cone(.06,.5,6),skin,(k-1)*.18,.65,-.25,H).rotation.x=-.5;
    const fan=new THREE.Group();fan.position.set(.45,1.25,.35);g.add(fan);mesh(new THREE.CircleGeometry(.35,16,0,Math.PI),M(0xff6a8a,{side:THREE.DoubleSide,roughness:.5}),0,0,0,fan);
    by=3.2;anim=t=>{fan.rotation.z=Math.sin(t*4)*.35}}
  else{// Inky: a small friendly Krugg kid with horns, big eyes, stripes and a pillow
    mesh(sph(.55,18,14),skin,0,.6,0,g).scale.set(1,1.1,.95);for(let k=0;k<3;k++)mesh(tor(.5-k*.04,.04,6,20),M(0x3a4ab0),0,.35+k*.25,0,g).rotation.x=Math.PI/2;
    for(const s of[-1,1])mesh(cyl(.13,.15,.35,8),skin,s*.25,.12,0,g);
    H.position.y=1.15;mesh(sph(.4,18,14),skin,0,.2,0,H);npcEyes(H,null,.28,.32,.16,.15);npcSmile(H,.05,.38,.1);mesh(cone(.04,.08,4),M(0xffffff),.06,.02,.39,H).rotation.x=Math.PI;
    for(const s of[-1,1])mesh(cone(.09,.35,8),M(0xe8eeff,{roughness:.4}),s*.25,.62,0,H).rotation.z=-s*.4;
    const pil=mesh(new THREE.BoxGeometry(.6,.38,.2),M(0xfff0f8,{roughness:.9}),-.55,.65,.3,g);pil.rotation.z=.3;
    by=2.1;anim=t=>{pil.rotation.z=.3+Math.sin(t*2.5)*.15}}
  const bang=npcBang(g,by);g.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true});g.userData={H,bang,by,anim};return g}

/* villagers: mixed from body shapes, eye counts, ears, antennae, hats and patterns */
function makeFolk(col,rng){const g=new THREE.Group(),r=rng||rand,pick=a=>a[Math.floor(r()*a.length)];
  const hue=new THREE.Color(col).offsetHSL((r()-.5)*.25,(r()-.5)*.2,(r()-.5)*.15),sk=M(hue.getHex(),{roughness:.5}),acc=M(pick([0xd8222a,0x2a4ab0,0xffd070,0x8a2ad8,0x2a8a4a,0xffffff,0x1a1a20]),{roughness:.6});
  const body=pick(['blob','bean','pear','tiny','spider','tall']);let hy=1.12,hr=.34,fz=-1,parts=[];
  if(body==='blob'){mesh(sph(.42,14,10),sk,0,.55,0,g).scale.set(1,1.15,.9)}
  else if(body==='bean'){mesh(cyl(.28,.32,.9,14),sk,0,.6,0,g);mesh(sph(.28,14,10),sk,0,.15,0,g);hy=1.25;hr=.3}
  else if(body==='pear'){mesh(lathe([[0,0],[.48,.08],[.5,.45],[.3,.85],[0,.95]],16),sk,0,0,0,g);hy=1.15}
  else if(body==='tiny'){mesh(sph(.3,12,10),sk,0,.35,0,g);hy=.75;hr=.32}
  else if(body==='spider'){mesh(sph(.35,14,10),sk,0,.8,0,g).scale.set(1.1,.8,1.1);for(let k=0;k<6;k++){const a=k/6*TAU+.5,l=mesh(cyl(.04,.03,.9,5),acc,Math.cos(a)*.42,.4,Math.sin(a)*.42,g);l.rotation.z=Math.cos(a)*.6;l.rotation.x=-Math.sin(a)*.6;parts.push(l)}hy=1.2}
  else{mesh(cyl(.18,.24,1.3,12),sk,0,.65,0,g);for(const s of[-1,1])mesh(cyl(.05,.05,.7,6),sk,s*.28,.85,0,g).rotation.z=s*.4;hy=1.55;hr=.3}
  const H=new THREE.Group();H.position.y=hy;g.add(H);mesh(sph(hr,14,10),sk,0,0,0,H);
  const eyes=pick([1,2,2,2,3]),eW=M(0xffffff),eB=M(pick([0x111111,0x1a4a8a,0x8a1a1a,0x1a6a2a]));
  const es=eyes===1?[0]:eyes===2?[-.13,.13]:[-.15,0,.15];for(const x of es){const big=eyes===1?.16:.09;mesh(sph(big,10,8),eW,x,.05+(eyes===3&&x===0?.1:0),fz*(hr-.06),H);mesh(sph(big*.55,8,6),eB,x,.05+(eyes===3&&x===0?.1:0),fz*(hr+.01),H)}
  if(r()<.6)mesh(tor(.07,.018,6,10,Math.PI),EM.black,0,-.12,fz*(hr-.02),H).rotation.set(0,Math.PI,0);
  const top=pick(['ant','ant2','tophat','beanie','flower','horns','ears','mush','bow','none']);
  if(top==='ant'){mesh(cyl(.02,.02,.4,5),sk,0,hr+.15,0,H);mesh(sph(.07,8,6),G(0xffd070,2),0,hr+.38,0,H)}
  else if(top==='ant2'){for(const s of[-1,1]){const a=mesh(cyl(.02,.02,.4,5),sk,s*.1,hr+.12,0,H);a.rotation.z=-s*.4;mesh(sph(.06,8,6),G(pick([0x8cff4a,0xff8ad0,0x40b0ff]),2),s*.19,hr+.3,0,H)}}
  else if(top==='tophat'){mesh(cyl(.32,.32,.04,16),acc,0,hr*.8,0,H);mesh(cyl(.2,.2,.38,16),acc,0,hr*.8+.2,0,H)}
  else if(top==='beanie'){mesh(new THREE.SphereGeometry(hr*1.05,14,8,0,TAU,0,Math.PI/2),acc,0,.04,0,H);mesh(sph(.09,8,6),M(0xffffff,{roughness:.9}),0,hr+.08,0,H)}
  else if(top==='flower'){mesh(cyl(.015,.015,.25,4),M(0x2a8a4a),.1,hr+.08,0,H);for(let k=0;k<5;k++)mesh(sph(.06,6,4),acc,.1+Math.cos(k*1.26)*.08,hr+.22,Math.sin(k*1.26)*.08,H);mesh(sph(.05,6,4),G(0xffd070,1.5),.1,hr+.22,0,H)}
  else if(top==='horns'){for(const s of[-1,1])mesh(cone(.06,.25,6),M(0xf2e6cc),s*.18,hr*.75,0,H).rotation.z=-s*.5}
  else if(top==='ears'){for(const s of[-1,1])mesh(sph(.14,10,8),sk,s*(hr+.05),.08,0,H).scale.set(.4,1,.8)}
  else if(top==='mush'){mesh(new THREE.SphereGeometry(hr*1.5,16,8,0,TAU,0,Math.PI/2),acc,0,hr*.5,0,H).scale.set(1,.6,1);for(let k=0;k<4;k++)mesh(sph(.05,6,4),M(0xffffff),Math.cos(k*1.6)*hr,hr*.75,Math.sin(k*1.6)*hr,H)}
  else if(top==='bow'){for(const s of[-1,1])mesh(cone(.1,.18,4),acc,s*.1,hr*.85,0,H).rotation.z=s*Math.PI/2}
  if(r()<.35)for(let k=0;k<3;k++)mesh(sph(.06,6,4),M(new THREE.Color(hue).multiplyScalar(.6).getHex()),(r()-.5)*.5,.35+r()*.4,-.3-(r()*.1),g);
  const sc=.8+r()*.4;g.scale.setScalar(sc);g.userData.anim=body==='spider'?t=>{parts.forEach((l,k)=>l.rotation.y=Math.sin(t*8+k)*.2)}:top==='ant'||top==='ant2'?t=>{H.rotation.z=Math.sin(t*2)*.08}:null;return g}
