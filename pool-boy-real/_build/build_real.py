#!/usr/bin/env python3
# Rebuild: python3 pool-boy-real/_build/build_real.py  (reads pool-boy/index.html, writes pool-boy-real/index.html)
# Builds pool-boy-real/index.html: Pool Boy with Stillwater laid out from OpenStreetMap.
# Projection: x = (lon + 97.0790) * 5993.3   (15 m per tile)
#             y = 65 + (36.1305 - lat) * 7400 south of McElroy Rd (15 m per tile)
#             y = 65 - (lat - 36.1305) * 3700 north of it (the quiet blocks up to Boomer Lake are shortened 2x)
import json, re, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', 'pool-boy', 'index.html')
DST_DIR = os.path.join(HERE, '..')
LAKE = os.path.join(HERE, 'lake_rows.json')
W, H = 140, 210

s = open(SRC).read()
lake = {int(k): v for k, v in json.load(open(LAKE))['lake'].items()}

def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit('expected %d of %r, found %d' % (count, old[:90], n))
    s = s.replace(old, new)

# ---------------------------------------------------------------- town generation (roads + scenery)
g0 = s.index("const WM=mk('world'")
b0 = s.index('const BLD=', g0)
town_rows = {y: r for y, r in lake.items() if y >= 0}
out_rows = {y: r for y, r in lake.items() if y < 0}

