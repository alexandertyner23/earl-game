
/* Poly Haven look: scanned rock and log models, and real sky lighting tinted to each world */
const PHGEO={};
function phGeo(name){if(PHGEO[name])return PHGEO[name];const b=PHMDL[name];if(!b)return null;const h=new Uint32Array(b,0,2),nv=h[0],ni=h[1];let o=8;
  const pos=new Float32Array(b,o,nv*3);o+=nv*12;const nrm=new Int8Array(b,o,nv*4);o+=nv*4;const uv=new Float32Array(b,o,nv*2);o+=nv*8;const idx=new Uint16Array(b,o,ni);
  const n3=new Float32Array(nv*3);for(let i=0;i<nv;i++){n3[i*3]=nrm[i*4]/127;n3[i*3+1]=nrm[i*4+1]/127;n3[i*3+2]=nrm[i*4+2]/127}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(n3,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeBoundingSphere();PHGEO[name]=g;return g}
function phModelMat(tex,tint,o){o=o||{};const map=phMap(tex,{sat:o.sat??.55,mean:o.mean??.8,con:o.con??1.25,noflip:1}),nor=phNor(tex,1,1);if(!map)return null;
  return new THREE.MeshStandardMaterial({color:new THREE.Color(0xffffff).lerp(new THREE.Color(tint),o.tk??.45).multiplyScalar(o.br??1),map,normalMap:nor,roughness:.88,metalness:0})}
// which scanned rock each world uses
const PH_ROCK=[['rockC','rock_moss_set_02'],['rockA','boulder_01'],['rockB','namaqualand_boulder_02'],['rockA','boulder_01'],['rockC','rock_moss_set_02'],['rockB','namaqualand_boulder_02'],['rockA','boulder_01'],['rockB','namaqualand_boulder_02'],['rockC','rock_moss_set_02']];
function phRockParts(){const R=PH_ROCK[PI_]||PH_ROCK[0],g=phGeo(R[0]),m=g&&phModelMat(R[1],new THREE.Color(T.ground[1]).multiplyScalar(.75).getHex(),{tk:.35,con:1.45,sat:.6,mean:.72,br:.5});
  return g&&m?[P(g,m,0,0,0)]:null}
DECOR.log=()=>{const g=phGeo('log'),m=g&&phModelMat('dead_tree_trunk_02',0xd8c0a0,{tk:.25,sat:.8,br:.7});if(!g||!m)return{n:0,s:[1,1],parts:[]};return{n:16,s:[.8,1.3],tilt:.05,y:-.1,col:[.9,.7],parts:[P(g,m,0,0,0)]}};
function phEnv(){const H=PHHDR;if(!H||!H.image||!H.image.data)return false;const w=H.image.width,h=H.image.height,src=H.image.data,ch=Math.round(src.length/(w*h));
  const out=new Float32Array(w*h*4),top=new THREE.Color(T.sky),mid=new THREE.Color(T.hor),bot=new THREE.Color(T.ground[0]),c=new THREE.Color(),wt=new THREE.Color(1,1,1);
  for(let y=0;y<h;y++){const v=y/(h-1);if(v<.5)c.copy(top).lerp(mid,v*2);else c.copy(mid).lerp(bot,Math.min(1,(v-.5)*2.5));const tr=lerp(1,c.r*1.8,.7)*.4,tg=lerp(1,c.g*1.8,.7)*.4,tb=lerp(1,c.b*1.8,.7)*.4;
    for(let x=0;x<w;x++){const i=y*w+x;out[i*4]=src[i*ch]*tr;out[i*4+1]=src[i*ch+1]*tg;out[i*4+2]=src[i*ch+2]*tb;out[i*4+3]=1}}
  const t=new THREE.DataTexture(out,w,h,THREE.RGBAFormat,THREE.FloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.flipY=H.flipY;t.needsUpdate=true;
  const old=scene.environment;scene.environment=pmrem.fromEquirectangular(t).texture;t.dispose();if(old)old.dispose();return true}