gen = """const WM=mk('world','Stillwater',%d,%d,'.','.');
// Stillwater laid out from OpenStreetMap: 1 tile is about 15 m (the blocks north of McElroy Rd are shortened)
const ROADS=[{n:'Lakeview Rd',d:'h',p:10,a:0,b:139},{n:'McElroy Rd',d:'h',p:64,a:0,b:139},{n:'Hall of Fame Ave',d:'h',p:91,a:0,b:139},{n:'Elm Ave',d:'h',p:125,a:82,b:139},{n:'University Ave',d:'h',p:145,a:0,b:139},{n:'6th Ave',d:'h',p:173,a:0,b:139},{n:'9th Ave',d:'h',p:199,a:0,b:139},
 {n:'Monroe St',d:'v',p:41,a:0,b:209},{n:'Washington St',d:'v',p:56,a:0,b:93},{n:'Washington St',d:'v',p:56,a:145,b:209},{n:'Hester St',d:'v',p:70,a:145,b:201},{n:'Knoblock St',d:'v',p:82,a:17,b:201},{n:'Duck St',d:'v',p:97,a:52,b:201},{n:'Main St',d:'v',p:121,a:47,b:209}];
// Boomer Lake (its south end; the rest is out in the countryside) and Boomer Creek
const LAKEROWS=%s;
for(const y in LAKEROWS)for(const [a,b] of LAKEROWS[y])rect(WM,a,+y,b-a+1,1,'~');
for(const [x,y] of [[88,16],[88,17],[89,18],[89,19],[90,20],[90,21],[91,22],[92,23],[92,24]])put(WM,x,y,'~');
// OSU farm fields west of campus
rect(WM,0,104,12,40,',');for(let i=0;i<300;i++)put(WM,(rng()*12)|0,104+((rng()*40)|0),'.');
// paved areas: the Strip, Campus Corner, downtown, plazas
rect(WM,59,148,10,24,':');rect(WM,73,148,8,24,':');rect(WM,108,177,12,21,':');rect(WM,125,177,10,9,':');
rect(WM,62,108,15,1,':');rect(WM,86,105,10,2,':');rect(WM,58,142,10,2,':');
for(const r of ROADS){const len=r.b-r.a+1;if(r.d==='h'){rect(WM,r.a,r.p-1,len,1,':');rect(WM,r.a,r.p+3,len,1,':')}else{rect(WM,r.p-1,r.a,1,len,':');rect(WM,r.p+3,r.a,1,len,':')}}
for(const r of ROADS){const len=r.b-r.a+1;if(r.d==='h'){rect(WM,r.a,r.p,len,3,'=');rect(WM,r.a,r.p+1,len,1,'_')}else{rect(WM,r.p,r.a,3,len,'=');rect(WM,r.p+1,r.a,1,len,'|')}}
for(const h of ROADS)if(h.d==='h')for(const v of ROADS)if(v.d==='v'&&v.p+2>=h.a&&v.p<=h.b&&h.p+2>=v.a&&h.p<=v.b)rect(WM,v.p,h.p,3,3,'=');
// a grassy shore around the lake
for(let y=0;y<20;y++)for(let x=55;x<120;x++)if(tileAt(WM,x,y)==='.'&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>tileAt(WM,x+a,y+b)==='~'))put(WM,x,y,',');
// Boomer Lake Park: the courts at Monroe and Lakeview, a lakeside path
rect(WM,59,16,42,1,'+');rect(WM,60,29,12,1,'+');
rect(WM,60,18,18,11,'f');rect(WM,61,19,16,9,'c');put(WM,68,18,'c');put(WM,69,18,'c');put(WM,68,28,'c');put(WM,69,28,'c');put(WM,61,23,'h');put(WM,76,23,'h');
// campus walks, Library Lawn, Theta Pond
rect(WM,44,106,18,1,'+');rect(WM,44,114,37,1,'+');rect(WM,44,130,37,1,'+');rect(WM,69,108,1,36,'+');
rect(WM,52,123,10,1,'+');rect(WM,52,129,10,1,'+');rect(WM,52,123,1,7,'+');rect(WM,61,123,1,7,'+');put(WM,55,122,'+');rect(WM,56,125,2,2,'~');
for(let y=138;y<=144;y++)for(let x=45;x<=52;x++)if(tileAt(WM,x,y)==='.')put(WM,x,y,',');rect(WM,46,139,6,5,'~');
// Campus Corner lot, downtown lot, the auto mall lot, the alley behind the Strip
rect(WM,86,149,10,12,'P');for(const [x,y] of [[87,150],[90,150],[93,150],[88,153],[92,153],[87,157],[91,157],[94,157]])put(WM,x,y,'K');
rect(WM,126,186,13,11,'P');for(const [x,y] of [[127,187],[131,187],[135,187],[128,191],[133,191],[127,195],[132,195],[136,195]])put(WM,x,y,'K');
rect(WM,3,177,23,5,'P');for(const [x,y] of [[5,178],[9,178],[13,178],[19,178],[23,178]])put(WM,x,y,'K');
rect(WM,60,169,9,3,'a');
// trees: thick on campus and in the neighborhoods, a few downtown
const treeZone=(x0,y0,w,h,n,p,brush)=>{for(let i=0;i<n;i++){const x=x0+((rng()*w)|0),y=y0+((rng()*h)|0);if(tileAt(WM,x,y)==='.'&&rng()<p)put(WM,x,y,brush&&rng()<.4?',':'T')}};
treeZone(44,94,38,51,240,.7);treeZone(0,14,140,49,380,.6,1);treeZone(0,68,140,23,140,.55,1);treeZone(0,95,40,50,110,.6);
treeZone(86,95,54,50,80,.5,1);treeZone(0,148,58,25,90,.5);treeZone(0,177,140,22,110,.5,1);treeZone(0,203,140,7,80,.7);treeZone(101,47,38,45,40,.5);
// street lamps along the sidewalks, lamps and benches on campus and in the park
for(const r of ROADS){let k=0;for(let t=r.a+6;t<=r.b-2;t+=26){const side=(k++&1)?-2:4;const x=r.d==='h'?t:r.p+side,y=r.d==='h'?r.p+side:t;if(tileAt(WM,x,y)==='.')put(WM,x,y,'l')}}
for(const wy of [114,130])for(let x=47;x<81;x+=16){if(tileAt(WM,x,wy-1)==='.')put(WM,x,wy-1,'l')}
for(const [x,y] of [[62,15],[80,15],[98,15],[79,21],[79,25],[52,123],[61,129],[59,148],[59,165],[108,177],[108,190],[125,177]])if(tileAt(WM,x,y)!=='~')put(WM,x,y,'l');
for(const [x,y] of [[53,124],[60,124],[53,128],[60,128],[45,137],[52,137],[79,19],[79,23],[66,17],[76,17],[90,17],[60,142],[66,142],[109,180],[109,186]])put(WM,x,y,'b');
for(const [x,y] of [[61,108],[77,108],[68,143],[85,104]])put(WM,x,y,'v');
for(const [x,y] of [[64,108],[74,108]])put(WM,x,y,'g');
""" % (W, H, json.dumps({str(k): v for k, v in sorted(town_rows.items())}, separators=(',', ':')))
s = s[:g0] + gen + s[b0:]

# ---------------------------------------------------------------- building spots
NEW = {
 'library':(51,115,10,7,55,'in the middle of campus, right above Library Lawn'),
 'spears':(70,118,8,6,73,'on campus, just east of Library Lawn'),
 'colvin':(3,95,12,8,8,'on the far west side of campus, at Hall of Fame Ave'),
 'arena':(86,95,10,10,90,'on Hall of Fame Ave at Knoblock St'),
 'stadium':(62,95,15,13,69,'on Hall of Fame Ave, right next to Gallagher-Iba'),
 'union':(58,134,10,8,62,'on campus, just north of University Ave'),
 'oldcentral':(71,133,7,6,74,'on campus near Knoblock, just north of University Ave'),
 'dorm':(19,80,13,9,25,'north of Hall of Fame Ave, west of Monroe St'),
 'apt':(101,118,8,6,104,'on Elm Ave between Duck and Main, in Campus Corner'),
 'diner':(86,117,6,7,88,'on Elm Ave, just east of Knoblock St'),
 'threads':(92,118,4,6,93,"right next to Eskimo Joe's on Elm"),
 'coney':(60,149,6,5,62,'on the Strip at Washington and University'),
 'mart':(60,156,6,5,62,'on the Strip, on Washington St'),
 'pool':(60,163,7,6,63,'on the Strip, south of University Ave'),
 'hideaway':(74,149,7,5,77,'at Knoblock and University in Campus Corner'),
 'coffee':(101,131,6,6,103,'on Duck St, just north of University Ave'),
 'miso':(112,95,7,6,115,'on North Main St, at Hall of Fame Ave'),
 'bluespruce':(112,192,8,6,115,'on Main St downtown, by 9th Ave'),
 'louies':(112,183,8,7,116,'on Main St downtown, south of 6th Ave'),
 'engn':(55,108,7,6,58,'on the north side of campus, by Washington St'),
 'classroom':(63,123,6,6,65,'just east of Library Lawn'),
 'murray':(33,136,7,6,36,'west of Monroe St, by Theta Pond'),
 'willard':(45,131,6,6,47,'on the west side of campus, just north of Theta Pond'),
 'aghall':(45,98,7,6,48,'on the north side of campus, east of Monroe St'),
 'animalsci':(32,95,8,6,36,'west of Monroe St, at Hall of Fame Ave'),
 'humansci':(27,118,8,6,31,'west of Monroe St, across from the library'),
 'physsci':(45,108,7,6,48,'on the north side of campus, east of Monroe St'),
 'noble':(53,100,8,6,56,'on the north side of campus, by Washington St'),
 'casino':(70,31,11,9,75,'at Cimarron Plaza, up north by Boomer Lake'),
 'mcd':(47,165,7,6,50,'on 6th Ave, between Monroe and Washington'),
 'browns':(112,113,8,6,116,'on Main St, just north of Elm Ave'),
 'golf':(100,26,15,4,107,'up north by Boomer Lake, east of Cimarron Plaza'),
 'dealer':(3,163,17,8,11,'on 6th Ave, west of Monroe St'),
 'bowl':(45,178,10,5,50,'on the south side of 6th Ave, east of Monroe St'),
 'nb1':(21,166,10,5,25,'on 6th Ave, next to the auto mall'),
 'nb2':(31,166,9,5,35,'on 6th Ave, just west of Monroe St'),
 'nb3':(27,178,13,5,33,'on the south side of 6th Ave, west of Monroe St'),
 'grannys':(125,178,8,6,128,'on Main St, just south of 6th Ave'),
}
for bid,(x,y,w,h,dx,hint) in NEW.items():
    m = re.search(r"\{id:'%s',[^\n]*?x:\d+,y:\d+,w:\d+,h:\d+,dx:\d+" % bid, s)
    if not m: sys.exit('no BLD ' + bid)
    seg = re.sub(r"x:\d+,y:\d+,w:\d+,h:\d+,dx:\d+$", "x:%d,y:%d,w:%d,h:%d,dx:%d" % (x,y,w,h,dx), m.group())
    s = s[:m.start()] + seg + s[m.end():]
    e = s.index('\n', m.start())
    line = s[m.start():e]
    line2 = re.sub(r"hint:'(?:[^'\\]|\\.)*'", "hint:'%s'" % hint.replace("'", "\\'"), line, count=1)
    s = s[:m.start()] + line2 + s[e:]

# overlap check
rects = [(k,v[0],v[1],v[2],v[3]) for k,v in NEW.items()]

# ---------------------------------------------------------------- houses
HOUSES = [(2,40),(11,40),(20,40),(29,40),(2,52),(11,52),(20,52),(29,52),(46,40),(46,52),
          (61,42),(70,42),(61,53),(70,53),(87,42),(87,53),(102,40),(111,40),(102,52),(111,52),
          (126,70),(133,70),(126,80),(133,80),(2,150),(11,150),(20,150),(29,150),(2,190)]
def where(x,y):
    if y < 64:
        if x < 40: return 'north of McElroy Rd, west of Monroe St'
        if x < 56: return 'north of McElroy Rd, off Monroe St'
        if x < 82: return 'by Cimarron Plaza, north of McElroy Rd'
        if x < 97: return 'off Knoblock St, north of McElroy Rd'
        if x < 121: return 'on Duck St, north of McElroy Rd'
        return 'east of Main St, up north'
    if y < 91: return 'east of Main St, by McElroy Rd'
    if y < 173: return 'off University Ave, west of Monroe St'
    return 'south of 6th Ave, out west'
hp = ','.join("[%d,%d,'%s']" % (x,y,where(x,y)) for x,y in HOUSES)
m = re.search(r"const HOUSEPOS=\[.*?\]\];", s)
s = s[:m.start()] + "const HOUSEPOS=[" + hp + "];" + s[m.end():]
for i,(x,y) in enumerate(HOUSES): rects.append(('h%d'%(i+1),x,y,7,6))

def overl(a,b):
    return a[1] < b[1]+b[3] and b[1] < a[1]+a[3] and a[2] < b[2]+b[4] and b[2] < a[2]+a[4]
for i in range(len(rects)):
    for j in range(i+1,len(rects)):
        if overl(rects[i],rects[j]): print('OVERLAP', rects[i], rects[j])

# ---------------------------------------------------------------- place names
m = re.search(r"function regionName\(tx,ty\)\{.*?\n", s)
s = s[:m.start()] + r"""function regionName(tx,ty){const r=roadAt(tx,ty);if(r)return r.n;
 if(ty<17&&tx>=58&&tx<=114)return'Boomer Lake';if(tx>=59&&tx<=80&&ty>=16&&ty<=30)return'Boomer Lake Park';
 if(ty<=40&&tx>=58&&tx<=116)return tx>=70&&tx<=84&&ty>=30?'Cimarron Plaza':'Boomer Lake Park';
 if(ty<64)return'North Stillwater';if(ty<91)return tx<82?'North campus':'North Stillwater';
 if(ty<145&&tx<82){if(tx>=52&&tx<=61&&ty>=123&&ty<=129)return'Library Lawn';if(tx>=44&&tx<=53&&ty>=137)return'Theta Pond';if(tx<=12)return'OSU farm fields';return'OSU campus'}
 if(ty<145)return tx<=100?'Campus Corner':'East Stillwater';
 if(ty<173){if(tx>=59&&tx<=69)return ty>=169?'Alley behind the Strip':'The Strip';if(tx>=70&&tx<=100)return'Campus Corner';if(tx>=101)return'East Stillwater';return'West Stillwater'}
 if(tx>=101)return'Downtown Stillwater';return'South Stillwater'}
""" + s[m.end():]

# ---------------------------------------------------------------- places, wander areas, props
rep("PLACES.push({name:'Theta Pond',x:22,y:57,hint:'on the south side of campus, southwest of the library',keys:['theta','pond']},{name:'Library Lawn',x:35,y:47,hint:'right in front of Edmon Low Library',keys:['lawn','fountain']},{name:'Boomer Lake',x:120,y:17,hint:'north of Hall of Fame Ave, east of Washington St',keys:['boomer','lake']},{name:'the Boomer Lake courts',x:100,y:17,hint:'in Boomer Lake Park, north of Hall of Fame',keys:['court','courts','pickup','hoop']},{name:'the Strip',x:89,y:80,hint:'on Washington St, south of University Ave',keys:['strip','washington']},{name:'downtown',x:131,y:84,hint:'on Main St, east of campus',keys:['downtown','main st','main street']},{name:'Campus Corner',x:110,y:82,hint:'around Knoblock and University',keys:['campus corner','knoblock']},{name:'Cowboy Auto Sales',x:30,y:103,hint:'on 6th Ave, south side, past the neighborhood',keys:['car','auto','dealer','truck']})",
    "PLACES.push({name:'Theta Pond',x:45,y:141,hint:'on the south edge of campus, by University Ave',keys:['theta','pond']},{name:'Library Lawn',x:57,y:124,hint:'right in front of Edmon Low Library',keys:['lawn','fountain']},{name:'Boomer Lake',x:80,y:16,hint:'up north at Lakeview Rd, past McElroy',keys:['boomer','lake']},{name:'the Boomer Lake courts',x:66,y:29,hint:'in Boomer Lake Park, at Washington St and Lakeview Rd',keys:['court','courts','pickup','hoop']},{name:'the Strip',x:59,y:160,hint:'on Washington St, just south of University Ave',keys:['strip','washington']},{name:'downtown',x:120,y:186,hint:'on Main St, south of 6th Ave',keys:['downtown','main st','main street']},{name:'Campus Corner',x:78,y:156,hint:'around Knoblock St and University Ave',keys:['campus corner','knoblock']},{name:'Cowboy Auto Sales',x:14,y:180,hint:'on 6th Ave, west of Monroe St',keys:['car','auto','dealer','truck']})")
rep("quad:['world',16,36,40,8],lawn:['world',29,46,14,3],theta:['world',15,48,13,10],unionFront:['world',44,59,13,2],arenaPlaza:['world',61,39,24,8],stadiumPlaza:['world',61,59,24,2],campusWest:['world',15,26,12,30],campusNorth:['world',28,25,30,2],",
    "quad:['world',44,114,37,1],lawn:['world',53,124,8,5],theta:['world',44,137,9,7],unionFront:['world',58,142,10,2],arenaPlaza:['world',86,105,10,2],stadiumPlaza:['world',62,108,15,1],campusWest:['world',15,104,25,40],campusNorth:['world',44,95,18,3],")
rep("strip:['world',89,65,1,34],carlot:['world',21,107,22,1],stripE:['world',101,65,1,34],campusCorner:['world',105,72,22,11],downtown:['world',131,62,1,40],downtown2:['world',131,78,18,21],alley:['world',89,90,13,8],lake:['world',90,16,59,5],lake2:['world',110,4,38,2],court:['world',93,8,14,7],hood:['world',15,72,45,5],hood2:['world',15,89,45,9],north:['world',0,5,58,16],fields:['world',0,26,11,70],",
    "strip:['world',59,148,1,24],carlot:['world',4,182,21,1],stripE:['world',69,148,1,24],campusCorner:['world',73,148,8,23],downtown:['world',124,94,1,104],downtown2:['world',108,177,12,21],alley:['world',60,169,9,3],lake:['world',63,16,38,1],lake2:['world',113,0,10,8],court:['world',62,20,14,7],hood:['world',0,148,40,15],hood2:['world',0,30,40,30],north:['world',0,68,40,11],fields:['world',0,104,12,40],")
rep("const G8=[['world',10,37],['world',147,19],['world',100,97],['world',24,57],",
    "const G8=[['world',20,110],['world',136,40],['world',67,171],['world',53,138],")
rep("['world',148,108],['world',84,41]]", "['world',136,205],['world',80,108]]")
rep("const WALLETS=[['Library Lawn',[32,47]],['Theta Pond',[21,57]],['Boomer Lake',[121,17]],['the Campus Corner parking lot',[112,91]],['the Elm Ave neighborhood',[33,75]]];",
    "const WALLETS=[['Library Lawn',[57,125]],['Theta Pond',[44,141]],['Boomer Lake',[80,16]],['the Campus Corner parking lot',[90,155]],['the neighborhood off University Ave',[20,158]]];")
rep("['world',90,91,'can'],['world',95,91,'can'],['world',100,92,'can'],['world',89,77,'can'],['world',101,79,'can'],['world',57,60,'can'],['world',85,41,'can'],['world',131,75,'can'],",
    "['world',61,170],['world',65,170,'can'],['world',68,171,'can'],['world',59,157,'can'],['world',69,158,'can'],['world',57,143,'can'],['world',85,106,'can'],['world',124,150,'can'],".replace("['world',61,170]","['world',61,170,'can']"))
rep("['world',92,96,'crate'],['world',98,96,'crate']", "['world',63,171,'crate'],['world',67,169,'crate']")
rep("x:[95,104,96,105,100][i]*16+8,y:[8,8,14,14,11][i]*16+12", "x:[64,73,65,74,69][i]*16+8,y:[20,20,26,26,23][i]*16+12")
rep("if(!b)return{x:65*16+8,y:89*16+12}", "if(!b)return{x:104*16+8,y:124*16+12}")
rep("courtLines(x,92,7,16,9)", "courtLines(x,61,19,16,9)")
rep("F(x,'#e8b72f',20*16-1,103*16+1,150,13);F(x,'#0d1b2a',20*16,103*16+2,148,11);x.fillStyle='#f4efdf';x.fillText('COWBOY AUTO SALES',20*16+6,103*16+11)",
    "F(x,'#e8b72f',4*16-1,176*16+1,150,13);F(x,'#0d1b2a',4*16,176*16+2,148,11);x.fillStyle='#f4efdf';x.fillText('COWBOY AUTO SALES',4*16+6,176*16+11)")
rep("S.car={kind:k,x:33*16,y:106*16+8", "S.car={kind:k,x:14*16,y:179*16+8")
rep("v.x=95*16;v.y=93*16+12", "v.x=64*16;v.y=170*16+12")
rep("spawnE('thug','world',92*16,92*16+12,{ev})", "spawnE('thug','world',61*16,169*16+12,{ev})")
rep("'world',98*16,95*16+8,{ev})", "'world',67*16,171*16+8,{ev})")
rep("P.x<86*16&&P.y<62*16", "P.x<82*16&&P.y>=64*16&&P.y<146*16")
rep("Math.round(45*16-camX),ty=Math.round(60*16-camY)", "Math.round(71*16-camX),ty=Math.round(142*16-camY)")
rep("IM3.box(45*16+15,60*16+7,", "IM3.box(71*16+15,142*16+7,")
rep("for(const bx of [31,39]){const tx=Math.round(bx*16-camX),ty=Math.round(47*16-camY)", "for(const bx of [53,58]){const tx=Math.round(bx*16-camX),ty=Math.round(128*16-camY)")
rep("for(const bx of [31,39]){IM3.box(bx*16+11,47*16+7,8,22,2,8,'#f4efdf');IM3.box(bx*16+11,47*16+7,0,2,8,2,'#5b3a1f')}",
    "for(const bx of [53,58]){IM3.box(bx*16+11,128*16+7,8,22,2,8,'#f4efdf');IM3.box(bx*16+11,128*16+7,0,2,8,2,'#5b3a1f')}")
rep("{id:'strip',n:'Strip Sprint',pts:[[87,79],[87,63],[103,63],[103,79],[103,101],[87,101],[87,79]],prize:40},\n {id:'campus',n:'Campus Loop',pts:[[59,63],[59,23],[87,23],[87,63],[59,63]],prize:60},\n {id:'city',n:'Full City Run',pts:[[13,101],[13,23],[87,23],[87,2],[129,2],[129,101],[13,101]],prize:120}",
    "{id:'strip',n:'Strip Sprint',pts:[[57,160],[57,146],[71,146],[71,160],[71,174],[57,174],[57,160]],prize:40},\n {id:'campus',n:'Campus Loop',pts:[[42,146],[42,92],[83,92],[83,146],[42,146]],prize:60},\n {id:'city',n:'Full City Run',pts:[[42,174],[42,65],[122,65],[122,174],[42,174]],prize:120}")
rep("findPath(M.world,sx,b.y+b.h,128,30)", "findPath(M.world,sx,b.y+b.h,122,50)")
rep("findTile(M.world,'h',100,11,18)||[95,11];const kx=h[0]+(h[0]<100?5:-5),ky=h[1];const rim=[h[0]+(h[0]<100?.8:-.8),h[1]-.3]",
    "findTile(M.world,'h',69,23,18)||[61,23];const kx=h[0]+(h[0]<69?5:-5),ky=h[1];const rim=[h[0]+(h[0]<69?.8:-.8),h[1]-.3]")
rep("[rim[0]+(h[0]<100?2.2:-2.2),ky+2]", "[rim[0]+(h[0]<69?2.2:-2.2),ky+2]")
rep("My place is on Elm Ave, by the Strip. Gallagher-Iba is up north on campus.", "My place is on Elm Ave in Campus Corner. Gallagher-Iba is on Hall of Fame, at the north end of campus.")

# ---------------------------------------------------------------- the countryside module: town size and the real Boomer Lake
i0 = s.index('const OX=400,OY=380')
i1 = s.index('boot();\n}\n</script>')
mod = s[i0:i1]
def mrep(old, new, count=1):
    global mod
    n = mod.count(old)
    if n != count: sys.exit('module: expected %d of %r, found %d' % (count, old[:80], n))
    mod = mod.replace(old, new)
mrep("const OX=400,OY=380,OW=150+OX*2,OH=110+OY*2", "const TW=WM.w,TH=WM.h,OX=400,OY=380,OW=TW+OX*2,OH=TH+OY*2")
mrep("X1=150+OX,Y1=110+OY", "X1=TW+OX,Y1=TH+OY")
mrep("tx<150&&ty<110", "tx<TW&&ty<TH")
mrep("const LAKES=[[128,-70,62,46,'Boomer Lake'],[-290,-95,92,125,'Lake Carl Blackwell'],[300,330,60,42,'Lake McMurtry']];",
     "const LAKES=[[92,-20,30,26,'Boomer Lake'],[-290,-95,92,125,'Lake Carl Blackwell'],[300,400,60,42,'Lake McMurtry']];\n{const LR=%s;for(const y in LR)for(const [a,b] of LR[y])for(let x=a;x<=b;x++)oset(x,+y,3)}" % json.dumps({str(k): v for k, v in sorted(out_rows.items())}, separators=(',', ':')))
mrep("for(const [cx,cy,rx,ry] of LAKES)for(", "for(const [cx,cy,rx,ry,nm] of LAKES)if(nm!=='Boomer Lake')for(")
mrep("const y=Math.round(238+", "const y=Math.round(TH+128+")
mrep("if(r.b>=149)road(150,r.p,X1-2-150,3,1,r.n)", "if(r.b>=TW-1)road(TW,r.p,X1-2-TW,3,1,r.n)")
mrep("for(let j=103;j<110;j++)", "for(let j=TH-7;j<TH;j++)")
mrep("if(r.b>=104&&okS)road(r.p,110,3,Y1-2-110,0,r.n)", "if(r.b>=TH-6&&okS)road(r.p,TH,3,Y1-2-TH,0,r.n)")
mrep("road(X0+2,-210,X1-X0-4,3,1,'Lakeview Rd');road(X0+2,335,X1-X0-4,3,1,'Airport Rd');", "road(X0+2,-210,X1-X0-4,3,1,'Richmond Rd');road(X0+2,TH+225,X1-X0-4,3,1,'Airport Rd');")
mrep("const SIGNS=[[-38,57,", "const SIGNS=[[-38,57,")
mrep("[186,96,'STILLWATER'", "[TW+36,96,'STILLWATER'")
mrep("orect(164,40,4,4,4);const TOWER=[166*16,42*16];", "orect(TW+14,40,4,4,4);const TOWER=[(TW+16)*16,42*16];")
mrep("if(x>-40&&x<190&&y>-40&&y<150)continue;", "if(x>-40&&x<TW+40&&y>-40&&y<TH+40)continue;")
mrep("if(cx>-12&&cx<162&&cy>-12&&cy<122)continue;", "if(cx>-12&&cx<TW+12&&cy>-12&&cy<TH+12)continue;")
mrep("!(x>-3&&x<153&&y>-3&&y<113)", "!(x>-3&&x<TW+3&&y>-3&&y<TH+3)")
mrep("if(Math.abs(ty-240)<12)return'Stillwater Creek'", "if(Math.abs(ty-TH-130)<12)return'Stillwater Creek'")
mrep("ty>=110?'South of town'", "ty>=TH?'South of town'")
mrep("(x>0&&x<2400&&z>0&&z<1760)", "(x>0&&x<TW*16&&z>0&&z<TH*16)")
mrep("Math.max(0-x,0,x-2400),Math.max(0-z,0,z-1760)", "Math.max(0-x,0,x-TW*16),Math.max(0-z,0,z-TH*16)")
mrep("clamp(tx,0,149),cy=clamp(ty,0,109)", "clamp(tx,0,TW-1),cy=clamp(ty,0,TH-1)")
mrep("x.drawImage(WM.cv,OX*K,OY*K,150*K,110*K)", "x.drawImage(WM.cv,OX*K,OY*K,TW*K,TH*K)")
mrep("x.strokeRect(OX*K,OY*K,150*K,110*K)", "x.strokeRect(OX*K,OY*K,TW*K,TH*K)")
s = s[:i0] + mod + s[i1:]

# ---------------------------------------------------------------- title screen and page title
m = re.search(r"Latest update \(Dec 16\):</b>[^<]*", s)
s = s[:m.start()] + "Test copy (Dec 16):</b> Stillwater rebuilt from the real street map. Streets, campus, the Strip, Campus Corner, downtown and Boomer Lake are where they really are" + s[m.end():]


# ---------------------------------------------------------------- its own save slot, so it never touches the real Pool Boy save
rep("<script>\n{\n'use strict';\nconst $=id=>", "<script>\n{\n'use strict';\nconst localStorage=(()=>{const L=window.localStorage,p='pbreal:';return{getItem:k=>L.getItem(p+k),setItem:(k,v)=>L.setItem(p+k,v),removeItem:k=>L.removeItem(p+k)}})();// test copy: separate saves\nconst $=id=>")

os.makedirs(DST_DIR, exist_ok=True)
open(os.path.join(DST_DIR, 'index.html'), 'w').write(s)
print('written', len(s))
