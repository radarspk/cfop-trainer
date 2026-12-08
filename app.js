// ---- Saved progress. Everything goes through load()/save(). It is kept in this browser and, for a signed-in viewer
// whose account may write here, in that person's private area of the page's database, so it survives leaving and refreshing.
const MEM={};
try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k&&k.indexOf('cfop-')===0){ try{ MEM[k]=JSON.parse(localStorage.getItem(k)); }catch(e){} } } }catch(e){}
const SYNC={ref:null,last:'',writing:false,again:false,timer:0,state:'browser',late:null};
function load(key,fallback){ if(key in MEM && MEM[key]!=null){ try{ return JSON.parse(JSON.stringify(MEM[key])); }catch(e){} } return fallback; }
function save(key,v){ MEM[key]=v; try{ localStorage.setItem(key,JSON.stringify(v)); }catch(e){} syncSoon(); }
function syncShow(){ const el=document.getElementById('syncState'); if(el) el.textContent = SYNC.state==='account' ? 'Progress is saved to your Claude account' : 'Progress is saved in this browser'; }
function syncSoon(){ if(!SYNC.ref) return; clearTimeout(SYNC.timer); SYNC.timer=setTimeout(syncFlush,1200); }
function syncFlush(){
  if(!SYNC.ref) return; if(SYNC.writing){ SYNC.again=true; return; }
  let str; try{ str=JSON.stringify(MEM); }catch(e){ return; }
  if(str===SYNC.last) return;
  SYNC.writing=true;
  SYNC.ref.set({v:1,at:Date.now(),data:JSON.parse(str)}).then(function(){ SYNC.last=str; },function(e){
    const c=e&&e.code; if(c==='invalid_argument'||c==='not_granted'||c==='revoked'||c==='capability_disabled'||c==='capability_removed'){ SYNC.ref=null; SYNC.state='browser'; syncShow(); }
  }).then(function(){ SYNC.writing=false; if(SYNC.again){ SYNC.again=false; syncSoon(); } });
}
function syncConnect(){ // resolves with the stored progress ({} if none yet), or null when there is no account store
  return (async function(){
    if(!window.claude||typeof window.claude.use!=='function') return null;
    const got=await Promise.all([window.claude.use('db'),window.claude.use('user')]); if(!got[0]||!got[1]) return null;
    const uid=await got[1].id(); if(!uid) return null;
    const ref=got[0].doc('data/users/'+uid+'/progress'), snap=await ref.get();
    SYNC.ref=ref; return snap.exists ? (snap.data()||{}) : {};
  })().catch(function(){ return null; });
}
function syncMerge(doc){ // the account copy wins over this browser's copy
  const d=doc&&doc.data; if(d&&typeof d==='object'){ Object.keys(d).forEach(function(k){ if(k.indexOf('cfop-')===0){ MEM[k]=d[k]; try{ localStorage.setItem(k,JSON.stringify(d[k])); }catch(e){} } }); try{ SYNC.last=JSON.stringify(d); }catch(e){} }
  SYNC.state='account'; syncShow();
  try{ const k=MEM['cfop-skin']; if(k&&k!=='auto') document.documentElement.setAttribute('data-skin',k); }catch(e){}
}
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden'){ clearTimeout(SYNC.timer); syncFlush(); } });

function APP(){
// ---- Cube simulator: 54 stickers, each with a cubie position p, a facing normal n, and its home normal h / home position hp
const MOVES = {
  R:[0,[1],-1], L:[0,[-1],1], M:[0,[0],1],
  U:[1,[1],-1], D:[1,[-1],1], E:[1,[0],1],
  F:[2,[1],-1], B:[2,[-1],1], S:[2,[0],-1],
  x:[0,[-1,0,1],-1], y:[1,[-1,0,1],-1], z:[2,[-1,0,1],-1],
  r:[0,[1,0],-1], l:[0,[-1,0],1], u:[1,[1,0],-1], d:[1,[-1,0],1], f:[2,[1,0],-1], b:[2,[-1,0],1]
};
function solvedCube(){
  const s=[];
  for(let ax=0;ax<3;ax++) for(const sg of [1,-1]){
    const o=[0,1,2].filter(i=>i!==ax);
    for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){
      const p=[0,0,0]; p[ax]=sg; p[o[0]]=a; p[o[1]]=b;
      const n=[0,0,0]; n[ax]=sg;
      s.push({p:p, n:n, h:n.slice(), hp:p.slice()});
    }
  }
  return s;
}
function rotVec(v,ax,dir){
  const x=v[0],y=v[1],z=v[2];
  if(ax===0) return dir<0 ? [x,z,-y] : [x,-z,y];
  if(ax===1) return dir<0 ? [-z,y,x] : [z,y,-x];
  return dir<0 ? [y,-x,z] : [-y,x,z];
}
function parseAlg(str){
  const out=[]; const re=/([URFDLBurfdlbMESxyz])(w?)(2?)('?)/g; let m;
  const clean=str.replace(/[()\[\]]/g,' ');
  while((m=re.exec(clean))){
    let base=m[1]; if(m[2]) base=base.toLowerCase();
    const amt = m[3] ? 2 : (m[4] ? 3 : 1);
    out.push({base:base, amt:amt, text:m[1]+m[2]+m[3]+m[4]});
  }
  return out;
}
function invertAlg(tokens){
  return tokens.slice().reverse().map(function(t){
    const amt = t.amt===2 ? 2 : 4-t.amt;
    const face = t.text.replace(/[2']/g,'');
    return {base:t.base, amt:amt, text: face + (amt===2?'2':amt===3?"'":'')};
  });
}
function applyMove(state,t){
  const def=MOVES[t.base], ax=def[0], layers=def[1], dir=def[2];
  let s=state;
  for(let k=0;k<t.amt;k++){
    s=s.map(function(st){
      if(layers.indexOf(st.p[ax])<0) return st;
      return {p:rotVec(st.p,ax,dir), n:rotVec(st.n,ax,dir), h:st.h, hp:st.hp};
    });
  }
  return s;
}
function applyAlg(state,tokens){ return tokens.reduce(applyMove,state); }
function eq(a,b){ return a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2]; }
function stickerAt(state,p,n){ for(const s of state) if(eq(s.p,p)&&eq(s.n,n)) return s; return null; }

// ---- Algorithms. Every one is checked by the simulator; diagrams are computed from them.
// [corner facelet, edge facelet, shortest solution found, another way]. Generated and verified by gen_f2l.js.
const F2L_RAW = [[2, 5, "R U F R U R' U' F' R'", "R U' R' U2 R U R' F' U' F"], [2, 41, "R U2 R' F' U2 F", "F' U F U2 F' U2 F"], [2, 21, "R U2 R' U2 R U R'", "U' F' U F R U R'"], [2, 43, "R U2 R U R' U R U2 R2", "R U R' U2 R U' R' U R U R'"], [6, 5, "R U R' U F' U' F", null], [17, 16, "F' U F U' F' U' F", null], [6, 16, "R U' R' U F' U' F", "U2 F' U' F U' F' U' F"], [6, 19, "R U R' U2 R U' R'", "R U R' U' R U2 R'"], [17, 23, "R U' R'", "U R U2 R'"], [6, 23, "R U2 R' U2 R U' R'", "R U2 R' U' R U2 R'"], [44, 23, "F' U F U2 R U R'", "R U R' U2 F' U2 F R U2 R'"], [44, 16, "F' U' F", null], [6, 43, "R U' R' U2 R U' R'", "R U' R' U' R U2 R'"], [6, 50, "R U2 R' U F' U' F", "F' U F U' R U' R' F' U' F"], [38, 5, "F' U' F U' R U R'", "R U' R' U2 R U2 R' F' U2 F"], [8, 7, "R U' R' U2 F' U' F", "F' U' F U2 R U2 R' F' U2 F"], [8, 16, "R' U' R F R' F' U R", "U F' U' F U F' U2 F"], [15, 25, "R U' R' U' R U R'", "U F' U' F U2 R U R'"], [8, 21, "R U R'", null], [38, 19, "F' U2 F U' R U R'", "R U' R' U F' U F R U R'"], [53, 21, "R U' R' U R U R'", null], [15, 50, "F' U2 F", null], [38, 43, "R U R' U2 R U R'", "F' U F U F' U2 F"], [38, 7, "F' U2 F U F' U2 F", "R U' R' U R U2 R' F' U2 F"], [26, 5, "R U' R' F' U2 F", "F' U F R U2 R'"], [24, 41, "F' U2 F U2 F' U2 F", "R U' R' F' U2 F R U R'"], [24, 50, "R U R' F' U2 F R U R'", "U F' U' F R U' R' F' U' F"], [26, 25, "R U2 R' U' R U R'", "F' U2 F R U R' U' R U2 R'"], [18, 21, "R2 U2 R' U' R U' R2", "U' F' U' F R U2 R' F' U' F"], [20, 25, "R U2 R' U R U' R'", "R U2 R' U2 R U2 R'"], [18, 25, "R U R' U R U' R'", "F' U' F R U R'"], [18, 41, "R U R' F' U' F", "F' U' F U2 F' U2 F"], [24, 43, "F R' F' R U' R U R'", "R U R' U' F' U' F R U R'"], [26, 41, "F' U2 F U F' U' F", "R U R' U' R U2 R' F' U2 F"], [35, 5, "R U' R U2 F R2 F' U2 R2", "R U R' U2 R U2 R' U F' U' F"], [35, 7, "R U2 R' U2 F' U' F", null], [35, 21, "R' F R F' R U R'", "F' U F U R U' R'"], [42, 5, "R F U R U' R' F' U' R'", "F' U F U2 F' U' F R U R'"], [42, 50, "R U' R' F' U' F", "U2 F' U' F U F' U' F"], [42, 25, "R U' R' U R U' R'", "F' U2 F R U2 R'"], [42, 43, "R2 U2 R' U' R U' R' U2 R'", "R U R' U' R U2 R' U' R U R'"]];
const F2L = F2L_RAW.map(function(r){ return {id:'f2l-'+r[0]+'-'+r[1], alg:r[2], alt:r[3]}; });
const F2L_OLD = [["f1", "U R U' R'"], ["f2", "U' F' U F"], ["f3", "R U R'"], ["f4", "F' U' F"], ["f5", "R U2 R' U' R U R'"], ["f6", "F' U2 F U F' U' F"], ["f7", "U R U2 R' U R U' R'"], ["f8", "U' F' U2 F U' F' U F"], ["f9", "U R U' R' U' F' U F"], ["f10", "U' F' U F U R U' R'"], ["f11", "R U' R' U R U' R'"], ["f12", "R U R' U' R U R'"], ["f13", "R U R' U' R U R' U' R U R'"]];
const OLL_EDGES = [
  {id:'o1', name:'Dot', alg:"F R U R' U' F' f R U R' U' f'"},
  {id:'o2', name:'L shape', alg:"f R U R' U' f'"},
  {id:'o3', name:'Line', alg:"F R U R' U' F'"}
];
const OLL_RAW = [
 [1,"Dot","R U2 R2 F R F' U2 R' F R F'"],[2,"Dot","r U r' U2 r U2 R' U2 R U' r'"],[3,"Dot","r' R2 U R' U r U2 r' U M'"],[4,"Dot","M U' r U2 r' U' R U' R' M'"],
 [17,"Dot","F R' F' R2 r' U R U' R' U' M'"],[18,"Dot","r U R' U R U2 r2 U' R U' R' U2 r"],[19,"Dot","r' R U R U R' U' M' R' F R F'"],[20,"Dot","r U R' U' M2 U R U' R' U' M'"],
 [21,"Cross: only corners left","R U2 R' U' R U R' U' R U' R'","H"],[22,"Cross: only corners left","R U2 R2 U' R2 U' R2 U2 R","Pi"],[23,"Cross: only corners left","R2 D' R U2 R' D R U2 R","Headlights"],
 [24,"Cross: only corners left","r U R' U' r' F R F'","T"],[25,"Cross: only corners left","F' r U R' U' r' F R","Bowtie"],[26,"Cross: only corners left","R U2 R' U' R U' R'","Anti-Sune"],[27,"Cross: only corners left","R U R' U R U2 R'","Sune"],
 [28,"Corners oriented","r U R' U' r' R U R U' R'"],[57,"Corners oriented","R U R' U' M' U R U' r'"],
 [33,"T shape","R U R' U' R' F R F'"],[45,"T shape","F R U R' U' F'"],
 [5,"Square","l' U2 L U L' U l"],[6,"Square","r U2 R' U' R U' r'"],
 [34,"C shape","R U R2 U' R' F R U R U' F'"],[46,"C shape","R' U' R' F R F' U R"],
 [36,"W shape","L' U' L U' L' U L U L F' L' F"],[38,"W shape","R U R' U R U' R' U' R' F R F'"],
 [31,"P shape","R' U' F U R U' R' F' R"],[32,"P shape","L U F' U' L' U L F L'"],[43,"P shape","F' U' L' U L F"],[44,"P shape","F U R U' R' F'"],
 [9,"Fish","R U R' U' R' F R2 U R' U' F'"],[10,"Fish","R U R' U R' F R F' R U2 R'"],[35,"Fish","R U2 R2 F R F' R U2 R'"],[37,"Fish","F R' F' R U R U' R'"],
 [13,"Knight move","F U R U' R2 F' R U R U' R'"],[14,"Knight move","R' F R U R' F' R F U' F'"],[15,"Knight move","l' U' l L' U' L U l' U l"],[16,"Knight move","r U r' R U R' U' r U' r'"],
 [7,"Small lightning","r U R' U R U2 r'"],[8,"Small lightning","l' U' L U' L' U2 l"],[11,"Small lightning","r U R' U R' F R F' R U2 r'"],[12,"Small lightning","M' R' U' R U' R' U2 R U' R r'"],
 [39,"Big lightning","L F' L' U' L U F U' L'"],[40,"Big lightning","R' F R U R' U' F' U R"],
 [29,"Awkward","R U R' U' R U' R' F' U' F R U R'"],[30,"Awkward","F R' F R2 U' R' U' R U R' F2"],[41,"Awkward","R U R' U R U2 R' F R U R' U' F'"],[42,"Awkward","R' U' R U' R' U2 R F R U R' U' F'"],
 [47,"Small L","R' U' R' F R F' R' F R F' U R"],[48,"Small L","F R U R' U' R U R' U' F'"],[49,"Small L","r U' r2 U r2 U r2 U' r"],[50,"Small L","r' U r2 U' r2 U' r2 U r'"],[53,"Small L","l' U2 L U L' U' L U L' U l"],[54,"Small L","r U2 R' U' R U R' U' R U' r'"],
 [51,"Line","F U R U' R' U R U' R' F'"],[52,"Line","R U R' U R U' B U' B' R'"],[55,"Line","R' F R U R U' R2 F' R2 U' R' U R U R'"],[56,"Line","r' U' r U' R' U R U' R' U R r' U r"]
];
const OLL_FULL = OLL_RAW.map(function(r){ return {id:'oll'+r[0], group:r[1], name:'OLL '+r[0]+(r[3]?' · '+r[3]:''), alg:r[2]}; });
const PLL_RAW = [
 ["Ua","Edges only","R U' R U R U R U' R' U' R2"],["Ub","Edges only","R2 U R U R' U' R' U' R' U R'"],["H","Edges only","M2 U M2 U2 M2 U M2"],["Z","Edges only","M' U M2 U M2 U M' U2 M2"],
 ["Aa","Corners only","x R' U R' D2 R U' R' D2 R2 x'"],["Ab","Corners only","x R2 D2 R U R' D2 R U' R x'"],["E","Corners only","x' R U' R' D R U R' D' R U R' D R U' R' D' x"],
 ["T","Adjacent corner swap","R U R' U' R' F R2 U' R' U' R U R' F'"],["F","Adjacent corner swap","R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
 ["Ja","Adjacent corner swap","R' U L' U2 R U' R' U2 R L"],["Jb","Adjacent corner swap","R U R' F' R U R' U' R' F R2 U' R'"],
 ["Ra","Adjacent corner swap","R U' R' U' R U R D R' U' R D' R' U2 R'"],["Rb","Adjacent corner swap","R2 F R U R U' R' F' R U2 R' U2 R"],
 ["Y","Diagonal corner swap","F R U' R' U' R U R' F' R U R' U' R' F R F'"],["V","Diagonal corner swap","R' U R' U' R D' R' D R' U D' R2 U' R2 D R2"],
 ["Na","Diagonal corner swap","R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"],["Nb","Diagonal corner swap","R' U R U' R' F' U' F R U R' F R' F' R U' R"],
 ["Ga","G perms","R2 U R' U R' U' R U' R2 U' D R' U R D'"],["Gb","G perms","R' U' R U D' R2 U R' U R U' R U' R2 D"],
 ["Gc","G perms","R2 U' R U' R U R' U R2 U D' R U' R' D"],["Gd","G perms","R U R' U' D R2 U' R U' R' U R' U R2 D'"]
];
const PLL_FULL = PLL_RAW.map(function(r){ return {id:'pll'+r[0], group:r[1], name:r[0]+' perm', alg:r[2]}; });
function pick(list,ids,group){ return ids.map(function(id){ const it=list.find(function(x){return x.id===id;}); return {id:it.id, group:group, name:it.name, alg:it.alg}; }); }
const OLL_2LOOK = OLL_EDGES.map(function(it){ return {id:it.id, group:'Look 1: make the yellow cross', name:it.name, alg:it.alg}; })
  .concat(pick(OLL_FULL,['oll27','oll26','oll21','oll22','oll23','oll24','oll25'],'Look 2: orient the corners'));
const PLL_2LOOK = pick(PLL_FULL,['pllT','pllY'],'Look 1: place the corners').concat(pick(PLL_FULL,['pllUa','pllUb','pllH','pllZ'],'Look 2: place the edges'));


// ---- Colours. Case diagrams: yellow up, green front. Scrambles: white up, green front.
const CASE_COL={'0,1,0':'#f5d312','0,-1,0':'#f6f6f2','0,0,1':'#17a05a','0,0,-1':'#2b6fd6','1,0,0':'#ef8a1d','-1,0,0':'#d6333b'};
const SCR_COL={'0,1,0':'#f6f6f2','0,-1,0':'#f5d312','0,0,1':'#17a05a','0,0,-1':'#2b6fd6','1,0,0':'#d6333b','-1,0,0':'#ef8a1d'};
function colorer(kind,scheme,noCorners){
  return function(s){
    if(noCorners && s.hp[1]===1 && Math.abs(s.hp[0])+Math.abs(s.hp[2])===2) return 'var(--dim)';
    if(kind==='f2l' && s.hp[1]===1) return 'var(--dim)';
    if(kind==='oll' && s.hp[1]===1) return s.h[1]===1 ? CASE_COL['0,1,0'] : 'var(--dim)';
    return (scheme||CASE_COL)[s.h.join(',')];
  };
}
// ---- Drawing
const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Draws the cube from the front-right-top corner. anim = {ax, layers, angle} turns those layers by angle (radians).
// The cube is cut into boxes along the turning axis; each box is convex, so back-face culling is all the sorting needed.
const DEF_VIEW={yaw:Math.PI/4,pitch:Math.atan(1/Math.SQRT2)};
function cubeSVG(state,color,w,anim,attr,view){
  const k=w/5.5, h=k*6.3, cx=w/2, cy=h/2, V=view||DEF_VIEW, K=w/4.49;
  const cyw=Math.cos(V.yaw), syw=Math.sin(V.yaw), cp=Math.cos(V.pitch), sp=Math.sin(V.pitch);
  const vd=[cp*syw,sp,cp*cyw], rx=[cyw,0,-syw], up=[-sp*syw,cp,-sp*cyw]; // towards the viewer, screen right, screen up
  const ax=anim?anim.ax:0, o=[0,1,2].filter(function(i){return i!==ax;}), sg=ax===1?-1:1;
  const P=function(v){ return (cx+K*(v[0]*rx[0]+v[2]*rx[2])).toFixed(1)+','+(cy-K*(v[0]*up[0]+v[1]*up[1]+v[2]*up[2])).toFixed(1); };
  const turn=function(v,th){ if(!th) return v; const c=Math.cos(th), s=Math.sin(th), a=v[o[0]], b=v[o[1]], r=v.slice(); r[o[0]]=a*c-sg*b*s; r[o[1]]=sg*a*s+b*c; return r; };
  const moving=function(l){ return !!anim && anim.layers.indexOf(l)>=0; };
  const runs=[]; [-1,0,1].forEach(function(l){ const m=moving(l), last=runs[runs.length-1]; if(last&&last.m===m) last.hi=l; else runs.push({lo:l,hi:l,m:m}); });
  let out='<svg width="'+w+'" height="'+h.toFixed(0)+'" viewBox="0 0 '+w+' '+h.toFixed(0)+'" style="overflow:visible" role="img" aria-label="3D cube. Drag to rotate.">';
  if(vd[ax]<0) runs.reverse(); // draw the far side first
  runs.forEach(function(run){
    const th=run.m?anim.angle:0, lo=[-1.5,-1.5,-1.5], hi=[1.5,1.5,1.5]; lo[ax]=run.lo-0.5; hi[ax]=run.hi+0.5;
    for(let d=0;d<3;d++) [1,-1].forEach(function(sn){
      const n=[0,0,0]; n[d]=sn; const nr=turn(n,th); if(nr[0]*vd[0]+nr[1]*vd[1]+nr[2]*vd[2]<1e-6) return;
      const u=[0,1,2].filter(function(i){return i!==d;});
      const pts=[[0,0],[1,0],[1,1],[0,1]].map(function(q){ const v=[0,0,0]; v[d]=sn>0?hi[d]:lo[d]; v[u[0]]=q[0]?hi[u[0]]:lo[u[0]]; v[u[1]]=q[1]?hi[u[1]]:lo[u[1]]; return P(turn(v,th)); });
      out+='<polygon points="'+pts.join(' ')+'" style="fill:#10131a;stroke:#10131a" stroke-width="1"/>';
    });
    state.forEach(function(s){
      if(s.p[ax]<run.lo||s.p[ax]>run.hi) return;
      const nr=turn(s.n,th); if(nr[0]*vd[0]+nr[1]*vd[1]+nr[2]*vd[2]<1e-6) return;
      const d=s.n[0]?0:s.n[1]?1:2, u=[0,1,2].filter(function(i){return i!==d;});
      const c=s.p.map(function(v,i){return v+s.n[i]*0.5;});
      const pts=[[1,1],[1,-1],[-1,-1],[-1,1]].map(function(q){ const v=c.slice(); v[u[0]]+=q[0]*0.41; v[u[1]]+=q[1]*0.41; return P(turn(v,th)); });
      const f=color(s);
      out+='<polygon '+(attr?attr(s):'')+'points="'+pts.join(' ')+'" style="fill:'+f+';stroke:'+f+'" stroke-width="'+(w/70).toFixed(1)+'"/>';
    });
  });
  return out+'</svg>';
}
// Holds one drawn cube and animates turns on it.
let SPEED=1;
function Turner(host,w,color){ this.host=host; this.w=w; this.color=color; this.state=solvedCube(); this.raf=0; this.pending=null; this.view={yaw:DEF_VIEW.yaw,pitch:DEF_VIEW.pitch}; orbit(this); }
// Drag to rotate the view; a Reset view button appears once the view has been turned.
function orbit(T){
  const h=T.host; let drag=null;
  h.style.touchAction='none'; h.style.cursor='grab'; h.title='Drag to rotate';
  h.addEventListener('pointerdown',function(e){ drag={x:e.clientX,y:e.clientY,moved:false,id:e.pointerId}; });
  h.addEventListener('pointermove',function(e){
    if(!drag||e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(!drag.moved){ if(Math.hypot(dx,dy)<4) return; drag.moved=true; h.style.cursor='grabbing'; try{ h.setPointerCapture(e.pointerId); }catch(err){} }
    drag.x=e.clientX; drag.y=e.clientY;
    T.view.yaw-=dx*0.012; T.view.pitch=Math.max(-1.45,Math.min(1.45,T.view.pitch+dy*0.012));
    if(!T.pending) T.draw();
  });
  const end=function(){ if(drag&&drag.moved){ T.dragged=true; setTimeout(function(){ T.dragged=false; },0); } drag=null; h.style.cursor='grab'; };
  h.addEventListener('pointerup',end); h.addEventListener('pointercancel',end);
  h.addEventListener('click',function(e){ if(T.dragged){ e.stopImmediatePropagation(); e.preventDefault(); } },true);
  h.style.position='relative';
  const b=document.createElement('button'); b.type='button'; b.className='vreset'; b.textContent='Reset view'; b.hidden=true; T.btn=b;
  b.addEventListener('pointerdown',function(e){ e.stopPropagation(); });
  b.addEventListener('click',function(e){ e.stopPropagation(); T.resetView(); });
}
Turner.prototype.resetView=function(){ const h=this.home||DEF_VIEW; this.view={yaw:h.yaw,pitch:h.pitch}; if(!this.pending) this.draw(); };
Turner.prototype.draw=function(anim){ this.host.innerHTML=cubeSVG(this.state,this.color,this.w,anim,this.attr,this.view); if(this.btn){ const hm=this.home||DEF_VIEW; this.btn.hidden=Math.abs(this.view.yaw-hm.yaw)<1e-6&&Math.abs(this.view.pitch-hm.pitch)<1e-6; this.host.appendChild(this.btn); } };
Turner.prototype.finish=function(){ if(!this.pending) return; cancelAnimationFrame(this.raf); const p=this.pending; this.pending=null; this.state=p.end; this.draw(); if(p.cb) p.cb(); };
Turner.prototype.set=function(state,color){ if(this.pending){ cancelAnimationFrame(this.raf); this.pending=null; } if(color) this.color=color; this.state=state; this.draw(); };
Turner.prototype.turn=function(tok,cb,durMs){
  this.finish();
  const end=applyMove(this.state,tok), self=this;
  if(REDUCED){ this.state=end; this.draw(); if(cb) cb(); return; }
  const def=MOVES[tok.base], total=(tok.amt===2?Math.PI:Math.PI/2)*(tok.amt===3?-1:1)*def[2], dur=durMs||(tok.amt===2?440:320)/SPEED, t0=performance.now();
  this.pending={end:end,cb:cb};
  const frame=function(now){
    const t=Math.min(1,Math.max(0,(now-t0)/dur));
    if(t>=1){ const p=self.pending; self.pending=null; self.state=end; self.draw(); if(p&&p.cb) p.cb(); return; }
    const e=t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
    self.draw({ax:def[0],layers:def[1],angle:total*e});
    self.raf=requestAnimationFrame(frame);
  };
  frame(t0);
};
function topSVG(state,color,w,arrows){
  const t=w*0.075, g=w*0.02, m=t+g*2, c=(w-2*m)/3;
  const R=function(x,y,ww,hh,s){ return '<rect class="st" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+ww.toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="2" stroke-width="1.5" style="fill:'+color(s)+'"/>'; };
  let out='<svg width="'+w+'" height="'+w+'" viewBox="0 0 '+w+' '+w+'" role="img" aria-label="Top face seen from above, front at the bottom">';
  for(let i=-1;i<=1;i++){
    for(let j=-1;j<=1;j++) out+=R(m+(i+1)*c, m+(j+1)*c, c, c, stickerAt(state,[i,1,j],[0,1,0]));
    out+=R(m+(i+1)*c+3, g*0.5, c-6, t, stickerAt(state,[i,1,-1],[0,0,-1]));
    out+=R(m+(i+1)*c+3, w-t-g*0.5, c-6, t, stickerAt(state,[i,1,1],[0,0,1]));
    out+=R(g*0.5, m+(i+1)*c+3, t, c-6, stickerAt(state,[-1,1,i],[-1,0,0]));
    out+=R(w-t-g*0.5, m+(i+1)*c+3, t, c-6, stickerAt(state,[1,1,i],[1,0,0]));
  }
  if(arrows) arrows.forEach(function(pr){
    const x1=m+(pr[0][0]+1.5)*c, y1=m+(pr[0][2]+1.5)*c, x2=m+(pr[1][0]+1.5)*c, y2=m+(pr[1][2]+1.5)*c;
    const L=Math.hypot(x2-x1,y2-y1), ux=(x2-x1)/L, uy=(y2-y1)/L, a=c*0.2, hd=c*0.2;
    const sx=x1+ux*a, sy=y1+uy*a, ex=x2-ux*a, ey=y2-uy*a, bx=ex-ux*hd, by=ey-uy*hd;
    out+='<line x1="'+sx.toFixed(1)+'" y1="'+sy.toFixed(1)+'" x2="'+bx.toFixed(1)+'" y2="'+by.toFixed(1)+'" stroke="#10131a" stroke-width="1.8" stroke-linecap="round"/>'+
      '<polygon points="'+ex.toFixed(1)+','+ey.toFixed(1)+' '+(bx-uy*hd*0.5).toFixed(1)+','+(by+ux*hd*0.5).toFixed(1)+' '+(bx+uy*hd*0.5).toFixed(1)+','+(by-ux*hd*0.5).toFixed(1)+'" fill="#10131a"/>';
  });
  return out+'</svg>';
}
function netSVG(state,color,c){
  const faces=[
    {ox:3,oy:0,f:function(r,q){return [[q-1,1,r-1],[0,1,0]];}},
    {ox:0,oy:3,f:function(r,q){return [[-1,1-r,q-1],[-1,0,0]];}},
    {ox:3,oy:3,f:function(r,q){return [[q-1,1-r,1],[0,0,1]];}},
    {ox:6,oy:3,f:function(r,q){return [[1,1-r,1-q],[1,0,0]];}},
    {ox:9,oy:3,f:function(r,q){return [[1-q,1-r,-1],[0,0,-1]];}},
    {ox:3,oy:6,f:function(r,q){return [[q-1,-1,1-r],[0,-1,0]];}}
  ];
  let out='<svg width="'+(12*c+2)+'" height="'+(9*c+2)+'" viewBox="-1 -1 '+(12*c+2)+' '+(9*c+2)+'" style="max-width:100%;height:auto" role="img" aria-label="Unfolded view of the scrambled cube">';
  for(const F of faces) for(let r=0;r<3;r++) for(let q=0;q<3;q++){
    const a=F.f(r,q);
    out+='<rect class="st" x="'+((F.ox+q)*c)+'" y="'+((F.oy+r)*c)+'" width="'+c+'" height="'+c+'" stroke-width="1.2" style="fill:'+color(stickerAt(state,a[0],a[1]))+'"/>';
  }
  return out+'</svg>';
}
const $=function(id){return document.getElementById(id);};

// ---- Saved state (this browser only)
let learned=load('cfop-learned',{});
(function(){ const old={o4:'oll27',o5:'oll26',o6:'oll21',o7:'oll22',o8:'oll23',o9:'oll24',o10:'oll25',p1:'pllT',p2:'pllY',p3:'pllUa',p4:'pllUb',p5:'pllH',p6:'pllZ',p7:'pllAa',p8:'pllAb',p9:'pllJa',p10:'pllJb'};
  Object.keys(old).forEach(function(k){ if(learned[k]){ learned[old[k]]=1; delete learned[k]; } }); })();
let algTimes=load('cfop-algtimes',{});
const SETUP_NOW={};
function setupDefault(it){ return invertAlg(parseAlg(it.alg0||it.alg)).map(function(t){return t.text;}).join(' '); }
function setupText(it){ const n=SETUP_NOW[it.id]; return (VAR[it.id]?VAR[it.id]+' ':'')+(n||setupDefault(it)); }
function bestText(id){ const a=algTimes[id]; return a&&a.length ? 'Best '+fmt(Math.min.apply(null,a))+' · '+a.length+(a.length===1?' attempt':' attempts') : ''; }
let chosen=load('cfop-sets',{oll:'oll2',pll:'pll2'});
let sess=load('cfop-sessions',null);
if(!sess||!sess.list||!sess.list[sess.cur]) sess={cur:'Session 1',list:{'Session 1':load('cfop-times',[])}};
let times=sess.list[sess.cur];
function saveTimes(){ save('cfop-sessions',sess); }
let custom=load('cfop-custom',{});
let srs=load('cfop-srs',{}), srsMeta=load('cfop-srs-meta',{day:0,n:0});
function today(){ const d=new Date(); return Math.floor((d.getTime()-d.getTimezoneOffset()*60000)/86400000); }
function kindOf(it){ return it.id.indexOf('f2l')===0?'f2l':it.id.indexOf('pll')===0?'pll':'oll'; }
// Does a typed algorithm solve this case? Tries it after each U turn. Returns {pre} or false (null if nothing typed).
function solvesCase(it,kind,alg){
  const toks=parseAlg(alg||''); if(!toks.length) return null;
  const A=['','U','U2',"U'"], done=function(x){ return x.every(function(q){ return eq(q.p,q.hp)&&eq(q.n,q.h); }); };
  for(let k=0;k<4;k++){
    const st=applyAlg(applyAlg(baseCaseState(it),parseAlg(A[k])),toks);
    const low=st.every(function(q){ return q.hp[1]>0||(eq(q.p,q.hp)&&eq(q.n,q.h)); });
    let ok;
    if(kind==='f2l') ok=low;
    else if(kind==='oll') ok=low&&st.filter(function(q){ return q.n[1]===1&&(/^o\d/.test(it.id)?Math.abs(q.p[0])+Math.abs(q.p[2])===1:true); }).every(function(q){ return q.h[1]===1; });
    else ok=A.some(function(a){ return done(applyAlg(st,parseAlg(a))); });
    if(ok) return {pre:A[k]};
  }
  return false;
}

// ---- Triggers: named move patterns found inside algorithms
const TRIGGERS=[
  {id:'trg-sune',name:'Sune',alg:"R U R' U R U2 R'",note:'A whole OLL of its own (OLL 27). Many longer algorithms are a Sune with something added.'},
  {id:'trg-antisune',name:'Anti-Sune',alg:"R U2 R' U' R U' R'",note:'The Sune run backwards (OLL 26).'},
  {id:'trg-sexy',name:'Sexy move',alg:"R U R' U'",note:'The most common four moves in cubing. Do it six times in a row and the cube is back where it started.'},
  {id:'trg-unsexy',name:'Reverse sexy',alg:"U R U' R'",note:'The sexy move backwards. It undoes a sexy move.'},
  {id:'trg-sledge',name:'Sledgehammer',alg:"R' F R F'",note:'Right hand takes the corner out and puts it back while the index finger flicks F. Six in a row return the cube.'},
  {id:'trg-hedge',name:'Hedgeslammer',alg:"F R' F' R",note:'The sledgehammer backwards.'},
  {id:'trg-leftsexy',name:'Left sexy',alg:"L' U' L U",note:'The sexy move mirrored for the left hand.'},
  {id:'trg-widesexy',name:'Wide sexy',alg:"r U R' U'",note:'A sexy move that starts with the two-layer r turn.'},
  {id:'trg-widesledge',name:'Wide sledgehammer',alg:"r' F R F'",note:'A sledgehammer that starts with the two-layer r turn.'}
];
TRIGGERS.forEach(function(t){ t.toks=parseAlg(t.alg).map(function(x){ return x.text; }); });
const TRIG_BY_LEN=TRIGGERS.slice().sort(function(a,b){ return b.toks.length-a.toks.length; });
function chunkAlg(alg){
  const toks=parseAlg(alg).map(function(x){ return x.text; }), out=[]; let i=0;
  while(i<toks.length){
    let hit=null;
    for(const t of TRIG_BY_LEN){ if(i+t.toks.length<=toks.length && t.toks.every(function(m,k){ return toks[i+k]===m; })){ hit=t; break; } }
    const last=out[out.length-1];
    if(hit){ if(last&&last.trig===hit) last.n++; else out.push({trig:hit,n:1}); i+=hit.toks.length; }
    else { if(last&&!last.trig) last.moves.push(toks[i]); else out.push({moves:[toks[i]]}); i++; }
  }
  return out;
}
function algHTML(alg){
  const ch=chunkAlg(alg); if(!ch.some(function(c){ return c.trig; })) return alg;
  const moves=ch.map(function(c){ return c.trig ? '<span class="tg" title="'+c.trig.name+'">('+c.trig.alg+')'+(c.n>1?'×'+c.n:'')+'</span>' : c.moves.join(' '); }).join(' ');
  const names=ch.map(function(c){ return c.trig ? c.trig.name.toLowerCase()+(c.n>1?' ×'+c.n:'') : c.moves.join(' '); }).join('  +  ');
  return moves+'<span class="pat">'+names+'</span>';
}
function trigFlags(alg){ const f=[]; chunkAlg(alg).forEach(function(c){ if(c.trig){ for(let k=0;k<c.n*c.trig.toks.length;k++) f.push(c.trig.name); } else c.moves.forEach(function(){ f.push(''); }); }); return f; }
function patternLine(alg){ const ch=chunkAlg(alg); if(!ch.some(function(c){ return c.trig; })) return ''; return ch.map(function(c){ return c.trig ? c.trig.name.toLowerCase()+(c.n>1?' ×'+c.n:'') : '<span class="alg">'+c.moves.join(' ')+'</span>'; }).join(' + '); }
(function(){
  const all=F2L.concat(OLL_FULL,PLL_FULL,OLL_EDGES);
  TRIGGERS.forEach(function(t){
    const n=all.filter(function(it){ return chunkAlg(it.alg).some(function(c){ return c.trig===t; }); }).length;
    const el=document.createElement('div'); el.className='trig';
    el.innerHTML='<h4>'+t.name+'</h4><div class="alg">'+t.alg+'</div><p>'+t.note+'</p><small>in '+n+(n===1?' algorithm':' algorithms')+' on this site</small>';
    const b=document.createElement('button'); b.type='button'; b.textContent='Watch and practise';
    b.addEventListener('click',function(){ openPlayer(t,'full'); }); el.appendChild(b); $('trigList').appendChild(el);
  });
})();

// ---- Case cards
const SETS={f2l:F2L,oll2:OLL_2LOOK,ollf:OLL_FULL,pll2:PLL_2LOOK,pllf:PLL_FULL};
const ALTS={"oll1":["L' U2 L2 F' L' F U2 L F' L' F"],"oll2":["U' F R U R' U' F' f R U R' U' f'","U F R' F' R U2 F R' F' R2 U2 R'"],"oll3":["U' f R U R' U' f' U' F R U R' U' F'","M R U R' U r U2 r' U M'"],"oll4":["U' f R U R' U' f' U F R U R' U' F'","M U' r U2 r' U' R U' R2 r"],"oll17":["F R' F' R M U R U' R' U' M'","F R' F' R M U R U' R' U' R' r"],"oll18":["l' U' L U' L' U2 l2 U L' U L U2 l'"],"oll19":["M U R U R' U' M' R' F R F'","M U R U R' U' r R2 F R F'"],"oll20":["M U R U R' U' M2 U R U' r'","M U' L' U' L U M2 U' L' U l"],"oll21":["U R U R' U R U' R' U R U2 R'","F R U R' U' R U R' U' R U R' U' F'"],"oll22":["f R U R' U' f' F R U R' U' F'","R' U2 R2 U R2 U R2 U2 R'"],"oll23":["U2 R2 D R' U2 R D' R' U2 R'","L2 D L' U2 L D' L' U2 L'"],"oll24":["L F R' F' L' F R F'","U' F R U R' U' R U' R' U' R U R' F'"],"oll25":["U' R' F R B' R' F' R B","U' F R' F' L F R F' L'"],"oll26":["U L' U' L U' L' U2 L"],"oll27":["U L' U2 L U L' U L"],"oll28":["U2 M' U M U2 M' U M","r U R' U' M U R U' R'"],"oll57":["R U R' U' R' r U R U' r'","L' U' L U M' U' L' U l"],"oll33":["F R U' R' U R U R' F'","U2 L' U' L U L F' L' F"],"oll45":["U2 f U R U' R' f'","U2 F' L' U' L U F"],"oll5":["U2 r' U2 R U R' U r","U r R' U R' U2 R U R' U R M"],"oll6":["U2 l U2 L' U' L U' l'","U' r U2 R' F R' F' R U' R U' r'"],"oll34":["L' U' L2 U L F' L' U' L' U F"],"oll46":["U2 L U L F' L' F U' L'"],"oll36":["U2 R' U' R U' R' U R U R B' R' B"],"oll38":["U2 L U L' U L U' L' U' L' B L B'"],"oll31":["U' F R' F' R U R U R' U' R U' R'","U2 L' U' B U L U' L' B' L"],"oll32":["U2 R U B' U' R' U R B R'","U' B' R B R' U' R' U' R U R' U R"],"oll43":["U' R' U' F' U F R","U2 f' L' U' L U f"],"oll44":["U2 f R U R' U' f'","U L U F U' F' L'"],"oll9":["U F' U' F L F' L' U L F L'","U2 L' U' L U' L F' L' F L' U2 L"],"oll10":["U F U F' R' F R U' R' F' R","U2 L' U' L U L F' L2 U' L U F"],"oll35":["U L' U2 L2 F' L' F L' U2 L"],"oll37":["F R U' R' U' R U R' F'","U' R U2 R' F R' F' R2 U2 R'"],"oll13":["L F' L' U' L F L' F' U F"],"oll14":["F' U' L' U L2 F L' U' L' U L"],"oll15":["R' F' R L' U' L U R' F R"],"oll16":["L F L' R U R' U' L F' L'"],"oll7":["F R' F' R U2 R U2 R'","U2 l U L' U L U2 l'"],"oll8":["U2 r' U' R U' R' U2 r","R U2 R' U2 R' F R F'"],"oll11":["M' L U L' U L U2 L' U L' l"],"oll12":["l' U' L U' L F' L' F L' U2 l"],"oll39":["U2 R B' R' U' R U B U' R'"],"oll40":["U2 L' B L U L' U' B' U L"],"oll29":["U F' L F' L2 U L U L' U' L F2"],"oll30":["U L' U' L U L' U L F U F' L' U' L"],"oll41":["U2 L U L' U L U2 L' F' L' U' L U F"],"oll42":["U2 F' U' L' U L F L U2 L' U' L U' L'"],"oll47":["F' L' U' L U L' U' L U F","U2 f' U' L' U L U' L' U L f"],"oll48":["U2 f U R U' R' U R U' R' f'","F R' F' U2 R U R' U R2 U2 R'"],"oll49":["U2 l U' l2 U l2 U l2 U' l"],"oll50":["U2 l' U l2 U' l2 U' l2 U l'"],"oll53":["U r' U' R U' R' U R U' R' U2 r","U2 r' U2 R U R' U' R U R' U r"],"oll54":["U r U R' U R U' R' U R U2 r'","r U r' R U R' U' R U R' U' r U' r'"],"oll51":["U2 f R U R' U' R U R' U' f'","U2 F' U' L' U L U' L' U L F"],"oll52":["R' U' R U' R' U F' U F R","U2 R' U' F R' F' R F R' F' R U R"],"oll55":["U R U2 R2 U' R U' R' U2 F R F'","U L' U2 L2 U L' U L U2 F' L' F"],"oll56":["l U l' U L U' L' U L U' L' l U' l'"],"pllUa":["M2 U M U2 M' U M2","L2 U' L' U' L U L U L U' L"],"pllUb":["M2 U' M U2 M' U' M2","L' U L' U' L' U' L' U L U L2"],"pllH":["M2 U' M2 U2 M2 U' M2","R2 U2 R U2 R2 U2 R2 U2 R U2 R2"],"pllZ":["U M2 U M2 U M' U2 M2 U2 M'","U M' U' M2 U' M2 U' M' U2 M2","R' U' R U' R U R U' R' U R U R2 U' R'"],"pllAa":["R' F R' B2 R F' R' B2 R2","l' U R' D2 R U' R' D2 R2 x'"],"pllAb":["R2 B2 R F R' B2 R F' R","l' R' D2 R U R' D2 R U' R x'"],"pllE":["x' L' U L D' L' U' L D L' U' L D' L' U L D x"],"pllT":["R2 U R2 U' R2 U' D R2 U' R2 U R2 D'","F R U' R' U R U R2 F' R U R U' R'"],"pllF":["U' R' U R U' R2 F' U' F U R F R' F' R2","U' L U' L' U L2 F U F' U' L' F' L F L2"],"pllJa":["U x R2 F R F' R U2 r' U r U2 x'","U' L' U' L F L' U' L U L F' L2 U L"],"pllJb":["R U2 R' U' R U2 L' U R' U' L","L' U R U' L U2 R' U R U2 R'"],"pllRa":["R U R' F' R U2 R' U2 R' F R U R U2 R'","U' L U2 L' U2 L F' L' U' L U L F L2"],"pllRb":["U' R' U2 R U2 R' F R U R' U' R' F' R2","U' R' U2 R' D' R U' R' D R U R U' R' U' R"],"pllY":["F R' F R2 U' R' U' R U R' F' R U R' U' F'","F U R U' R' F R U' R' U R U R2 F' R F'"],"pllV":["R' U R U' R' f' U' R U2 R' U' R U' R' f R","U R U' R U R' D R D' R U' D R2 U R2 D' R2"],"pllNa":["z U R' D R2 U' R D' U R' D R2 U' R D' z'","R U R' U2 R U R2 F' R U R U' R' F R U' R' U' R U' R'"],"pllNb":["r' D' F r U' r' F' D r2 U r' U' r' F r F'","z U' R D' R2 U R' D U' R D' R2 U R' D z'"],"pllGa":["R2 u R' U R' U' R u' R2 F' U F","L2 F2 L' U2 L' U2 L F' L' U' L U L F' L2"],"pllGb":["U F' U' F R2 u R' U R U' R u' R2","U L2 F L' U' L' U L F L' U2 L U2 L F2 L2"],"pllGc":["U2 R2 F2 R U2 R U2 R' F R U R' U' R' F R2","U2 L2 u' L U' L U L' u L2 F U' F'"],"pllGd":["U R2 F' R U R U' R' F' R U2 R' U2 R' F2 R2","U F U F' L2 u' L U' L' U L' u L2"]};
let mainSel=load('cfop-main',{}), fav=load('cfop-fav',{});
function applyMain(){ // the algorithm picked as main becomes the one shown and played everywhere; the picture keeps using the original
  Object.keys(SETS).forEach(function(k){ SETS[k].forEach(function(it){
    if(!ALTS[it.id]) return; if(!it.alg0) it.alg0=it.alg;
    const m=mainSel[it.id]; it.alg=(m&&ALTS[it.id].indexOf(m)>=0)?m:it.alg0;
  }); });
}
applyMain();
const rnd=function(a){ return a[Math.floor(Math.random()*a.length)]; };
const sameState=function(a,b){ const m={}; a.forEach(function(q){ m[q.hp.join()+'|'+q.h.join()]=q.p.join()+'|'+q.n.join(); }); return b.every(function(q){ return m[q.hp.join()+'|'+q.h.join()]===q.p.join()+'|'+q.n.join(); }); };
const algText=function(a){ return parseAlg(a).map(function(t){ return t.text; }).join(' '); };
const tidy=function(text){ // merge neighbouring turns of the same face
  const out=[]; parseAlg(text).forEach(function(t){ const top=out[out.length-1]; if(top&&top.base===t.base&&/^[A-Za-z]$/.test(t.text[0])&&top.f===t.text[0]){ top.amt=(top.amt+t.amt)%4; if(!top.amt) out.pop(); } else out.push({base:t.base,f:t.text[0],amt:t.amt}); });
  return out.map(function(m){ return m.f+(m.amt===2?'2':m.amt===3?"'":''); }).join(' ');
};
const PLL_SETUPS={};
function pllSetups(it){ // every way to reach this exact case with two other PLLs, or with another algorithm for it run backwards
  if(PLL_SETUPS[it.id]) return PLL_SETUPS[it.id];
  const A=['','U','U2',"U'"], target=baseCaseState(it), goals=A.map(function(a){ return applyAlg(target,invertAlg(parseAlg(a))); }), list=[];
  [it.alg0||it.alg].concat(ALTS[it.id]||[]).forEach(function(b){ A.forEach(function(a){ const st=applyAlg(solvedCube(),parseAlg(a+' '+algText(b).replace(/^(U2|U'|U) /,'')).length?invertAlg(parseAlg(algText(b))).concat(parseAlg(a)):[]); if(sameState(st,target)) list.push(tidy(invertAlg(parseAlg(algText(b))).map(function(t){return t.text;}).join(' ')+' '+a)); }); });
  PLL_FULL.forEach(function(p1){ A.forEach(function(a){
    const mid=applyAlg(solvedCube(),parseAlg((p1.alg0||p1.alg)+' '+a));
    PLL_FULL.forEach(function(p2){ const end=applyAlg(mid,parseAlg(p2.alg0||p2.alg));
      for(let b=0;b<4;b++) if(sameState(end,goals[b])){ list.push(tidy((p1.alg0||p1.alg)+' '+a+' '+(p2.alg0||p2.alg)+' '+A[b])); break; } });
  }); });
  const def=setupDefault(it); PLL_SETUPS[it.id]=list.filter(function(x,i){ return x!==def&&list.indexOf(x)===i; });
  return PLL_SETUPS[it.id];
}
function randomSetup(it,kind){ // a different way to reach the pictured case
  const A=['','U','U2',"U'"], cur=SETUP_NOW[it.id]||setupDefault(it); let out=cur;
  for(let tries=0;tries<12&&out===cur;tries++){
    if(kind==='pll'){ const l=pllSetups(it); if(!l.length) break; out=rnd(l); }
    else if(kind==='oll'){
      const b=algText(rnd([it.alg0||it.alg].concat(ALTS[it.id]||[]))), m=b.match(/^(U2|U'|U) /), body=m?b.slice(m[0].length):b;
      const p=rnd(PLL_FULL); out=tidy((p.alg0||p.alg)+' '+rnd(A)+' '+invertAlg(parseAlg(body)).map(function(t){return t.text;}).join(' ')+(m?' '+invertAlg(parseAlg(m[1]))[0].text:''));
    } else {
      const o=rnd(OLL_FULL), b=rnd([it.alg,it.alt||it.alg]);
      out=tidy(invertAlg(parseAlg(o.alg0||o.alg)).map(function(t){return t.text;}).join(' ')+' '+rnd(A)+' '+invertAlg(parseAlg(b)).map(function(t){return t.text;}).join(' '));
    }
  }
  return out;
}
const VAR={}; // per-case colour variation on the PLL page: turns applied to the solved cube before the case is set up
function baseCaseState(item){ return applyAlg(solvedCube(),invertAlg(parseAlg(item.alg0||item.alg))); }
function caseState(item){ const pre=VAR[item.id]; return pre ? applyAlg(applyAlg(solvedCube(),parseAlg(pre)),invertAlg(parseAlg(item.alg0||item.alg))) : baseCaseState(item); }
function arrowPairs(item){ // where each top piece goes, ignoring any whole-layer U turn built into the algorithm
  const top=baseCaseState(item).filter(function(s){ return s.n[1]===1&&s.hp[1]===1; }); let best=null;
  for(let k=0;k<4;k++){
    const pairs=top.map(function(s){ let h=s.hp; for(let i=0;i<k;i++) h=rotVec(h,1,-1); return [s.p,h]; }).filter(function(q){ return !eq(q[0],q[1]); });
    const nc=pairs.filter(function(q){ return Math.abs(q[0][0])+Math.abs(q[0][2])===2; }).length, score=pairs.length*10+Math.max(nc,pairs.length-nc);
    if(!best||score<best.score){ best=pairs; best.score=score; }
  }
  return best;
}
const DIRS=function(n){ return n[1]===1?'up':n[1]===-1?'down':n[0]===1?'right':n[0]===-1?'left':n[2]===1?'front':'back'; };
function f2lDesc(st){
  const cw=st.find(function(s){return eq(s.hp,[1,-1,1])&&s.h[1]===-1;});
  const eg=st.find(function(s){return eq(s.hp,[1,0,1])&&s.h[2]===1;});
  let a = cw.p[1]===1 ? 'Corner on top, white facing '+DIRS(cw.n)+'.' : (cw.n[1]===-1 ? 'Corner solved in the slot.' : 'Corner in the slot, white facing '+DIRS(cw.n)+'.');
  let b;
  if(eg.p[1]===1){ const side=DIRS([eg.p[0],0,eg.p[2]]); b=' Edge on top at the '+side+', green facing '+(eg.n[1]===1?'up':'the '+DIRS(eg.n))+'.'; }
  else b=' Edge solved in the slot.';
  return a+b;
}
const CNAME={'0,1,0':'yellow','0,-1,0':'white','0,0,1':'green','0,0,-1':'blue','1,0,0':'orange','-1,0,0':'red'};
const SIDES=[{name:'Front',n:[0,0,1],cells:[[-1,1,1],[0,1,1],[1,1,1]],ends:['left','right']},
  {name:'Right',n:[1,0,0],cells:[[1,1,-1],[1,1,0],[1,1,1]],ends:['back','front']},
  {name:'Back',n:[0,0,-1],cells:[[-1,1,-1],[0,1,-1],[1,1,-1]],ends:['left','right']},
  {name:'Left',n:[-1,0,0],cells:[[-1,1,-1],[-1,1,0],[-1,1,1]],ends:['back','front']}];
const EDGE_POS=[['front',[0,1,1]],['right',[1,1,0]],['back',[0,1,-1]],['left',[-1,1,0]]];
const CORNER_POS=[['front-left',[-1,1,1]],['front-right',[1,1,1]],['back-right',[1,1,-1]],['back-left',[-1,1,-1]]];
function isEdgeOnly(it){ return /^o\d/.test(it.id); }
function colFor(it,kind){ return colorer(kind,null,isEdgeOnly(it)); }
const F2L_SLOTS={fr:{x:1,z:1,name:'Front-right'},fl:{x:-1,z:1,name:'Front-left'},br:{x:1,z:-1,name:'Back-right'},bl:{x:-1,z:-1,name:'Back-left'}};
let f2lSlot=load('cfop-f2lslot','fr'); if(!F2L_SLOTS[f2lSlot]) f2lSlot='fr';
function slotAlg(alg,slot){ // the same case for another slot: mirror left-right, mirror front-back, or both
  if(!slot||slot==='fr') return alg;
  const swap=slot==='fl'?{R:'L',L:'R'}:slot==='br'?{F:'B',B:'F'}:{R:'L',L:'R',F:'B',B:'F'}, flip=slot!=='bl';
  return parseAlg(alg).map(function(t){ const f=swap[t.text[0]]||t.text[0]; return f+(t.amt===2?'2':((t.amt===3)!==flip?"'":'')); }).join(' ');
}
function slotWords(text,slot){
  if(!slot||slot==='fr') return text;
  const m=slot==='fl'?{left:'right',right:'left'}:slot==='br'?{front:'back',back:'front'}:{left:'right',right:'left',front:'back',back:'front'};
  return text.replace(/\b(left|right|front|back)\b/g,function(w){ return m[w]||w; });
}
function slotView(slot){ const yaw={fr:1,fl:-1,br:1,bl:-1}[slot||'fr']*Math.PI/4; return {yaw:yaw,pitch:DEF_VIEW.pitch}; }
function slotItem(it){ // what the F2L page shows for the chosen slot; the stored case stays the front-right one
  if(f2lSlot==='fr') return it;
  const v=Object.create(it); v.slot=f2lSlot; v.alg=slotAlg(it.alg,f2lSlot); v.alt=it.alt?slotAlg(it.alt,f2lSlot):it.alt;
  v.name=slotWords(it.nameT,f2lSlot).replace('{F}',f2lPair(VAR[it.id],f2lSlot).front); return v;
}
function f2lPair(pre,slot){ // which corner and edge belong in the slot for this colouring
  const S=F2L_SLOTS[slot||'fr'];
  const ref=applyAlg(solvedCube(),parseAlg(pre||'')), c=stickerAt(ref,[S.x,-1,S.z],[0,-1,0]), e=stickerAt(ref,[S.x,0,S.z],[0,0,S.z]);
  return {chp:c.hp, ehp:e.hp, eh:e.h, front:CNAME[e.h.join(',')]};
}
function f2lTip(st,it){
  const P=f2lPair(it?VAR[it.id]:'',it?it.slot:null);
  const cw=st.find(function(s){return eq(s.hp,P.chp)&&s.h[1]===-1;});
  const eg=st.find(function(s){return eq(s.hp,P.ehp)&&eq(s.h,P.eh);});
  const cu=st.find(function(s){return eq(s.hp,P.chp)&&s.n[1]===1&&s.p[1]===1&&s.h[1]!==-1;});
  const eu=st.find(function(s){return eq(s.hp,P.ehp)&&s.n[1]===1&&s.p[1]===1;});
  const c = cw.p[1]===1 ? 'Corner: white '+DIRS(cw.n)+'.' : (cw.n[1]===-1 ? 'Corner: solved.' : 'Corner: in slot, white '+DIRS(cw.n)+'.');
  let e;
  if(eg.p[1]!==1) e=eq(eg.n,eg.h)?' Edge: solved.':' Edge: in slot, flipped.';
  else { e=' Edge: top '+DIRS([eg.p[0],0,eg.p[2]]); e+=(cu&&eu)?'.':', '+P.front+' '+(eg.n[1]===1?'up':'on the side')+'.'; }
  const m=(cu&&eu)?(CNAME[cu.h.join(',')]===CNAME[eu.h.join(',')]?' Tops match.':' Tops differ.'):'';
  return c+e+m;
}
function ollTip(st,edgesOnly){
  const up=function(p){ return stickerAt(st,p,[0,1,0]).h[1]===1; };
  const e=EDGE_POS.filter(function(x){return up(x[1]);}).map(function(x){return x[0];});
  const c=CORNER_POS.filter(function(x){return up(x[1]);}).length;
  let top;
  if(e.length===0) top='Dot';
  else if(e.length===4) top='Cross';
  else if((e[0]==='front'&&e[1]==='back')||(e[0]==='right'&&e[1]==='left')) top='Line '+(e[0]==='front'?'front–back':'left–right');
  else top='L ('+e[0]+' + '+e[1]+')';
  if(edgesOnly) return top+'. Ignore the corners.';
  top+=', '+(c===0?'no corners':c===4?'all corners':c+(c===1?' corner':' corners'))+' up.';
  const bars=[], heads=[];
  SIDES.forEach(function(S){
    const k=S.cells.map(function(p){ return stickerAt(st,p,S.n).h[1]===1?1:0; }).join('');
    if(k==='111') bars.push(S.name.toLowerCase()); else if(k==='101') heads.push(S.name.toLowerCase());
  });
  return top+(bars.length?' Bar: '+bars.join(', ')+'.':'')+(heads.length?' Headlights: '+heads.join(', ')+'.':'');
}
function pllMoves(it){ // what the algorithm does to the top layer, in words
  const pairs=arrowPairs(it), isC=function(p){ return Math.abs(p[0])+Math.abs(p[2])===2; };
  const cs=pairs.filter(function(q){ return isC(q[0]); }), es=pairs.filter(function(q){ return !isC(q[0]); });
  const dir=function(list){ let cr=0; list.forEach(function(q){ cr+=q[0][0]*q[1][2]-q[0][2]*q[1][0]; }); return cr>0?'clockwise':'counter-clockwise'; };
  const adjC=function(){ return cs[0][0][0]===cs[0][1][0]||cs[0][0][2]===cs[0][1][2]; };
  const oppE=function(){ return es.every(function(q){ return q[0][0]===-q[1][0]&&q[0][2]===-q[1][2]; }); };
  const c=cs.length, e=es.length;
  if(c===0&&e===3) return 'Three edges cycle '+dir(es)+'; the corners are already solved.';
  if(c===0&&e===4) return (oppE()?'Opposite':'Neighbouring')+' edges swap in two pairs; the corners are already solved.';
  if(c===3&&e===0) return 'Three corners cycle '+dir(cs)+'; the edges are already solved.';
  if(c===4&&e===0) return 'The corners swap in two pairs; the edges are already solved.';
  if(c===2&&e===2) return 'Two '+(adjC()?'neighbouring':'diagonal')+' corners swap, and two '+(oppE()?'opposite':'neighbouring')+' edges swap.';
  if(c===3&&e===3) return 'Three corners and three edges cycle, so only one corner and one edge stay put.';
  return '';
}
function listAnd(a){ return a.length<3 ? a.join(' and ') : a.slice(0,-1).join(', ')+' and '+a[a.length-1]; }
function pllTip(st,it){
  const OPP={green:'blue',blue:'green',red:'orange',orange:'red'};
  const bars=[], heads=[], blocks=[]; let opp=0;
  SIDES.forEach(function(S){
    const f=S.cells.map(function(p){ return CNAME[stickerAt(st,p,S.n).h.join(',')]; }), n=S.name.toLowerCase();
    if(f[0]===f[1]&&f[1]===f[2]) bars.push(n);
    else if(f[0]===f[2]){ heads.push({n:n,opp:OPP[f[0]]===f[1]}); if(OPP[f[0]]===f[1]) opp++; }
    else if(f[0]===f[1]) blocks.push(n+' ('+S.ends[0]+' two match)');
    else if(f[1]===f[2]) blocks.push(n+' ('+S.ends[1]+' two match)');
  });
  const parts=[];
  if(bars.length) parts.push('Solved bar on the '+listAnd(bars)+'.');
  if(heads.length===4) parts.push('Headlights on all four sides, each with '+(opp===4?'the opposite':opp===0?'a neighbouring':'a different')+' colour between them.');
  else if(heads.length) parts.push('Headlights on the '+listAnd(heads.map(function(x){ return x.n; }))+(heads.every(function(x){ return x.opp; })?', with the opposite colour between them.':heads.every(function(x){ return !x.opp; })?', with a neighbouring colour between them.':'.'));
  if(blocks.length) parts.push((blocks.length===1?'Two-sticker block on the ':'Two-sticker blocks on the ')+listAnd(blocks)+'.');
  if(!parts.length) parts.push('No bars, headlights or blocks: every side shows three different colours.');
  const mv=it?pllMoves(it):'';
  return parts.join(' ')+(mv?' '+mv:'');
}
function tipFor(it,kind,st){ return kind==='f2l'?f2lTip(st,it):kind==='oll'?ollTip(st,isEdgeOnly(it)):pllTip(st,it); }
// F2L: name and group every case from where its two pieces sit
const F2L_GROUPS=['Basic inserts','Corner on top, white facing sideways','Corner on top, white facing up','Edge already in the slot','Corner already in the slot','Both pieces in the slot'];
F2L.forEach(function(it){
  const st=baseCaseState(it);
  const cw=st.find(function(s){return eq(s.hp,[1,-1,1])&&s.h[1]===-1;}), eg=st.find(function(s){return eq(s.hp,[1,0,1])&&s.h[2]===1;});
  const cTop=cw.p[1]===1, eTop=eg.p[1]===1;
  const cName=cTop?'White '+DIRS(cw.n):(cw.n[1]===-1?'Corner solved':'Corner twisted, white '+DIRS(cw.n));
  const eName=eTop?'edge '+DIRS([eg.p[0],0,eg.p[2]])+(eg.n[1]===1?', {F} up':', {F} on the side'):(eg.n[2]===1?'edge solved':'edge flipped');
  it.name=cName+', '+eName; it.nameLong=cName+(cTop?' ('+(cw.p[2]===1?'front':'back')+'-'+(cw.p[0]===1?'right':'left')+' corner)':'')+', '+eName;
  it.group = it.alg.split(' ').length<=3 ? F2L_GROUPS[0] : (cTop&&eTop) ? (cw.n[1]===1?F2L_GROUPS[2]:F2L_GROUPS[1]) : cTop ? F2L_GROUPS[3] : eTop ? F2L_GROUPS[4] : F2L_GROUPS[5];
});
F2L.forEach(function(it){ if(F2L.filter(function(x){ return x.name===it.name; }).length>1) it.dup=true; });
F2L.forEach(function(it){ it.nameT=it.dup?it.nameLong:it.name; });
// F2L colours: a whole-cube turn before the case is set up decides which pair belongs in the front-right slot.
const F2L_PRE={};
['','y','y2',"y'"].forEach(function(pre){ F2L_PRE[stickerAt(applyAlg(solvedCube(),parseAlg(pre)),[0,0,1],[0,0,1]).h.join(',')]=pre; });
let f2lFront=load('cfop-f2lfront','0,0,1'); if(!(f2lFront in F2L_PRE)) f2lFront='0,0,1';
function slotPre(pre,slot){ // keep the same coloured pair when the slot changes: turn the colours, not the pair
  if(!slot||slot==='fr') return pre||''; const want=f2lPair(pre,'fr').chp, all=['','y','y2',"y'"];
  for(let i=0;i<4;i++) if(eq(f2lPair(all[i],slot).chp,want)) return all[i];
  return pre||'';
}
function f2lSetPre(it,pre){ it.pre0=pre||''; const eff=pre||''; if(eff){ VAR[it.id]=eff; VAR[it.id+'-alt']=eff; } else { delete VAR[it.id]; delete VAR[it.id+'-alt']; } it.name=it.nameT.replace('{F}',f2lPair(pre).front); }
function f2lPressed(){ $('f2lPick').querySelectorAll('button').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.c===f2lFront?'true':'false'); }); }
function setF2lFront(k,draw){ f2lFront=k; save('cfop-f2lfront',k); F2L.forEach(function(it){ f2lSetPre(it,F2L_PRE[k]); }); f2lPressed(); if(draw) renderSet('f2l'); }
['0,0,1','1,0,0','0,0,-1','-1,0,0'].forEach(function(k){
  const b=document.createElement('button'); b.type='button'; b.dataset.c=k; b.style.background=CASE_COL[k]; b.setAttribute('aria-label','Show every case with '+CNAME[k]+' in front');
  b.addEventListener('click',function(){ setF2lFront(k,true); }); $('f2lPick').appendChild(b);
});
setF2lFront(f2lFront,false);
function f2lSlotUI(){
  $('f2lSlots').querySelectorAll('button').forEach(function(b){ b.classList.toggle('on',b.dataset.slot===f2lSlot); b.setAttribute('aria-pressed',b.dataset.slot===f2lSlot?'true':'false'); });
  const n=$('f2lSlotNote'); n.hidden=f2lSlot==='fr';
  n.textContent=f2lSlot==='fl'?'Front-left slot: every case is the mirror image of the front-right one, solved with the left hand. No cube turn needed.':f2lSlot==='br'?'Back-right slot: the same cases inserted at the back with R and B turns, no cube turn. The cube is drawn from the front, the way you hold it, so the slot is at the back. Drag a cube to look behind it.':'Back-left slot: the same cases inserted at the back with L and B turns, no cube turn. The cube is drawn from the front, the way you hold it, so the slot is at the back. Drag a cube to look behind it.';
}
$('f2lSlots').querySelectorAll('button').forEach(function(b){ b.addEventListener('click',function(){
  f2lSlot=b.dataset.slot; save('cfop-f2lslot',f2lSlot); F2L.forEach(function(it){ delete SETUP_NOW[it.id]; f2lSetPre(it,it.pre0); }); f2lSlotUI(); renderSet('f2l');
}); });
f2lSlotUI();
$('f2lShuffle').addEventListener('click',function(){
  const pres=['','y','y2',"y'"]; F2L.forEach(function(it){ f2lSetPre(it,pres[Math.floor(Math.random()*4)]); });
  f2lFront=''; f2lPressed(); renderSet('f2l');
});
F2L.sort(function(a,b){ return F2L_GROUPS.indexOf(a.group)-F2L_GROUPS.indexOf(b.group); });
F2L.forEach(function(it,n){ it.label='F2L '+(n+1); });
(function(){ // carry over ticks and times from the earlier 13-case list
  let changed=false;
  F2L_OLD.forEach(function(o){
    if(!learned[o[0]] && !algTimes[o[0]]) return;
    const cs=applyAlg(solvedCube(),invertAlg(parseAlg(o[1])));
    const hit=F2L.find(function(it){ return ['','U','U2',"U'"].some(function(a){ return applyAlg(cs,parseAlg(a+' '+it.alg)).every(function(s){ return s.hp[1]>0||(eq(s.p,s.hp)&&eq(s.n,s.h)); }); }); });
    if(hit){ if(learned[o[0]]) learned[hit.id]=1; if(algTimes[o[0]]) algTimes[hit.id]=(algTimes[hit.id]||[]).concat(algTimes[o[0]]); }
    delete learned[o[0]]; delete algTimes[o[0]]; changed=true;
  });
  if(changed){ save('cfop-learned',learned); save('cfop-algtimes',algTimes); }
})();
const GROUP_NOTES={
  'Corner on top, white facing sideways':'Compare the two stickers facing up. If they match, the pieces go in as a joined pair; if they differ, they meet as the slot opens.',
  'Both pieces in the slot':'Something is stuck in the slot the wrong way round. Take the pair out with one trigger, then solve the case you get.',
  'Basic inserts':'Learn these four first. Every case below is turned into one of them.',
  'Corner on top, white facing up':'With white on top the corner cannot go straight in. The first moves turn it onto its side and leave a simpler case.',
  'Corner already in the slot':'Solved or twisted, the corner has to come out to meet its edge. Line the edge up first so the two pair up on the way out.',
  'Edge already in the slot':'The edge is in place or flipped. Bring the corner over the slot, then lift the edge out to meet it.',
  'Look 1: make the yellow cross':'Count the yellow edges on top: none, two in an L, or two in a line. Corners do not matter yet.',
  'Look 2: orient the corners':'Count the yellow corners on top, then check which way the others face. None: H or Pi. One: Sune or Anti-Sune. Two: Headlights, T or Bowtie.',
  'Look 1: place the corners':'Look for headlights. One side with headlights: T perm. No headlights anywhere: Y perm. Headlights on all four sides: corners are done.',
  'Look 2: place the edges':'One solved bar means a U perm; the arrows show which direction. No bar: H if every edge shows the opposite colour, Z if it shows a neighbouring colour.'
};
const OPEN_CARD={};
function renderSet(kind){
  const host=$('list-'+kind); host.innerHTML='';
  const setKey = kind==='f2l' ? 'f2l' : chosen[kind];
  if(kind!=='f2l') ['2','f'].forEach(function(x){ $('seg-'+kind+x).classList.toggle('on',setKey===kind+x); });
  const groups=[]; SETS[setKey].forEach(function(it){ if(kind==='f2l') it=slotItem(it); if(!groups.length||groups[groups.length-1].name!==it.group) groups.push({name:it.group,items:[]}); groups[groups.length-1].items.push(it); });
  groups.forEach(function(g){
    const sec=document.createElement('div'); sec.className='group';
    sec.innerHTML='<h3>'+g.name+'</h3>'+(GROUP_NOTES[g.name]?'<p class="gnote">'+GROUP_NOTES[g.name]+'</p>':'');
    const grid=document.createElement('div'); grid.className='cards';
    g.items.forEach(function(it){
      const st=caseState(it), col=colFor(it,kind);
      const card=document.createElement('div'); card.className='card'+(learned[it.id]?' done':'')+(fav[it.id]?' fav':''); card.id='card-'+it.id;
      card.innerHTML='<div class="head" role="button" tabindex="0" aria-expanded="false"><div class="fig">'+(kind==='f2l'?'':topSVG(st,col,104,kind==='pll'?arrowPairs(it):null))+'</div><h4>'+(it.label||it.name)+'</h4></div>'+
        '<button type="button" class="star" aria-label="Star this case" aria-pressed="'+(fav[it.id]?'true':'false')+'">★</button>'+
        '<div class="body" hidden>'+(it.label?'<div class="full">'+it.name+'</div>':'')+
        '<div class="desc"><b>Recognise:</b> '+tipFor(it,kind,st)+'</div>'+
        '<button type="button" class="alg">'+algHTML(it.alg)+'</button>'+
        (ALTS[it.id]?'<details class="mine others"><summary>Other algorithms</summary><div class="otherlist"></div></details>':'')+
        (it.alt?'<div class="altrow"><span>Another way</span><button type="button" class="stepalt">Step through</button></div><button type="button" class="alg">'+algHTML(it.alt)+'</button>':'')+
        '<div class="minebox"></div>'+
        '<div class="setup"><span>Setup</span><code>'+setupText(it)+'</code><button type="button" class="resetup">New setup</button></div>'+
        '<div class="best" id="best-'+it.id+'">'+bestText(it.id)+'</div>'+
        '<div class="row"><div class="btns"><button type="button" class="step">Step through</button><button type="button" class="time">Time it</button></div><label><input type="checkbox" id="lr-'+it.id+'"'+(learned[it.id]?' checked':'')+'> Learned</label></div></div>';
      if(kind==='f2l'){ const ft=new Turner(card.querySelector('.fig'),124,col); ft.host.style.touchAction='pan-y'; ft.home=slotView(it.slot); ft.view=slotView(it.slot); ft.set(st); }
      (function(){ // personal algorithm and note
        const box=card.querySelector('.minebox'), mine=it.slot?{}:(custom[it.id]||{}), chk=mine.alg?solvesCase(it,kind,mine.alg):null; if(it.slot) box.hidden=true;
        box.innerHTML=(mine.alg?'<div class="altrow"><span>My algorithm</span><button type="button" class="stepmine">Step through</button></div><button type="button" class="alg myalgshow"></button><div class="minestat '+(chk?'ok':'bad')+'"></div>':'')+
          (mine.note?'<div class="mynote"></div>':'')+
          '<details class="mine"><summary>'+(mine.alg||mine.note?'Change my algorithm or note':'Add my own algorithm or note')+'</summary><label>My algorithm<input type="text" class="myalg" autocomplete="off" spellcheck="false" placeholder="R U R\' U\' ..."></label><label>My note<textarea class="mynotein" rows="2"></textarea></label><button type="button" class="savemine">Save</button></details>';
        if(mine.alg){ box.querySelector('.myalgshow').textContent=mine.alg;
          box.querySelector('.minestat').textContent=chk?('Checked: it solves this case'+(chk.pre?' after a '+chk.pre+' turn.':'.')):'This does not solve the pictured case here. Check for a typo; cube rotations such as y are not followed.';
          box.querySelector('.stepmine').addEventListener('click',function(){ openPlayer({id:it.id+'-mine',name:it.name+' · my algorithm',alg:((chk&&chk.pre)?chk.pre+' ':'')+mine.alg},kind); }); }
        if(mine.note) box.querySelector('.mynote').textContent=mine.note;
        box.querySelector('.myalg').value=mine.alg||''; box.querySelector('.mynotein').value=mine.note||'';
        box.querySelector('.savemine').addEventListener('click',function(){
          const a=box.querySelector('.myalg').value.trim(), n=box.querySelector('.mynotein').value.trim();
          if(a||n) custom[it.id]={alg:a,note:n}; else delete custom[it.id];
          save('cfop-custom',custom); renderSet(kind);
        });
      })();
      const head=card.querySelector('.head'), body=card.querySelector('.body');
      const setOpen=function(open,scroll){
        if(open) host.querySelectorAll('.card.open').forEach(function(c){ if(c!==card){ c.classList.remove('open'); c.querySelector('.body').hidden=true; c.querySelector('.head').setAttribute('aria-expanded','false'); } });
        card.classList.toggle('open',open); body.hidden=!open; head.setAttribute('aria-expanded',open?'true':'false');
        OPEN_CARD[kind]=open?it.id:null;
        if(open&&scroll){ try{ card.scrollIntoView({block:'nearest'}); }catch(e){} }
      };
      head.addEventListener('click',function(){ setOpen(!card.classList.contains('open'),true); });
      head.addEventListener('keydown',function(e){ if(e.target===head&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); e.stopPropagation(); setOpen(!card.classList.contains('open'),true); } });
      if(OPEN_CARD[kind]===it.id) setOpen(true,false);
      card.querySelectorAll('.alg').forEach(function(a){ a.addEventListener('click',function(e){ e.currentTarget.classList.add('shown'); }); });
      if(it.alt) card.querySelector('.stepalt').addEventListener('click',function(){ openPlayer({id:it.id+'-alt',name:it.name+' · another way',alg:it.alt,slot:it.slot},kind); });
      card.querySelector('.step').addEventListener('click',function(){ openPlayer(it,kind); });
      card.querySelector('.star').addEventListener('click',function(e){
        if(fav[it.id]) delete fav[it.id]; else fav[it.id]=1; save('cfop-fav',fav);
        card.classList.toggle('fav',!!fav[it.id]); e.currentTarget.setAttribute('aria-pressed',fav[it.id]?'true':'false'); favApply(kind);
      });
      card.querySelector('.resetup').addEventListener('click',function(){ SETUP_NOW[it.id]=randomSetup(it,kind); card.querySelector('.setup code').textContent=setupText(it); });
      if(ALTS[it.id]){
        const ol=card.querySelector('.otherlist'), a0=it.alg0||it.alg;
        [a0].concat(ALTS[it.id]).filter(function(a){ return a!==it.alg; }).forEach(function(a){
          const row=document.createElement('div'); row.className='other';
          row.innerHTML='<button type="button" class="alg shown">'+algHTML(a)+'</button><div class="btns"><button type="button" class="usemain">Use as main</button><button type="button" class="stepo">Step through</button></div>';
          row.querySelector('.usemain').addEventListener('click',function(){ if(a===a0) delete mainSel[it.id]; else mainSel[it.id]=a; save('cfop-main',mainSel); applyMain(); delete SETUP_NOW[it.id]; renderSet(kind); });
          row.querySelector('.stepo').addEventListener('click',function(){ const id=it.id+'-o'; if(VAR[it.id]) VAR[id]=VAR[it.id]; else delete VAR[id]; openPlayer({id:id,name:it.name+' · other algorithm',alg:a,alg0:a0},kind); });
          ol.appendChild(row);
        });
        if(it.alg!==a0){ const tag=document.createElement('div'); tag.className='maintag'; tag.textContent='Your main algorithm'; card.querySelector('.body .alg').before(tag); }
      }
      card.querySelector('.time').addEventListener('click',function(){ openPlayer(it,kind); $('pPad').focus(); $('pPad').scrollIntoView({block:'nearest'}); });
      card.querySelector('.row input').addEventListener('change',function(e){ if(e.target.checked) learned[it.id]=1; else delete learned[it.id]; save('cfop-learned',learned); card.classList.toggle('done',e.target.checked); meters(); });
      grid.appendChild(card);
    });
    sec.appendChild(grid); host.appendChild(sec);
  });
  favApply(kind);
}
const FAV_ONLY={};
function favApply(kind){
  const host=$('list-'+kind), on=!!FAV_ONLY[kind]; host.classList.toggle('only-fav',on);
  const note=$('favnone-'+kind); if(note) note.hidden=!(on&&!host.querySelector('.card.fav'));
}
function goCase(it,kind){ // open one case card from anywhere
  if(kind!=='f2l'){ const inSet=SETS[chosen[kind]].some(function(x){ return x.id===it.id; }); if(!inSet){ chosen[kind]=SETS[kind+'2'].some(function(x){ return x.id===it.id; })?kind+'2':kind+'f'; save('cfop-sets',chosen); } }
  FAV_ONLY[kind]=false; const cb=document.querySelector('[data-favonly="'+kind+'"]'); if(cb) cb.checked=false;
  OPEN_CARD[kind]=it.id; renderSet(kind);
  const show=function(){ const c=$('card-'+it.id); if(c){ try{ c.scrollIntoView({block:'center'}); }catch(e){} c.classList.add('flash'); setTimeout(function(){ c.classList.remove('flash'); },1400); } };
  if(location.hash==='#'+kind) show(); else { location.hash='#'+kind; setTimeout(show,60); }
}
function meters(){
  const count=function(k){ return SETS[k].filter(function(it){return learned[it.id];}).length; };
  $('m-f2l').style.width=(100*count('f2l')/F2L.length)+'%'; $('c-f2l').textContent=count('f2l')+' / '+F2L.length+' learned';
  ['oll','pll'].forEach(function(k){
    const full=SETS[k+'f'].length, two=SETS[k+'2'].length;
    $('m-'+k).style.width=(100*count(k+'f')/full)+'%';
    $('c-'+k).textContent='2-look '+count(k+'2')+' / '+two+' · full '+count(k+'f')+' / '+full;
  });
}
// PLL page colours: a whole-cube turn before the case is set up decides which colour is at the back.
const PLL_PRE={};
['','y','y2',"y'"].forEach(function(pre){ PLL_PRE[stickerAt(applyAlg(solvedCube(),parseAlg(pre)),[0,0,-1],[0,0,-1]).h.join(',')]=pre; });
let pllBack=load('cfop-pllback','0,0,-1'); if(!(pllBack in PLL_PRE)) pllBack='0,0,-1';
function pllPressed(){ $('pllPick').querySelectorAll('button').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.c===pllBack?'true':'false'); }); }
function setPllBack(k,draw){
  pllBack=k; if(k) save('cfop-pllback',k);
  if(k) PLL_FULL.forEach(function(it){ if(PLL_PRE[k]) VAR[it.id]=PLL_PRE[k]; else delete VAR[it.id]; });
  pllPressed(); if(draw) renderSet('pll');
}
['0,0,-1','0,0,1','-1,0,0','1,0,0'].forEach(function(k){
  const b=document.createElement('button'); b.type='button'; b.dataset.c=k; b.style.background=CASE_COL[k]; b.setAttribute('aria-label','Show every case with '+CNAME[k]+' at the back');
  b.addEventListener('click',function(){ setPllBack(k,true); }); $('pllPick').appendChild(b);
});
setPllBack(pllBack,false);
$('pllShuffle').addEventListener('click',function(){
  PLL_FULL.forEach(function(it){ let pre=''; while(!pre) pre=(AUFS[Math.floor(Math.random()*4)].replace(/U/g,'y')+' '+AUFS[Math.floor(Math.random()*4)]).trim(); VAR[it.id]=pre; });
  pllBack=''; pllPressed(); renderSet('pll');
});
document.querySelectorAll('.seg button[data-set]').forEach(function(b){
  b.addEventListener('click',function(){ const k=b.dataset.set.slice(0,3); chosen[k]=b.dataset.set; save('cfop-sets',chosen); renderSet(k); });
});
document.querySelectorAll('.recallBox').forEach(function(box){
  box.addEventListener('change',function(){
    const view=box.closest('.view'); view.classList.toggle('recall',box.checked);
    view.querySelectorAll('.alg.shown').forEach(function(a){a.classList.remove('shown');});
  });
});

// ---- Step-through player
const player={item:null,kind:null,tokens:[],idx:0,playing:false,wait:0};
const pTurner=new Turner($('pIso'),250,colorer('full'));
function playerState(){ return applyAlg(caseState(player.item),player.tokens.slice(0,player.idx)); }
function drawPlayerUI(withTop){
  if(withTop) $('pTop').innerHTML=player.kind==='f2l'?'':topSVG(playerState(),colFor(player.item,player.kind),150,false);
  const tf=player.flags||[];
  $('pChips').innerHTML=player.tokens.map(function(t,i){ return '<span class="'+(i<player.idx-1?'past':i===player.idx-1?'cur':'')+(tf[i]?' tg':'')+'"'+(tf[i]?' title="'+tf[i]+'"':'')+'>'+t.text+'</span>'; }).join('');
  $('pCount').textContent=player.idx+' / '+player.tokens.length;
  if(player.item.stages){ const at=Math.max(0,player.idx-1), g=player.item.stages.find(function(x){ return at>=x.from&&at<x.to; }); $('pSub').textContent=player.idx>=player.tokens.length?'Solved':(g?g.label:''); }
  $('pNext').disabled=player.idx>=player.tokens.length; $('pBack').disabled=player.idx<=0;
}
function stopPlay(){ player.playing=false; clearTimeout(player.wait); $('pPlay').textContent='Play'; }
function stepForward(cb){
  if(player.idx>=player.tokens.length) return;
  const tok=player.tokens[player.idx]; player.idx++; drawPlayerUI(false);
  pTurner.turn(tok,function(){ drawPlayerUI(true); if(cb) cb(); });
}
function openPlayer(it,kind){
  stopPlay(); player.item=it; player.kind=kind; player.tokens=parseAlg(it.alg); player.idx=0; player.flags=it.stages?[]:trigFlags(it.alg);
  $('pTitle').textContent=it.name; $('pSub').textContent=it.stages?'':it.alg; $('pSetup').textContent=it.stages?'':setupText(it); algTimer.reset(); drawAlgStats();
  $('pTimeBox').hidden=!!it.stages; $('pTip').hidden=!!it.stages;
  pTurner.home=slotView(it.slot); pTurner.view=slotView(it.slot); pTurner.set(caseState(it),colFor(it,kind)); drawPlayerUI(true);
  if(!it.stages){ const pat=it.note?'':patternLine(it.alg); $('pTip').innerHTML=(it.note?it.note:'<b>Recognise:</b> '+tipFor(it,kind,caseState(it)))+(pat?'<br><b>Pattern:</b> '+pat:''); }
  const d=$('player'); try{ d.showModal(); }catch(e){ d.setAttribute('open',''); }
}
$('pNext').addEventListener('click',function(){ stopPlay(); stepForward(); });
$('pBack').addEventListener('click',function(){
  stopPlay(); if(player.idx<=0) return;
  pTurner.finish();
  const tok=invertAlg([player.tokens[player.idx-1]])[0]; player.idx--; drawPlayerUI(false);
  pTurner.turn(tok,function(){ drawPlayerUI(true); });
});
$('pReset').addEventListener('click',function(){ stopPlay(); player.idx=0; pTurner.set(caseState(player.item)); drawPlayerUI(true); });
$('pPlay').addEventListener('click',function(){
  if(player.playing){ stopPlay(); return; }
  if(player.idx>=player.tokens.length){ player.idx=0; pTurner.set(caseState(player.item)); drawPlayerUI(true); }
  player.playing=true; $('pPlay').textContent='Pause';
  const go=function(){
    if(!player.playing) return;
    if(player.idx>=player.tokens.length){ stopPlay(); return; }
    stepForward(function(){ if(player.playing) player.wait=setTimeout(go,160/SPEED); });
  };
  player.wait=setTimeout(go,250);
});
SPEED=Number(load('cfop-speed',1))||1; $('pSpeed').value=String(SPEED); if(!$('pSpeed').value){ SPEED=1; $('pSpeed').value='1'; }
$('pSpeed').addEventListener('change',function(e){ SPEED=Number(e.target.value)||1; save('cfop-speed',SPEED); });
$('pClose').addEventListener('click',function(){ stopPlay(); const d=$('player'); try{ d.close(); }catch(e){ d.removeAttribute('open'); } });
$('player').addEventListener('close',function(){ stopPlay(); algTimer.reset(); });

// ---- Move playground
const playTurner=new Turner($('playCube'),230,colorer('full'));
["R","R'","L","L'","U","U'","D","D'","F","F'","B","B'","M","M'","r","r'","x","y","z"].forEach(function(mv){
  const b=document.createElement('button'); b.type='button'; b.textContent=mv;
  b.addEventListener('click',function(){ playTurner.turn(parseAlg(mv)[0]); });
  $('playPad').appendChild(b);
});
$('playReset').addEventListener('click',function(){ playTurner.set(solvedCube()); });

// ---- Timer
const FACES=['U','D','R','L','F','B'];
function makeScramble(){
  const out=[]; let last=-1, prev=-1;
  while(out.length<20){
    const f=Math.floor(Math.random()*6);
    if(f===last) continue;
    if((f>>1)===(last>>1) && f===prev) continue;
    out.push(FACES[f]+['',"'",'2'][Math.floor(Math.random()*3)]); prev=last; last=f;
  }
  return out.join(' ');
}
function newScramble(){ const s=makeScramble(); $('scramble').textContent=s; $('net').innerHTML=netSVG(applyAlg(solvedCube(),parseAlg(s)),colorer('full',SCR_COL),17); }
function fmt(ms){ if(ms==null) return '–'; const s=ms/1000; if(s<60) return s.toFixed(2); const m=Math.floor(s/60); return m+':'+(s-m*60).toFixed(2).padStart(5,'0'); }
const TCFG=Object.assign({inspect:false,splits:false},load('cfop-timer-cfg',{}));
const STAGES4=['Cross','F2L','OLL','PLL'];
function eff(t){ return t.pen==='dnf'?Infinity:t.ms+(t.pen===2?2000:0); }
function fmtSolve(t){ return t.pen==='dnf'?'DNF':fmt(eff(t))+(t.pen===2?'+':''); }
function fmtAvg(v){ return v==null?'–':v===Infinity?'DNF':fmt(v); }
function avgOf(n,list){ list=list||times; if(list.length<n) return null; const a=list.slice(-n).map(eff).sort(function(x,y){return x-y;}).slice(1,-1); return a.reduce(function(x,y){return x+y;},0)/a.length; }
function drawTimes(){
  const good=times.map(eff).filter(isFinite);
  $('s-n').textContent=times.length;
  $('s-best').textContent=good.length?fmt(Math.min.apply(null,good)):'–';
  $('s-ao5').textContent=fmtAvg(avgOf(5)); $('s-ao12').textContent=fmtAvg(avgOf(12));
  $('noTimes').style.display=times.length?'none':'';
  const sp=times.slice(-12).filter(function(t){ return t.sp&&t.sp.length===4&&t.pen!=='dnf'; });
  $('tSplitAvg').textContent=sp.length?'Average splits over the last '+sp.length+(sp.length===1?' split solve: ':' split solves: ')+STAGES4.map(function(n,i){ return n+' '+fmt(sp.reduce(function(a,t){ return a+t.sp[i]; },0)/sp.length); }).join(' · '):'';
  const sel=$('tSess'); sel.innerHTML=''; Object.keys(sess.list).forEach(function(k){ const o=document.createElement('option'); o.value=k; o.textContent=k+' ('+sess.list[k].length+')'; sel.appendChild(o); }); sel.value=sess.cur;
  const ul=$('times'); ul.innerHTML='';
  times.slice().reverse().forEach(function(t,ri){
    const i=times.length-1-ri, li=document.createElement('li');
    li.innerHTML='<span>'+(i+1)+'.</span><b></b><small></small><span class="tb"></span>';
    li.querySelector('b').textContent=fmtSolve(t);
    li.querySelector('small').textContent=(t.sp&&t.sp.length===4)?t.sp.map(function(x){ return fmt(x); }).join(' / '):'';
    const add=function(label,aria,fn,on){ const b=document.createElement('button'); b.type='button'; b.textContent=label; b.setAttribute('aria-label',aria+' '+(i+1)); if(on) b.setAttribute('aria-pressed','true'); b.addEventListener('click',fn); li.querySelector('.tb').appendChild(b); };
    add('+2','Plus two on solve',function(){ t.pen=t.pen===2?0:2; saveTimes(); drawTimes(); },t.pen===2);
    add('DNF','Did not finish, solve',function(){ t.pen=t.pen==='dnf'?0:'dnf'; saveTimes(); drawTimes(); },t.pen==='dnf');
    if(t.scr) add('Solver','Show a CFOP solution for solve',function(){ $('sScr').value=t.scr; location.hash='#solver'; applyScrambleText(t.scr); });
    add('Delete','Delete solve',function(){ times.splice(i,1); saveTimes(); drawTimes(); });
    ul.appendChild(li);
  });
}
function makeTimer(pad,onDone){
  const T={mode:'idle',t0:0,raf:0,swallow:false};
  const tick=function(){ pad.textContent=fmt(performance.now()-T.t0); T.raf=requestAnimationFrame(tick); };
  const api={
    press:function(){
      if(T.mode==='run'){
        cancelAnimationFrame(T.raf); const ms=Math.round(performance.now()-T.t0);
        pad.textContent=fmt(ms); pad.className='tpad'; T.mode='idle'; T.swallow=true; onDone(ms);
      } else if(T.mode==='idle'){ T.mode='armed'; pad.className='tpad armed'; pad.textContent='0.00'; }
    },
    release:function(){
      if(T.swallow){ T.swallow=false; return; }
      if(T.mode==='armed'){ T.mode='run'; pad.className='tpad run'; T.t0=performance.now(); tick(); }
    },
    reset:function(){ cancelAnimationFrame(T.raf); T.mode='idle'; T.swallow=false; pad.className='tpad'; pad.textContent='0.00'; }
  };
  pad.addEventListener('pointerdown',function(e){ e.preventDefault(); api.press(); });
  pad.addEventListener('pointerup',api.release);
  pad.addEventListener('pointercancel',function(){ if(T.mode==='armed') api.reset(); T.swallow=false; });
  pad.addEventListener('keydown',function(e){ if(e.code==='Enter') e.preventDefault(); });
  pad.addEventListener('click',function(e){ e.preventDefault(); });
  return api;
}
const MT={mode:'idle',t0:0,raf:0,swallow:false,i0:0,stage:0,sp:[],mark:0,pen:0}, tPad=$('padT');
function mtReset(){ cancelAnimationFrame(MT.raf); MT.mode='idle'; MT.swallow=false; MT.i0=0; tPad.className='tpad'; tPad.textContent='0.00'; $('tStage').textContent=''; }
function mtTick(){
  const now=performance.now();
  if(MT.mode==='run') tPad.textContent=fmt(now-MT.t0);
  else if(MT.i0){ const s=(now-MT.i0)/1000; tPad.textContent=s<15?String(Math.ceil(15-s)):s<17?'+2':'DNF'; }
  MT.raf=requestAnimationFrame(mtTick);
}
const mainTimer={
  press:function(){
    const now=performance.now();
    if(MT.mode==='run'){
      if(TCFG.splits&&MT.stage<3){ MT.sp.push(Math.round(now-MT.mark)); MT.mark=now; MT.stage++; $('tStage').textContent='Now: '+STAGES4[MT.stage]+'. Press when it is done.'; return; }
      cancelAnimationFrame(MT.raf); const ms=Math.round(now-MT.t0); if(TCFG.splits) MT.sp.push(Math.round(now-MT.mark));
      const solve={ms:ms,at:Date.now(),scr:$('scramble').textContent}; if(MT.pen) solve.pen=MT.pen; if(TCFG.splits) solve.sp=MT.sp.slice();
      times.push(solve); saveTimes(); tPad.textContent=fmtSolve(solve); tPad.className='tpad'; MT.mode='idle'; MT.i0=0; MT.swallow=true; $('tStage').textContent=''; drawTimes(); newScramble();
    } else if(MT.mode==='idle'){
      if(TCFG.inspect){ MT.mode='insp'; MT.i0=now; MT.swallow=true; tPad.className='tpad'; $('tStage').textContent='Inspection. Hold and release to start the solve.'; cancelAnimationFrame(MT.raf); mtTick(); }
      else { MT.mode='armed'; MT.i0=0; tPad.className='tpad armed'; tPad.textContent='0.00'; }
    } else if(MT.mode==='insp'){ MT.mode='armed'; tPad.className='tpad armed'; }
  },
  release:function(){
    if(MT.swallow){ MT.swallow=false; return; }
    if(MT.mode!=='armed') return;
    const now=performance.now(); MT.pen=0; if(MT.i0){ const s=(now-MT.i0)/1000; MT.pen=s>17?'dnf':s>15?2:0; }
    cancelAnimationFrame(MT.raf); MT.mode='run'; MT.i0=0; MT.t0=MT.mark=now; MT.stage=0; MT.sp=[]; tPad.className='tpad run';
    $('tStage').textContent=TCFG.splits?'Now: Cross. Press when it is done.':''; mtTick();
  }
};
tPad.addEventListener('pointerdown',function(e){ e.preventDefault(); mainTimer.press(); });
tPad.addEventListener('pointerup',mainTimer.release);
tPad.addEventListener('pointercancel',function(){ if(MT.mode==='armed'||MT.mode==='insp') mtReset(); MT.swallow=false; });
tPad.addEventListener('keydown',function(e){ if(e.code==='Enter') e.preventDefault(); });
tPad.addEventListener('click',function(e){ e.preventDefault(); });
document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&$('view-timer').classList.contains('on')&&(MT.mode==='insp'||MT.mode==='armed')) mtReset(); });
$('tInspect').checked=!!TCFG.inspect; $('tSplits').checked=!!TCFG.splits;
['tInspect','tSplits'].forEach(function(id){ $(id).addEventListener('change',function(){ TCFG.inspect=$('tInspect').checked; TCFG.splits=$('tSplits').checked; save('cfop-timer-cfg',TCFG); if(MT.mode!=='run') mtReset(); }); });
$('tSess').addEventListener('change',function(){ if(!sess.list[$('tSess').value]) return; sess.cur=$('tSess').value; times=sess.list[sess.cur]; saveTimes(); drawTimes(); });
$('tNewSess').addEventListener('click',function(){ let n=Object.keys(sess.list).length+1; while(sess.list['Session '+n]) n++; sess.list['Session '+n]=[]; sess.cur='Session '+n; times=sess.list[sess.cur]; saveTimes(); drawTimes(); });
$('tDelSess').addEventListener('click',function(){ const keys=Object.keys(sess.list); if(keys.length<=1){ times.length=0; } else { delete sess.list[sess.cur]; sess.cur=Object.keys(sess.list)[0]; times=sess.list[sess.cur]; } saveTimes(); drawTimes(); });
function listAvg(a,n){ if(a.length<n) return null; const x=a.slice(-n).sort(function(p,q){return p-q;}).slice(1,-1); return x.reduce(function(p,q){return p+q;},0)/x.length; }
function drawAlgStats(){
  const id=player.item.id, a=algTimes[id]||[];
  $('a-n').textContent=a.length; $('a-best').textContent=a.length?fmt(Math.min.apply(null,a)):'–'; $('a-ao5').textContent=fmt(listAvg(a,5));
  $('a-last').textContent=a.length ? 'Last: '+a.slice(-5).reverse().map(fmt).join('  ') : 'Hold Space and release to start, press Space to stop. On a phone, tap the time.';
  const badge=$('best-'+id); if(badge) badge.textContent=bestText(id);
}
const algTimer=makeTimer($('pPad'),function(ms){
  const id=player.item.id; (algTimes[id]=algTimes[id]||[]).push(ms); if(algTimes[id].length>100) algTimes[id].shift();
  save('cfop-algtimes',algTimes); drawAlgStats();
});
$('a-clear').addEventListener('click',function(e){ delete algTimes[player.item.id]; save('cfop-algtimes',algTimes); algTimer.reset(); drawAlgStats(); e.currentTarget.blur(); });
function activeTimer(){ if($('player').open) return player.item&&player.item.stages?null:algTimer; if($('view-timer').classList.contains('on')) return mainTimer; if($('view-attack').classList.contains('on')) return attackTimer; return null; }
document.addEventListener('keydown',function(e){
  if(e.code!=='Space') return; const t=activeTimer(); if(!t) return;
  e.preventDefault(); if(!e.repeat) t.press();
});
document.addEventListener('keyup',function(e){
  if(e.code!=='Space') return; const t=activeTimer(); if(!t) return;
  e.preventDefault(); t.release();
});
$('newScr').addEventListener('click',function(e){ newScramble(); e.currentTarget.blur(); });
$('clearT').addEventListener('click',function(e){ times.length=0; saveTimes(); drawTimes(); e.currentTarget.blur(); });

// ---- Cross trainer
const CT={st:null,scr:'',sol:null,play:0};
const cTurner=new Turner($('cCube'),220,colorer('full')); cTurner.home={yaw:DEF_VIEW.yaw,pitch:-0.5}; cTurner.view={yaw:DEF_VIEW.yaw,pitch:-0.5};
function cColor(){
  if(!$('cOnly').checked) return colorer('full');
  return function(s){ const k=Math.abs(s.hp[0])+Math.abs(s.hp[1])+Math.abs(s.hp[2]); return (k===1||(k===2&&s.hp[1]===-1))?CASE_COL[s.h.join(',')]:'var(--dim)'; };
}
function cNew(){ CT.play++; CT.scr=makeScramble(); CT.st=scrambledState(CT.scr); CT.sol=null; $('cScr').textContent=CT.scr; cTurner.set(CT.st,cColor()); $('cSol').textContent='Plan the cross, then press “Show the shortest cross”.'; $('cPlay').hidden=true; }
$('cNew').addEventListener('click',cNew);
$('cOnly').addEventListener('change',function(){ cTurner.set(cTurner.state,cColor()); });
$('cShow').addEventListener('click',function(){
  if(!CT.sol){ const r=SOLVER.solve(CT.st); CT.sol=r.ok?r.stages[0].moves:[]; }
  $('cSol').innerHTML='<b></b> <span class="alg"></span>'; $('cSol').querySelector('b').textContent=CT.sol.length?'Shortest cross, '+CT.sol.length+(CT.sol.length===1?' move:':' moves:'):'The cross is already solved.';
  $('cSol').querySelector('.alg').textContent=CT.sol.join(' '); $('cPlay').hidden=!CT.sol.length;
});
$('cPlay').addEventListener('click',function(){
  const id=++CT.play, toks=parseAlg(CT.sol.join(' ')); cTurner.set(CT.st,cColor());
  const step=function(n){ if(id!==CT.play||n>=toks.length) return; cTurner.turn(toks[n],function(){ setTimeout(function(){ step(n+1); },160/SPEED); }); };
  setTimeout(function(){ step(0); },300);
});

// ---- Solver
// ---- CFOP solver: optimal cross (search), F2L pairs (search over U turns and slot triggers), then OLL and PLL looked up from the card algorithms.
const SOLVER = (function(){
  const FACELETS = solvedCube(), FKEY = {};
  FACELETS.forEach(function(s,i){ FKEY[s.p.join(',')+'|'+s.n.join(',')] = i; });
  const fidx = function(p,n){ return FKEY[p.join(',')+'|'+n.join(',')]; };
  const PERM = {};
  ['U','D','R','L','F','B'].forEach(function(f){ ['',"2","'"].forEach(function(suf){
    const text=f+suf, after=applyAlg(FACELETS,parseAlg(text)), perm=new Uint8Array(54);
    after.forEach(function(s,i){ perm[i]=fidx(s.p,s.n); });
    PERM[text]=perm;
  }); });
  const MOVE_NAMES = Object.keys(PERM);
  // compact numbering of the 24 edge facelets and 24 corner facelets
  const EIDX=new Int8Array(54).fill(-1), CIDX=new Int8Array(54).fill(-1), EFACE=[], CFACE=[];
  FACELETS.forEach(function(s,i){
    const k=Math.abs(s.p[0])+Math.abs(s.p[1])+Math.abs(s.p[2]);
    if(k===2){ EIDX[i]=EFACE.length; EFACE.push(i); } else if(k===3){ CIDX[i]=CFACE.length; CFACE.push(i); }
  });
  function seqPerm(texts){ const p=new Uint8Array(54); for(let i=0;i<54;i++){ let f=i; for(const t of texts) f=PERM[t][f]; p[i]=f; } return p; }
  function current(state){ const cur=new Uint8Array(54); state.forEach(function(s){ cur[fidx(s.hp,s.h)]=fidx(s.p,s.n); }); return cur; }
  function simplify(texts){
    const out=[];
    texts.forEach(function(t){
      const face=t[0], amt=t[1]==='2'?2:t[1]==="'"?3:1, top=out[out.length-1];
      if(top && top.face===face){ top.amt=(top.amt+amt)%4; if(top.amt===0) out.pop(); }
      else out.push({face:face,amt:amt});
    });
    return out.map(function(m){ return m.face+(m.amt===2?'2':m.amt===3?"'":''); });
  }

  // Cross: breadth-first search over the four white edges (190,080 states), so the answer is the shortest possible.
  const CROSS_HOME=[[0,-1,1],[1,-1,0],[0,-1,-1],[-1,-1,0]].map(function(p){ return fidx(p,[0,-1,0]); });
  const EMOVE=MOVE_NAMES.map(function(m){ const t=new Uint8Array(24); for(let e=0;e<24;e++) t[e]=EIDX[PERM[m][EFACE[e]]]; return t; });
  function solveCross(state){
    const cur=current(state), enc=function(a){ return a[0]+24*(a[1]+24*(a[2]+24*a[3])); };
    const start=enc(CROSS_HOME.map(function(h){ return EIDX[cur[h]]; })), goal=enc(CROSS_HOME.map(function(h){ return EIDX[h]; }));
    if(start===goal) return [];
    const N=331776, parent=new Int32Array(N).fill(-1), via=new Uint8Array(N), queue=new Int32Array(N);
    let head=0, tail=0; queue[tail++]=start; parent[start]=start;
    while(head<tail){
      const s=queue[head++], a=s%24, b=Math.floor(s/24)%24, c=Math.floor(s/576)%24, d=Math.floor(s/13824);
      for(let m=0;m<18;m++){
        const t=EMOVE[m], n=t[a]+24*(t[b]+24*(t[c]+24*t[d]));
        if(parent[n]!==-1) continue;
        parent[n]=s; via[n]=m;
        if(n===goal){ const path=[]; let x=n; while(x!==start){ path.push(MOVE_NAMES[via[x]]); x=parent[x]; } return path.reverse(); }
        queue[tail++]=n;
      }
    }
    return null;
  }

  // F2L: for one slot, search over U turns and three-move triggers on the unsolved slots. Those never disturb the cross or finished pairs.
  const SLOTS=[
    {name:'front-right',x:1,z:1,trig:["R U R'","R U' R'","R U2 R'","F' U F","F' U' F","F' U2 F"]},
    {name:'front-left',x:-1,z:1,trig:["L' U L","L' U' L","L' U2 L","F U F'","F U' F'","F U2 F'"]},
    {name:'back-right',x:1,z:-1,trig:["R' U R","R' U' R","R' U2 R","B U B'","B U' B'","B U2 B'"]},
    {name:'back-left',x:-1,z:-1,trig:["L U L'","L U' L'","L U2 L'","B' U B","B' U' B","B' U2 B"]}
  ];
  function macro(text){ const texts=text.split(' '), p=seqPerm(texts), c=new Uint8Array(24), e=new Uint8Array(24);
    for(let i=0;i<24;i++){ c[i]=CIDX[p[CFACE[i]]]; e[i]=EIDX[p[EFACE[i]]]; }
    return {texts:texts,c:c,e:e,cost:texts.length}; }
  const UMACROS=["U","U2","U'"].map(macro);
  SLOTS.forEach(function(s){ s.macros=s.trig.map(macro); s.cHome=fidx([s.x,-1,s.z],[0,-1,0]); s.eHome=fidx([s.x,0,s.z],[0,0,s.z]); });
  function solvePair(state,slot,open){
    const cur=current(state), start=CIDX[cur[slot.cHome]]*24+EIDX[cur[slot.eHome]], goal=CIDX[slot.cHome]*24+EIDX[slot.eHome];
    let macros=UMACROS.slice(); open.forEach(function(s){ macros=macros.concat(s.macros); });
    const dist=new Float64Array(576).fill(Infinity), prev=new Int32Array(576).fill(-1), via=new Int32Array(576), done=new Uint8Array(576);
    dist[start]=0;
    for(;;){
      let u=-1; for(let i=0;i<576;i++) if(!done[i]&&dist[i]<Infinity&&(u<0||dist[i]<dist[u])) u=i;
      if(u<0) return null;
      if(u===goal) break;
      done[u]=1; const c=Math.floor(u/24), e=u%24;
      for(let k=0;k<macros.length;k++){ const m=macros[k], n=m.c[c]*24+m.e[e]; if(dist[u]+m.cost<dist[n]){ dist[n]=dist[u]+m.cost; prev[n]=u; via[n]=k; } }
    }
    let texts=[], x=goal; const chain=[]; while(x!==start){ chain.push(macros[via[x]].texts); x=prev[x]; }
    chain.reverse().forEach(function(t){ texts=texts.concat(t); });
    return simplify(texts);
  }

  const run=function(state,texts){ return applyAlg(state,parseAlg(texts.join(' '))); };
  const topDone=function(st){ return st.every(function(s){ return s.n[1]!==1||s.h[1]===1; }); };
  const allDone=function(st){ return st.every(function(s){ return eq(s.p,s.hp)&&eq(s.n,s.h); }); };
  const AUF=[[],["U"],["U2"],["U'"]];
  const algTexts=function(alg){ return parseAlg(alg).map(function(t){ return t.text; }); };

  function solve(state){
    const stages=[]; let st=state;
    const cross=solveCross(st);
    if(!cross) return {ok:false,msg:'The white edges cannot be placed. Check the colours of the edge pieces.'};
    stages.push({stage:'Cross',label:'Cross',moves:cross}); st=run(st,cross);
    let open=SLOTS.slice(), n=1;
    while(open.length){
      let best=null;
      open.forEach(function(slot){ const m=solvePair(st,slot,open); if(m && (!best||m.length<best.moves.length)) best={slot:slot,moves:m}; });
      if(!best) return {ok:false,msg:'A first-two-layers pair cannot be solved. Check the colours of the corners and edges.'};
      stages.push({stage:'F2L',label:'F2L pair '+n+' · '+best.slot.name+' slot',moves:best.moves,skipped:best.moves.length===0});
      st=run(st,best.moves); open=open.filter(function(s){ return s!==best.slot; }); n++;
    }
    // OLL
    let found=null;
    if(topDone(st)) found={moves:[],label:'OLL · already done',skipped:true};
    for(let k=0;k<4&&!found;k++){
      const s1=run(st,AUF[k]);
      for(const it of OLL_FULL){ const mv=algTexts(it.alg); if(topDone(run(s1,mv))){ found={moves:AUF[k].concat(mv),label:'OLL · '+it.name.replace('OLL ','case '),id:it.id}; break; } }
    }
    if(!found) return {ok:false,msg:'The last layer cannot be oriented, which means a corner is twisted or an edge is flipped. Check the colours you entered.'};
    stages.push({stage:'OLL',label:found.label,moves:found.moves,skipped:found.skipped,id:found.id}); st=run(st,found.moves);
    // PLL
    found=null;
    const list=[{name:null,alg:''}].concat(PLL_FULL);
    for(const it of list){
      const mv=algTexts(it.alg);
      for(let k=0;k<4&&!found;k++) for(let j=0;j<4&&!found;j++){
        const all=AUF[k].concat(mv,AUF[j]);
        if(allDone(run(st,all))) found={moves:it.name?all:simplify(all),label:it.name?'PLL · '+it.name:(simplify(all).length?'Final turn':'PLL · already done'),id:it.id,skipped:!it.name&&!simplify(all).length};
      }
      if(found) break;
    }
    if(!found) return {ok:false,msg:'The last layer cannot be finished, which means two pieces are swapped. Check the colours you entered.'};
    stages.push({stage:'PLL',label:found.label,moves:found.moves,skipped:found.skipped,id:found.id});
    return {ok:true,stages:stages,total:stages.reduce(function(a,s){ return a+s.moves.length; },0)};
  }

  // Build a cube state from painted colours. col maps "p|n" to the colour's home face normal, e.g. "0,1,0" for yellow.
  function fromColors(col){
    const count={}, cubies={};
    FACELETS.forEach(function(s){
      const c=col[s.p.join(',')+'|'+s.n.join(',')]; count[c]=(count[c]||0)+1;
      const k=s.p.join(','); (cubies[k]=cubies[k]||[]).push({s:s,h:c.split(',').map(Number)});
    });
    for(const k in count) if(count[k]!==9) return {ok:false,msg:'Each colour must appear exactly 9 times. Count the stickers of each colour again.'};
    if(Object.keys(count).length!==6) return {ok:false,msg:'Each colour must appear exactly 9 times. Count the stickers of each colour again.'};
    const used={}, state=[];
    for(const k in cubies){
      const hp=[0,0,0]; cubies[k].forEach(function(f){ for(let i=0;i<3;i++) hp[i]+=f.h[i]; });
      const want=cubies[k].length, got=hp.filter(function(v){ return Math.abs(v)===1; }).length, zero=hp.filter(function(v){ return v===0; }).length;
      if(got!==want||got+zero!==3) return {ok:false,msg:'One piece has two colours that can never be on the same piece (the same colour twice, or opposite colours). Check the stickers around it.'};
      const hk=hp.join(','); if(used[hk]) return {ok:false,msg:'The same piece appears twice. Check for a sticker painted the wrong colour.'}; used[hk]=1;
      cubies[k].forEach(function(f){ state.push({p:f.s.p.slice(),n:f.s.n.slice(),h:f.h,hp:hp}); });
    }
    return {ok:true,state:state};
  }
  // For a cube whose cross is done: a short solution for every pair that is not in its slot yet, shortest first.
  function pairs(state){
    const cur=current(state), open=SLOTS.filter(function(s){ return !(cur[s.cHome]===s.cHome&&cur[s.eHome]===s.eHome); });
    return open.map(function(s){ return {name:s.name,moves:solvePair(state,s,open)}; }).filter(function(x){ return x.moves; }).sort(function(a,b){ return a.moves.length-b.moves.length; });
  }
  function pairScramble(level){ // random inserts and U turns: the cross stays, the pairs and the top get mixed
    const U=["U","U2","U'"], pick=function(a){ return a[Math.floor(Math.random()*a.length)]; };
    const one=level==='last'?pick(SLOTS):null, n=level==='last'?3:5; let t=[];
    for(let i=0;i<n;i++){ t=t.concat(pick(U).split(' '),pick((one||pick(SLOTS)).trig).split(' ')); }
    t=t.concat(pick(U).split(' '));
    return simplify(t);
  }
  return {solve:solve, fromColors:fromColors, pairs:pairs, pairScramble:pairScramble};
})();

const fkey=function(p,n){ return p.join(',')+'|'+n.join(','); };
let sCol={}, sPaint='0,1,0', sResult=null, sView=[];
const sTurner=new Turner($('s3D'),220,function(s){ return CASE_COL[s.h.join(',')]||'var(--dim)'; });
sTurner.attr=function(s){ return typeof s.hp==='string' ? 'data-k="'+s.hp+'" ' : ''; };
function viewState(){
  const st=solvedCube().map(function(s){ const k=fkey(s.p,s.n), centre=Math.abs(s.p[0])+Math.abs(s.p[1])+Math.abs(s.p[2])===1;
    return {p:s.p,n:s.n,h:sCol[k]?sCol[k].split(',').map(Number):[0,0,0],hp:centre?null:k}; });
  return applyAlg(st,sView);
}
function colorsFromState(st){ const c={}; st.forEach(function(s){ c[fkey(s.p,s.n)]=s.h.join(','); }); return c; }
function drawSolverNet(){
  const c=26, faces=[
    {ox:3,oy:0,f:function(r,q){return [[q-1,1,r-1],[0,1,0]];}},
    {ox:0,oy:3,f:function(r,q){return [[-1,1-r,q-1],[-1,0,0]];}},
    {ox:3,oy:3,f:function(r,q){return [[q-1,1-r,1],[0,0,1]];}},
    {ox:6,oy:3,f:function(r,q){return [[1,1-r,1-q],[1,0,0]];}},
    {ox:9,oy:3,f:function(r,q){return [[1-q,1-r,-1],[0,0,-1]];}},
    {ox:3,oy:6,f:function(r,q){return [[q-1,-1,1-r],[0,-1,0]];}}
  ], names=['Top','Left','Front','Right','Back','Bottom'];
  let out='<svg width="'+(12*c+2)+'" height="'+(9*c+2)+'" viewBox="-1 -1 '+(12*c+2)+' '+(9*c+2)+'" style="max-width:100%;height:auto" role="group" aria-label="Your cube, unfolded. Click a sticker to paint it.">';
  faces.forEach(function(F,fi){ for(let r=0;r<3;r++) for(let q=0;q<3;q++){
    const a=F.f(r,q), k=fkey(a[0],a[1]), centre=(r===1&&q===1);
    out+='<rect class="st" '+(centre?'':'data-k="'+k+'" tabindex="0" role="button" aria-label="'+names[fi]+' face, row '+(r+1)+', column '+(q+1)+': '+(CNAME[sCol[k]]||'blank')+'" ')+'x="'+((F.ox+q)*c)+'" y="'+((F.oy+r)*c)+'" width="'+c+'" height="'+c+'" stroke-width="1.4" style="fill:'+(CASE_COL[sCol[k]]||'var(--dim)')+'"/>';
    if(centre) out+='<circle cx="'+((F.ox+q+0.5)*c)+'" cy="'+((F.oy+r+0.5)*c)+'" r="2.5" fill="#10131a"/>';
  } });
  $('sNet').innerHTML=out+'</svg>';
  sTurner.set(viewState());
}
function clearSolution(msg){ sResult=null; $('sOut').innerHTML=''; $('sWatch').hidden=true; $('sMsg').className=''; $('sMsg').textContent=msg||'Press “Solve this cube” when the picture matches your cube.'; }
function setSolverState(st){ sCol=colorsFromState(st); drawSolverNet(); clearSolution(); }
function paintAt(el){ const k=el&&el.dataset?el.dataset.k:null; if(!k) return; sCol[k]=sPaint; drawSolverNet(); clearSolution(); const again=$('sNet').querySelector('[data-k="'+k+'"]'); if(again&&document.activeElement===document.body) again.focus({preventScroll:true}); }
$('sNet').addEventListener('click',function(e){ paintAt(e.target); });
$('s3D').addEventListener('click',function(e){ paintAt(e.target); });
document.querySelectorAll('.s3d [data-v]').forEach(function(b){
  b.addEventListener('click',function(){ const tok=parseAlg(b.dataset.v)[0]; sTurner.finish(); sView.push(tok); sTurner.turn(tok); });
});
$('sViewReset').addEventListener('click',function(){ sView=[]; sTurner.view={yaw:DEF_VIEW.yaw,pitch:DEF_VIEW.pitch}; sTurner.set(viewState()); });
$('sNet').addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); const k=e.target.dataset?e.target.dataset.k:null; paintAt(e.target); if(k){ const again=$('sNet').querySelector('[data-k="'+k+'"]'); if(again) again.focus({preventScroll:true}); } } });
Object.keys(CASE_COL).forEach(function(k){
  const b=document.createElement('button'); b.type='button'; b.style.background=CASE_COL[k]; b.setAttribute('aria-label','Paint with '+CNAME[k]); b.setAttribute('aria-pressed',k===sPaint?'true':'false');
  b.addEventListener('click',function(){ sPaint=k; $('sPal').querySelectorAll('button').forEach(function(x){ x.setAttribute('aria-pressed',x===b?'true':'false'); }); });
  $('sPal').appendChild(b);
});
function scrambledState(text){ return applyAlg(solvedCube(),parseAlg('z2 '+text+' z2')); }
function runSolver(){
  const blanks=Object.keys(sCol).filter(function(k){ return !sCol[k]; }).length;
  if(blanks){ clearSolution(); $('sMsg').className='err'; $('sMsg').textContent=blanks+(blanks===1?' sticker is':' stickers are')+' still blank. Paint every sticker before solving.'; return; }
  const made=SOLVER.fromColors(sCol);
  if(!made.ok){ clearSolution(); $('sMsg').className='err'; $('sMsg').textContent=made.msg; return; }
  if(made.state.every(function(s){ return eq(s.p,s.hp)&&eq(s.n,s.h); })){ clearSolution('This cube is already solved. Paint your cube or apply a scramble first.'); return; }
  const r=SOLVER.solve(made.state);
  if(!r.ok){ clearSolution(); $('sMsg').className='err'; $('sMsg').textContent=r.msg; return; }
  sResult=r; $('sMsg').className=''; $('sMsg').textContent=r.total+' moves. Hold yellow on top and green in front for the whole solution.';
  const host=$('sOut'); host.innerHTML='';
  r.stages.forEach(function(g){
    const row=document.createElement('div'); row.className='sstage';
    row.innerHTML='<span class="tag">'+g.stage+'</span><span class="lab">'+g.label+'</span><span class="mv'+(g.moves.length?'':' none')+'">'+(g.moves.length?g.moves.join(' '):'Nothing to do')+'</span>';
    if(g.id){ const b=document.createElement('button'); b.type='button'; b.textContent='Open this case';
      b.addEventListener('click',function(){ const kind=g.id.slice(0,3), it=SETS[kind+'f'].find(function(x){ return x.id===g.id; }); openPlayer(it,kind); });
      row.appendChild(b); }
    host.appendChild(row);
  });
  $('sWatch').hidden=false;
}
$('sGo').addEventListener('click',runSolver);
$('sBlank').addEventListener('click',function(){
  solvedCube().forEach(function(f){ const centre=Math.abs(f.p[0])+Math.abs(f.p[1])+Math.abs(f.p[2])===1; sCol[fkey(f.p,f.n)]=centre?f.h.join(','):''; });
  drawSolverNet(); clearSolution('All stickers are blank except the centres. Paint each face, then press “Solve this cube”.');
});
$('sReset').addEventListener('click',function(){ setSolverState(solvedCube()); });

// ---- Camera scan: six faces, colours judged against the six centres
const SC_FACES=[
  {k:'0,0,1', text:'Face 1 of 6: green centre facing the camera, yellow side on top.', f:function(r,c){ return [[c-1,1-r,1],[0,0,1]]; }},
  {k:'1,0,0', text:'Face 2 of 6: turn the cube so the orange centre faces the camera. Keep yellow on top.', f:function(r,c){ return [[1,1-r,1-c],[1,0,0]]; }},
  {k:'0,0,-1',text:'Face 3 of 6: turn again so the blue centre faces the camera. Keep yellow on top.', f:function(r,c){ return [[1-c,1-r,-1],[0,0,-1]]; }},
  {k:'-1,0,0',text:'Face 4 of 6: turn again so the red centre faces the camera. Keep yellow on top.', f:function(r,c){ return [[-1,1-r,c-1],[-1,0,0]]; }},
  {k:'0,1,0', text:'Face 5 of 6: go back to green in front, then tip the cube so the yellow centre faces the camera. Green side at the bottom of the picture.', f:function(r,c){ return [[c-1,1,r-1],[0,1,0]]; }},
  {k:'0,-1,0',text:'Face 6 of 6: tip the cube the other way so the white centre faces the camera. Green side at the top of the picture.', f:function(r,c){ return [[c-1,-1,1-r],[0,-1,0]]; }}
];
const SC_KEYS=['0,1,0','0,-1,0','0,0,1','0,0,-1','1,0,0','-1,0,0'];
const SC={i:0,mode:'live',frozen:false,stream:null,video:null,raf:0,src:null,panx:0,pany:0,faces:[],cur:null,raw:document.createElement('canvas')};
SC.raw.width=SC.raw.height=360;
function scLab(rgb){
  const f=function(v){ v/=255; return v>0.04045?Math.pow((v+0.055)/1.055,2.4):v/12.92; }, r=f(rgb[0]), g=f(rgb[1]), b=f(rgb[2]);
  const x=(r*0.4124+g*0.3576+b*0.1805)/0.95047, y=r*0.2126+g*0.7152+b*0.0722, z=(r*0.0193+g*0.1192+b*0.9505)/1.08883;
  const t=function(v){ return v>0.008856?Math.cbrt(v):7.787*v+16/116; };
  return [116*t(y)-16,500*(t(x)-t(y)),200*(t(y)-t(z))];
}
const SC_NOMINAL={'0,1,0':[245,211,18],'0,-1,0':[240,240,236],'0,0,1':[23,160,90],'0,0,-1':[43,111,214],'1,0,0':[239,138,29],'-1,0,0':[214,51,59]};
function scDist(a,b){ const dl=(a[0]-b[0])*0.35, da=a[1]-b[1], db=a[2]-b[2]; return Math.sqrt(dl*dl+da*da+db*db); }
function scRefs(){ // the centres scanned so far are the best guide to how each colour looks in this light
  const refs={}; SC_KEYS.forEach(function(k){ refs[k]=scLab(SC_NOMINAL[k]); });
  SC.faces.forEach(function(F){ if(F) refs[F.k]=scLab(F.rgb[4]); }); if(SC.cur) refs[SC_FACES[SC.i].k]=scLab(SC.cur.rgb[4]);
  return refs;
}
function scGuess(rgb,refs){ const lab=scLab(rgb); let best=null,bd=1e9; SC_KEYS.forEach(function(k){ const d=scDist(lab,refs[k]); if(d<bd){ bd=d; best=k; } }); return best; }
function scSample(){ // average colour in the middle of each of the nine cells
  const N=360, x=SC.raw.getContext('2d',{willReadFrequently:true}), box=N*0.76, o=N*0.12, cell=box/3, out=[];
  for(let r=0;r<3;r++) for(let c=0;c<3;c++){
    const w=Math.round(cell*0.4), d=x.getImageData(Math.round(o+c*cell+(cell-w)/2),Math.round(o+r*cell+(cell-w)/2),w,w).data; let R=0,G=0,B=0;
    for(let i=0;i<d.length;i+=4){ R+=d[i]; G+=d[i+1]; B+=d[i+2]; } const n=d.length/4; out.push([R/n,G/n,B/n]);
  }
  return out;
}
function scPaint(){ // frame, then the grid on top
  const N=360, cv=$('scCan'), x=cv.getContext('2d'); x.drawImage(SC.raw,0,0);
  const box=N*0.76, o=N*0.12, cell=box/3; x.lineWidth=3; x.strokeStyle='rgba(255,255,255,.95)'; x.strokeRect(o,o,box,box);
  x.lineWidth=1.5; for(let i=1;i<3;i++){ x.beginPath(); x.moveTo(o+i*cell,o); x.lineTo(o+i*cell,o+box); x.moveTo(o,o+i*cell); x.lineTo(o+box,o+i*cell); x.stroke(); }
  if(SC.cur){ for(let r=0;r<3;r++) for(let c=0;c<3;c++){ x.beginPath(); x.arc(o+(c+0.5)*cell,o+(r+0.5)*cell,9,0,6.3); x.fillStyle=CASE_COL[SC.cur.col[r*3+c]]; x.fill(); x.lineWidth=2; x.strokeStyle='#10131a'; x.stroke(); } }
}
function scDrawSource(){ // crop the source to a square, with zoom and pan
  const s=SC.src; if(!s) return false; const w=s.videoWidth||s.naturalWidth||s.width, h=s.videoHeight||s.naturalHeight||s.height; if(!w||!h) return false;
  const side=Math.min(w,h)/Number($('scZoom').value), cx=Math.max(side/2,Math.min(w-side/2,w/2+SC.panx*w)), cy=Math.max(side/2,Math.min(h-side/2,h/2+SC.pany*h));
  SC.raw.getContext('2d',{willReadFrequently:true}).drawImage(s,cx-side/2,cy-side/2,side,side,0,0,360,360); return true;
}
function scRead(){ // classify the current frame
  const rgb=scSample(), k=SC_FACES[SC.i].k; SC.cur={rgb:rgb,col:[],fixed:{}};
  const refs=scRefs(); SC.cur.col=rgb.map(function(v,i){ return i===4?k:scGuess(v,refs); });
}
function scLoop(){ cancelAnimationFrame(SC.raf); const tick=function(){ if(SC.frozen||SC.mode!=='live') return; if(scDrawSource()){ scRead(); scPaint(); } SC.raf=requestAnimationFrame(tick); }; tick(); }
function scUI(){
  const F=SC_FACES[SC.i]; $('scStep').textContent=F.text; $('scSw').style.background=CASE_COL[F.k];
  $('scShot').hidden=SC.frozen||SC.mode!=='live'; $('scPhoto').hidden=SC.frozen&&SC.mode==='live'; $('scOk').hidden=!SC.frozen; $('scRetry').hidden=!(SC.frozen&&SC.mode==='live');
  $('scPhoto').textContent=(SC.mode==='photo'&&SC.frozen)?'Take another photo':'Take a photo';
  const pv=$('scPrev'); pv.hidden=!SC.frozen; pv.innerHTML='';
  if(SC.frozen&&SC.cur) SC.cur.col.forEach(function(k,i){
    const b=document.createElement('button'); b.type='button'; b.style.background=CASE_COL[k]; b.setAttribute('aria-label','Sticker '+(i+1)+': '+CNAME[k]); if(i===4) b.disabled=true;
    b.addEventListener('click',function(){ SC.cur.col[i]=SC_KEYS[(SC_KEYS.indexOf(SC.cur.col[i])+1)%6]; SC.cur.fixed[i]=1; scPaint(); scUI(); }); pv.appendChild(b);
  });
  $('scMsg').textContent=SC.frozen?'Check the nine colours. Tap a square to change it, then use this face.':(SC.mode==='live'?'Fill the white frame with one face, in even light without glare, then capture.':'The live camera is not available here. Take a photo of each face instead, with the face filling the frame.');
  const dn=$('scDone'); dn.innerHTML=''; SC_FACES.forEach(function(f,i){ const sp=document.createElement('span'); sp.style.background=CASE_COL[f.k]; if(SC.faces[i]) sp.className='ok'; dn.appendChild(sp); });
}
function scFreeze(){ SC.frozen=true; cancelAnimationFrame(SC.raf); scRead(); scPaint(); scUI(); }
function scStop(){ cancelAnimationFrame(SC.raf); if(SC.stream){ SC.stream.getTracks().forEach(function(t){ t.stop(); }); SC.stream=null; } }
function scLive(){
  SC.frozen=false; SC.cur=null;
  if(SC.mode==='live'&&SC.stream){ SC.src=SC.video; scUI(); scLoop(); return; }
  const fail=function(){ SC.mode='photo'; SC.src=null; const x=SC.raw.getContext('2d'); x.fillStyle='#10131a'; x.fillRect(0,0,360,360); scPaint(); scUI(); };
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ fail(); return; }
  SC.mode='live'; scUI();
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false}).then(function(st){
    if(!$('scan').open){ st.getTracks().forEach(function(t){ t.stop(); }); return; }
    SC.stream=st; const v=SC.video||document.createElement('video'); SC.video=v; v.playsInline=true; v.muted=true; v.srcObject=st; SC.src=v;
    const p=v.play(); if(p&&p.catch) p.catch(function(){}); scUI(); scLoop();
  }).catch(fail);
}
function scFinish(){ // put the 54 colours into the solver; if the counts are off, share the stickers out 9 per colour by closeness
  const col={}, items=[], count={}; SC_KEYS.forEach(function(k){ count[k]=0; });
  SC.faces.forEach(function(F,fi){ F.col.forEach(function(k,i){ const a=SC_FACES[fi].f(Math.floor(i/3),i%3), key=fkey(a[0],a[1]); col[key]=k; count[k]++; items.push({key:key,rgb:F.rgb[i],fixed:i===4||!!F.fixed[i],k:k}); }); });
  if(SC_KEYS.some(function(k){ return count[k]!==9; })){
    const refs={}; SC.faces.forEach(function(F){ refs[F.k]=scLab(F.rgb[4]); });
    const cap={}; SC_KEYS.forEach(function(k){ cap[k]=9; }); items.forEach(function(it){ if(it.fixed) cap[it.k]--; });
    const pairs=[]; items.forEach(function(it,idx){ if(it.fixed) return; const lab=scLab(it.rgb); SC_KEYS.forEach(function(k){ pairs.push([scDist(lab,refs[k]),idx,k]); }); });
    pairs.sort(function(a,b){ return a[0]-b[0]; }); const done={};
    pairs.forEach(function(p){ if(done[p[1]]||cap[p[2]]<=0) return; done[p[1]]=1; cap[p[2]]--; col[items[p[1]].key]=p[2]; });
  }
  sCol=col; sView=[]; drawSolverNet(); scStop(); const d=$('scan'); try{ d.close(); }catch(e){ d.removeAttribute('open'); }
  clearSolution('Scan finished. Compare the picture with your cube and repaint any wrong sticker, then press “Solve this cube”.');
}
function scOpen(){ SC.i=0; SC.faces=[]; SC.cur=null; SC.frozen=false; SC.mode='live'; SC.panx=SC.pany=0; $('scZoom').value='1'; const d=$('scan'); try{ d.showModal(); }catch(e){ d.setAttribute('open',''); } scLive(); }
$('sScan').addEventListener('click',scOpen);
$('scClose').addEventListener('click',function(){ scStop(); const d=$('scan'); try{ d.close(); }catch(e){ d.removeAttribute('open'); } });
$('scan').addEventListener('close',scStop);
$('scShot').addEventListener('click',function(){ if(scDrawSource()) scFreeze(); });
$('scRetry').addEventListener('click',scLive);
$('scPhoto').addEventListener('click',function(){ $('scFile').value=''; $('scFile').click(); });
$('scFile').addEventListener('change',function(e){
  const f=e.target.files&&e.target.files[0]; if(!f) return; const img=new Image(), url=URL.createObjectURL(f);
  img.onload=function(){ scStop(); SC.mode='photo'; SC.src=img; SC.panx=SC.pany=0; $('scZoom').value='1'; scDrawSource(); scFreeze(); URL.revokeObjectURL(url); };
  img.onerror=function(){ $('scMsg').textContent='That picture could not be opened. Try another one.'; };
  img.src=url;
});
$('scZoom').addEventListener('input',function(){ if(SC.frozen&&SC.src&&SC.mode==='photo'){ scDrawSource(); const fx=SC.cur?SC.cur.fixed:{}; scRead(); SC.cur.fixed={}; scPaint(); scUI(); } });
(function(){ let drag=null; const cv=$('scCan');
  cv.addEventListener('pointerdown',function(e){ if(!(SC.frozen&&SC.mode==='photo')) return; drag={x:e.clientX,y:e.clientY,px:SC.panx,py:SC.pany}; try{ cv.setPointerCapture(e.pointerId); }catch(err){} });
  cv.addEventListener('pointermove',function(e){ if(!drag) return; const z=Number($('scZoom').value), w=cv.getBoundingClientRect().width;
    const s=SC.src, sw=s.naturalWidth||s.width, sh=s.naturalHeight||s.height, side=Math.min(sw,sh)/z;
    SC.panx=drag.px-(e.clientX-drag.x)/w*side/sw; SC.pany=drag.py-(e.clientY-drag.y)/w*side/sh; scDrawSource(); scRead(); scPaint(); });
  const end=function(){ if(drag){ drag=null; scUI(); } }; cv.addEventListener('pointerup',end); cv.addEventListener('pointercancel',end);
})();
$('scOk').addEventListener('click',function(){
  SC.faces[SC.i]={k:SC_FACES[SC.i].k,rgb:SC.cur.rgb,col:SC.cur.col.slice(),fixed:SC.cur.fixed};
  if(SC.i===5){ scFinish(); return; }
  SC.i++; SC.cur=null; SC.frozen=false; SC.panx=SC.pany=0;
  if(SC.mode==='live') scLive(); else { SC.src=null; const x=SC.raw.getContext('2d'); x.fillStyle='#10131a'; x.fillRect(0,0,360,360); scPaint(); scUI(); }
});
function applyScrambleText(text){
  if(!parseAlg(text).length){ clearSolution(); $('sMsg').className='err'; $('sMsg').textContent='Type a scramble first, for example R U R\' U\' F2 D.'; return; }
  setSolverState(scrambledState(text)); runSolver();
}
$('sApply').addEventListener('click',function(){ applyScrambleText($('sScr').value); });
$('sScr').addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); applyScrambleText($('sScr').value); } });
$('sFromTimer').addEventListener('click',function(){ $('sScr').value=$('scramble').textContent; applyScrambleText($('sScr').value); });
$('sWatch').addEventListener('click',function(){
  if(!sResult) return;
  const stages=[]; let at=0;
  sResult.stages.forEach(function(g){ if(g.moves.length){ stages.push({label:g.label,from:at,to:at+g.moves.length}); at+=g.moves.length; } });
  openPlayer({id:'solve',name:'Your solve',alg:sResult.stages.map(function(g){ return g.moves.join(' '); }).join(' '),stages:stages},'full');
});

// ---- Recall drill
const RQ={cfg:Object.assign({set:'smart',mode:'alg',limit:10,learned:false,angle:false,sf2l:true,soll:true,spll:true},load('cfop-recall-cfg',{})),cur:null,opts:[],state:'idle',t0:0,raf:0,play:0,ok:0,total:0,streak:0,best:Number(load('cfop-recall-best',0))||0,sum:0,turn:0};
const rTurner=new Turner($('r3D'),200,colorer('full'));
const AUFS=['','U','U2',"U'"];
function rReadCfg(){ RQ.cfg={set:$('rSet').value,mode:$('rMode').value,limit:Number($('rLimit').value),learned:$('rLearned').checked,angle:$('rAngle').checked,sf2l:$('rSf2l').checked,soll:$('rSoll').checked,spll:$('rSpll').checked}; save('cfop-recall-cfg',RQ.cfg); }
function rLabel(it){ return RQ.cfg.mode==='alg'?it.alg:(it.label||it.name); }
function rFull(it){ return it.label?it.label+' · '+it.name:it.name; }
// --- spaced repetition: every recall answer moves a case between boxes; a box sets how many days until it is due again
const SRS_GAP=[0,1,2,4,8,16,32,64];
function smartPool(){ const parts=[]; if(RQ.cfg.sf2l) parts.push(F2L); if(RQ.cfg.soll) parts.push(OLL_FULL); if(RQ.cfg.spll) parts.push(PLL_FULL); return parts.length?parts:[PLL_FULL]; }
function smartQueue(){
  const t=today(), parts=smartPool(), all=[].concat.apply([],parts);
  const due=all.filter(function(it){ return srs[it.id]&&srs[it.id].d<=t; }).sort(function(a,b){ return srs[a.id].d-srs[b.id].d; });
  const fresh=[], lists=parts.map(function(l){ return l.filter(function(it){ return !srs[it.id]; }); });
  for(let i=0;fresh.length<Math.max(0,5-(srsMeta.day===t?srsMeta.n:0));i++){ let any=false; lists.forEach(function(l){ if(l[i]&&fresh.length<Math.max(0,5-(srsMeta.day===t?srsMeta.n:0))){ fresh.push(l[i]); any=true; } else if(l[i]) any=true; }); if(!any) break; }
  return due.concat(fresh);
}
function srsUpdate(it,ok,ms){
  const t=today(), id=it.id; let e=srs[id];
  if(!e){ e=srs[id]={b:0,d:t,r:0,w:0}; if(srsMeta.day!==t) srsMeta={day:t,n:0}; srsMeta.n++; save('cfop-srs-meta',srsMeta); }
  if(ok){ e.r++; if(ms<=8000) e.b=Math.min(7,e.b+1); } else { e.w++; e.b=Math.max(0,e.b-2); }
  e.d=t+SRS_GAP[e.b]; e.t=Math.round(ms); save('cfop-srs',srs);
  if(e.b>=3&&!learned[id]){ learned[id]=1; save('cfop-learned',learned); meters(); renderSet(kindOf(it)); }
}
function rSmartLine(){
  const t=today(), all=[].concat.apply([],smartPool()), seen=all.filter(function(it){ return srs[it.id]; });
  const due=seen.filter(function(it){ return srs[it.id].d<=t; }).length, strong=seen.filter(function(it){ return srs[it.id].b>=3; }).length, left=Math.max(0,5-(srsMeta.day===t?srsMeta.n:0));
  $('rSmart').textContent='Due now: '+due+' · new cases left today: '+Math.min(left,all.length-seen.length)+' · seen: '+seen.length+' of '+all.length+' · well known: '+strong;
  $('rSmartRow').hidden=RQ.cfg.set!=='smart';
}
function rPool(){
  const set=RQ.cfg.set;
  if(set==='smart'){ const q=smartQueue(); return q.length?{items:q,note:''}:{items:[].concat.apply([],smartPool()),note:'Nothing is due right now, so this is free practice. '}; }
  if(set==='fav'){ const f=F2L.concat(OLL_FULL,PLL_FULL).filter(function(it){ return fav[it.id]; }); return f.length>1?{items:f,note:''}:{items:PLL_FULL,note:'Star at least two cases to drill them here. Until then this is the full PLL set. '}; }
  const all=set==='pll2s'?PLL_FULL:SETS[set]; if(!RQ.cfg.learned) return {items:all,note:''};
  const l=all.filter(function(it){ return learned[it.id]; }); return l.length?{items:l,note:''}:{items:all,note:'No cases in this set are ticked as Learned yet, so all of them are in play. '};
}
function rPick(){
  const pool=rPool(), set=RQ.cfg.set, two=set==='pll2s'; let it;
  do { it=pool.items[Math.floor(Math.random()*pool.items.length)]; } while(pool.items.length>1 && RQ.cur && it.id===RQ.cur.it.id);
  const kind=kindOf(it), k=(RQ.cfg.angle||two)?Math.floor(Math.random()*4):0;
  const all=kind==='f2l'?F2L:kind==='pll'?PLL_FULL:((/^o\d/.test(it.id)||set==='oll2')?OLL_2LOOK:OLL_FULL);
  const others=all.filter(function(x){ return rLabel(x)!==rLabel(it); }).sort(function(){ return Math.random()-0.5; }).slice(0,3);
  RQ.opts=others.concat([it]).sort(function(){ return Math.random()-0.5; });
  let base=baseCaseState(it);
  if(two){ const pre=parseAlg(AUFS[Math.floor(Math.random()*4)].replace(/U/g,'y')+' '+AUFS[Math.floor(Math.random()*4)]); base=applyAlg(applyAlg(solvedCube(),pre),invertAlg(parseAlg(it.alg0||it.alg))); }
  RQ.cur={it:it,k:k,kind:kind,two:two,state:applyAlg(base,parseAlg(AUFS[k])),note:pool.note};
}
function rDrawCase(){
  const c=RQ.cur, col=colFor(c.it,c.kind);
  $('rTop').innerHTML=(c.two||c.kind==='f2l')?'':topSVG(c.state,col,170,false); rTurner.set(c.state,c.two?colorer('full'):col);
}
function rDrawScore(){
  $('r-score').textContent=RQ.ok+' / '+RQ.total; $('r-streak').textContent=RQ.streak; $('r-best').textContent=RQ.best;
  $('r-avg').textContent=RQ.ok?fmt(RQ.sum/RQ.ok):'–';
}
function rDrawOpts(disabled){
  const host=$('rOpts'); host.innerHTML=''; host.className='ropts'+(RQ.cfg.mode==='name'?' names':'');
  RQ.opts.forEach(function(it,i){
    const b=document.createElement('button'); b.type='button'; b.disabled=!!disabled; b.innerHTML='<i>'+(i+1)+'</i><span></span>'; b.lastChild.textContent=rLabel(it);
    b.addEventListener('click',function(){ rAnswer(i); }); host.appendChild(b);
  });
}
function rStopClock(){ cancelAnimationFrame(RQ.raf); }
function rIdle(msg){
  rStopClock(); RQ.play++; RQ.state='idle'; rPick(); rDrawCase(); $('rOpts').innerHTML=''; $('rBar').style.width='100%'; $('rBar').className='';
  $('rMsg').textContent=(msg||'')+RQ.cur.note+'Press Start. A new case appears and the clock starts running.'; $('rGo').textContent='Start'; $('rGo').hidden=false; rDrawScore(); rSmartLine();
}
function rNext(){
  rStopClock(); RQ.play++; rPick(); rDrawCase(); rDrawOpts(false); RQ.state='ask'; RQ.t0=performance.now();
  $('rGo').hidden=true; $('rBar').style.width='100%'; $('rBar').className='';
  $('rMsg').textContent=RQ.cur.note+(RQ.cur.two?'Only two sides are visible. ':'')+(RQ.cfg.mode==='alg'?'Which algorithm solves this case?':'Which case is this?')+(RQ.cur.k?' It may need a U turn first.':'');
  if(RQ.cfg.limit>0){
    const tick=function(){
      const left=1-(performance.now()-RQ.t0)/(RQ.cfg.limit*1000);
      if(left<=0){ $('rBar').style.width='0%'; rAnswer(-1); return; }
      $('rBar').style.width=(left*100).toFixed(1)+'%'; $('rBar').className=left<0.3?'low':''; RQ.raf=requestAnimationFrame(tick);
    };
    RQ.raf=requestAnimationFrame(tick);
  }
}
function rAnswer(i){
  if(RQ.state!=='ask') return;
  rStopClock(); RQ.state='done';
  const c=RQ.cur, ms=performance.now()-RQ.t0, right=RQ.opts.indexOf(c.it), ok=i===right;
  if(!c.two) srsUpdate(c.it,ok,ms);
  RQ.total++; if(ok){ RQ.ok++; RQ.streak++; RQ.sum+=ms; if(RQ.streak>RQ.best){ RQ.best=RQ.streak; save('cfop-recall-best',RQ.best); } } else RQ.streak=0;
  const btns=$('rOpts').querySelectorAll('button');
  btns.forEach(function(b,j){ b.disabled=true; if(j===right) b.classList.add('right'); else if(j===i) b.classList.add('wrong'); });
  const pre=c.k?invertAlg(parseAlg(AUFS[c.k])):[], preText=pre.length?pre[0].text+' then ':'';
  $('rMsg').innerHTML=(ok?'<b>Correct</b> in '+fmt(ms)+' s. ':i<0?'<b>Time is up.</b> ':'<b>Not that one.</b> ')+'This is <b></b>: <span class="alg"></span>';
  $('rMsg').querySelectorAll('b')[1].textContent=rFull(c.it); $('rMsg').querySelector('.alg').textContent=preText+c.it.alg;
  rDrawScore(); rSmartLine(); $('rGo').textContent='Next case'; $('rGo').hidden=false; $('rGo').focus({preventScroll:true});
  const tokens=pre.concat(parseAlg(c.it.alg)), id=++RQ.play;
  const step=function(n){ if(id!==RQ.play||n>=tokens.length) return; rTurner.turn(tokens[n],function(){ if(id!==RQ.play) return; if(c.kind!=='f2l') $('rTop').innerHTML=topSVG(rTurner.state,colFor(c.it,c.kind),170,false); setTimeout(function(){ step(n+1); },120/SPEED); }); };
  setTimeout(function(){ step(0); },350);
}
$('rGo').addEventListener('click',rNext);
$('rResetScore').addEventListener('click',function(){ RQ.ok=0; RQ.total=0; RQ.streak=0; RQ.sum=0; rDrawScore(); });
$('rSet').value=RQ.cfg.set; $('rMode').value=RQ.cfg.mode; $('rLimit').value=String(RQ.cfg.limit); $('rLearned').checked=!!RQ.cfg.learned; $('rAngle').checked=!!RQ.cfg.angle; $('rSf2l').checked=!!RQ.cfg.sf2l; $('rSoll').checked=!!RQ.cfg.soll; $('rSpll').checked=!!RQ.cfg.spll;
if(!$('rSet').value) $('rSet').value='smart'; if(!$('rMode').value) $('rMode').value='alg'; if(!$('rLimit').value) $('rLimit').value='10';
['rSet','rMode','rLimit','rLearned','rAngle','rSf2l','rSoll','rSpll'].forEach(function(id){ $(id).addEventListener('change',function(){ rReadCfg(); rIdle(); }); });
document.addEventListener('keydown',function(e){
  if(!$('view-recall').classList.contains('on')||$('player').open) return;
  const tag=e.target&&e.target.tagName; if(tag==='SELECT'||tag==='INPUT') return;
  if(RQ.state==='ask' && e.key>='1' && e.key<='4'){ e.preventDefault(); rAnswer(Number(e.key)-1); }
  else if(e.key==='Enter' && RQ.state!=='ask' && tag!=='BUTTON'){ e.preventDefault(); rNext(); }
});

// ---- PLL attack
const AT={cfg:Object.assign({stage:'pll',set:'all',order:'fixed',show:false,pace:5,colors:true,play:true,hide:false},load('cfop-attack-cfg',{})),data:load('cfop-attack',{best:{},runs:[],pace:{}}),
  mode:'idle',list:[],note:'',i:0,t0:0,mark:0,splits:[],raf:0,swallow:false,play:0,cur:null,shown:true};
if(!AT.data.best) AT.data.best={}; if(!AT.data.runs) AT.data.runs=[]; if(!AT.data.pace) AT.data.pace={};
const aTurner=new Turner($('a3D'),170,colorer('full'));
function aBuild(){
  const oll=AT.cfg.stage==='oll'; let l=(oll?OLL_FULL:PLL_FULL).slice(); AT.note='';
  if(AT.cfg.set==='two') l=(oll?OLL_2LOOK:PLL_2LOOK).slice();
  else if(AT.cfg.set==='learned'){ const k=l.filter(function(x){ return learned[x.id]; }); if(k.length) l=k; else AT.note='None of these are ticked as Learned yet, so all '+l.length+' are in the run. '; }
  if(AT.cfg.set!=='two'||!oll) l.sort(function(a,b){ const na=parseInt(a.name.replace(/\D+/,''),10), nb=parseInt(b.name.replace(/\D+/,''),10); return (oll&&na&&nb)?na-nb:(a.name<b.name?-1:1); });
  if(AT.cfg.order==='shuffle') for(let i=l.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)), t=l[i]; l[i]=l[j]; l[j]=t; }
  AT.list=l;
}
function aKey(){ return (AT.cfg.stage==='oll'?'oll:':'')+AT.cfg.set+':'+AT.list.length; }
function aWord(){ return AT.cfg.stage==='oll'?'OLLs':'PLLs'; }
function aKind(){ return AT.cfg.stage==='oll'?'oll':'pll'; }
// The case in a random colouring: the side colours are turned (y) and the top layer is offset (U) before the case is set up.
function aCaseState(it){
  if(!AT.cfg.colors||AT.cfg.stage==='oll') return baseCaseState(it);
  const pre=parseAlg(AUFS[Math.floor(Math.random()*4)].replace(/U/g,'y')+' '+AUFS[Math.floor(Math.random()*4)]);
  return applyAlg(applyAlg(solvedCube(),pre),invertAlg(parseAlg(it.alg0||it.alg)));
}
function aNameNow(){ const it=AT.cur.it; $('aName').textContent=AT.shown?it.name:'?'; $('aAlg').textContent=(AT.cfg.show&&AT.shown)?it.alg:''; }
function aShowCase(){
  const it=AT.list[Math.min(AT.i,AT.list.length-1)], nx=AT.list[AT.i+1], pv=AT.list[AT.i-1], st=aCaseState(it), id=++AT.play, running=AT.mode==='run';
  AT.cur={it:it,state:st}; AT.shown=!(AT.cfg.hide&&running);
  $('aFig').innerHTML=topSVG(st,colFor(it,aKind()),130,(aKind()==='pll'&&!AT.cfg.colors)?arrowPairs(it):null); aTurner.set(st,aKind()==='pll'?colorer('full'):colFor(it,'oll'));
  $('aPos').textContent=(Math.min(AT.i+1,AT.list.length))+' / '+AT.list.length; aNameNow();
  $('aNext').textContent=nx?(AT.cfg.hide?'':'Next: '+nx.name):'Last one'; $('aPrev').textContent=(running&&pv)?'Previous: '+pv.name:'';
  if(!running||!AT.cfg.play) return;
  const tokens=parseAlg(it.alg), pace=AT.cfg.pace*1000;
  const wait=pace?pace*(AT.cfg.hide?0.5:0.12):(AT.cfg.hide?1200:350), per=pace?Math.max(60,pace*(AT.cfg.hide?0.42:0.78)/tokens.length):0;
  const step=function(n){ if(id!==AT.play||n>=tokens.length) return; aTurner.turn(tokens[n],function(){ if(id===AT.play) step(n+1); },per?per*0.9:0); };
  setTimeout(function(){ if(id===AT.play) step(0); },wait);
}
function aDrawStats(){
  const runs=AT.data.runs.filter(function(r){ return r.key===aKey(); }), pressed=runs.filter(function(r){ return !r.pace; }), best=AT.data.best[aKey()], last=pressed[pressed.length-1], pace=AT.data.pace[aKey()];
  $('a2-best').textContent=best?fmt(best):'–'; $('a2-last').textContent=last?fmt(last.ms):'–'; $('a2-n').textContent=runs.length; $('a2-pace').textContent=pace?pace+' s each':'–';
}
function aIdle(msg){
  cancelAnimationFrame(AT.raf); AT.mode='idle'; AT.swallow=false; AT.i=0; aBuild(); aShowCase(); aDrawStats();
  $('aPad').className='tpad'; $('aPad').textContent='0.00'; $('aStop').hidden=true; $('aSplits').innerHTML=''; $('a2-slow').textContent=''; $('aBar').style.width='0'; $('aBar').className='';
  $('aMsg').textContent=(msg||'')+AT.note+AT.list.length+' algorithms in this run'+(AT.cfg.pace?', a new one every '+AT.cfg.pace+' seconds.':', starting with '+AT.list[0].name+'. Press after each one.');
}
function aAdvance(now){
  const it=AT.list[AT.i]; AT.splits.push({id:it.id,name:it.name,ms:Math.round(now-AT.mark)}); AT.mark=now; AT.i++;
  if(AT.i>=AT.list.length) aFinish(); else aShowCase();
}
function aTick(){
  const now=performance.now(), pace=AT.cfg.pace*1000;
  $('aPad').textContent=fmt(now-AT.t0);
  if(pace){
    const used=(now-AT.mark)/pace;
    if(used>=1){ aAdvance(AT.mark+pace); if(AT.mode!=='run') return; }
    else { $('aBar').style.width=((1-used)*100).toFixed(1)+'%'; $('aBar').className=used>0.7?'low':''; if(!AT.shown&&used>=0.5){ AT.shown=true; aNameNow(); } }
  } else $('aBar').style.width=(100*AT.i/AT.list.length)+'%';
  AT.raf=requestAnimationFrame(aTick);
}
function aFinish(){
  cancelAnimationFrame(AT.raf); AT.play++; const ms=Math.round(AT.mark-AT.t0), key=aKey(), n=AT.list.length, pace=AT.cfg.pace;
  AT.mode='done'; AT.swallow=true; AT.shown=true; aNameNow(); $('aPad').className='tpad'; $('aPad').textContent=fmt(ms); $('aStop').hidden=true; $('aBar').style.width=pace?'0':'100%'; $('aBar').className='';
  $('aPrev').textContent='';
  AT.data.runs.push({ms:ms,n:n,key:key,pace:pace,at:Date.now()}); if(AT.data.runs.length>200) AT.data.runs.shift();
  if(pace){
    const newPace=!AT.data.pace[key]||pace<AT.data.pace[key]; if(newPace) AT.data.pace[key]=pace;
    $('aSplits').innerHTML=''; $('a2-slow').textContent='';
    $('aMsg').textContent=n+' '+aWord()+' at '+pace+' seconds each'+(newPace?' (your fastest pace so far)':'')+'. If you kept up, lower the time. Press again for another run.';
  } else {
    const isBest=!AT.data.best[key]||ms<AT.data.best[key]; if(isBest) AT.data.best[key]=ms;
    AT.data.sp=AT.data.sp||{}; AT.splits.forEach(function(x){ const a=(AT.data.sp[x.id]=AT.data.sp[x.id]||[]); a.push(x.ms); if(a.length>5) a.shift(); });
    const sorted=AT.splits.slice().sort(function(a,b){ return b.ms-a.ms; }), slow=sorted.slice(0,Math.min(3,Math.max(1,Math.floor(n/3)))).map(function(x){ return x.id; });
    $('aSplits').innerHTML=AT.splits.map(function(x){ return '<div class="'+(slow.indexOf(x.id)>=0?'slow':'')+'"><span>'+x.name.replace(' perm','')+'</span><b>'+fmt(x.ms)+'</b></div>'; }).join('');
    $('aMsg').textContent=n+' '+aWord()+' in '+fmt(ms)+(isBest?' (new best)':'')+', '+fmt(ms/n)+' per algorithm on average. Slowest are outlined in red. Press again for another run.';
    $('a2-slow').textContent='Slowest this run: '+sorted.slice(0,3).map(function(x){ return x.name.replace(' perm','')+' '+fmt(x.ms); }).join(', ')+'.';
  }
  save('cfop-attack',AT.data); aDrawStats();
}
const attackTimer={
  press:function(){
    if(AT.mode==='run') aAdvance(performance.now());
    else { if(AT.mode==='done'){ AT.i=0; AT.mode='idle'; if(AT.cfg.order==='shuffle') aBuild(); aShowCase(); $('aSplits').innerHTML=''; }
      AT.mode='armed'; $('aPad').className='tpad armed'; $('aPad').textContent='0.00'; $('aMsg').textContent='Release to start.'; }
  },
  release:function(){
    if(AT.swallow){ AT.swallow=false; return; }
    if(AT.mode==='armed'){ AT.mode='run'; AT.i=0; AT.splits=[]; AT.t0=AT.mark=performance.now(); $('aPad').className='tpad run'; $('aStop').hidden=false;
      $('aMsg').textContent=AT.cfg.pace?'Do each algorithm before the bar runs out.':'Press after each algorithm.'; aShowCase(); aTick(); }
  }
};
$('aPad').addEventListener('pointerdown',function(e){ e.preventDefault(); attackTimer.press(); });
$('aPad').addEventListener('pointerup',attackTimer.release);
$('aPad').addEventListener('pointercancel',function(){ if(AT.mode==='armed') aIdle(); AT.swallow=false; });
$('aPad').addEventListener('keydown',function(e){ if(e.code==='Enter') e.preventDefault(); });
$('aPad').addEventListener('click',function(e){ e.preventDefault(); });
$('aStop').addEventListener('click',function(){ aIdle('Run stopped. '); });
$('aClear').addEventListener('click',function(){ AT.data={best:{},runs:[],pace:{}}; save('cfop-attack',AT.data); if(AT.mode!=='run') aIdle(); else aDrawStats(); });
$('aStage').value=AT.cfg.stage||'pll'; if(!$('aStage').value) $('aStage').value='pll'; $('aSet').value=AT.cfg.set; $('aOrder').value=AT.cfg.order; $('aPace').value=String(AT.cfg.pace); $('aShow').checked=!!AT.cfg.show; $('aColors').checked=!!AT.cfg.colors; $('aPlay').checked=!!AT.cfg.play; $('aHide').checked=!!AT.cfg.hide;
if(!$('aSet').value) $('aSet').value='all'; if(!$('aOrder').value) $('aOrder').value='fixed'; if(!$('aPace').value) $('aPace').value='5';
function aReadCfg(){ AT.cfg={stage:$('aStage').value,set:$('aSet').value,order:$('aOrder').value,pace:Number($('aPace').value),show:$('aShow').checked,colors:$('aColors').checked,play:$('aPlay').checked,hide:$('aHide').checked}; save('cfop-attack-cfg',AT.cfg); }
['aStage','aSet','aOrder','aPace','aShow','aColors','aPlay','aHide'].forEach(function(id){ $(id).addEventListener('change',function(){ aReadCfg(); aIdle(); }); });
aReadCfg();
document.addEventListener('keydown',function(e){ if(e.key==='Escape' && $('view-attack').classList.contains('on') && (AT.mode==='run'||AT.mode==='armed')) aIdle('Run stopped. '); });

// ---- Start page: section icons and the live cube that scrambles and solves itself, stage by stage
document.querySelectorAll('.ico').forEach(function(el){
  const map={w:'var(--s-white)',y:'var(--s-yellow)',g:'var(--s-green)',b:'var(--s-blue)',o:'var(--s-orange)',r:'var(--s-red)'};
  el.innerHTML=el.dataset.p.split('').map(function(c){ return '<b'+(map[c]?' style="background:'+map[c]+'"':'')+'></b>'; }).join('');
});
const heroT=new Turner($('heroCube'),220,colorer('full'));
const HERO={run:0};
function heroStage(n,label){ for(let k=0;k<4;k++){ const el=$('hs-'+k); el.classList.toggle('on',k===n); el.classList.toggle('done',k<n||n===4); } $('heroNow').textContent=label; }
function heroLoop(){
  const id=++HERO.run;
  const alive=function(){ return id===HERO.run; };
  const waitVisible=function(fn){ if(!alive()) return; if(!$('view-start').classList.contains('on')||document.hidden){ setTimeout(function(){ waitVisible(fn); },800); return; } fn(); };
  const play=function(tokens,dur,done){ let n=0; const step=function(){ if(!alive()) return; if(n>=tokens.length){ done(); return; } waitVisible(function(){ heroT.turn(tokens[n++],step,dur); }); }; step(); };
  const scr=parseAlg(makeScramble()), target=applyAlg(solvedCube(),scr), res=SOLVER.solve(target);
  heroStage(-1,'Scrambling');
  play(scr,90,function(){
    if(!res.ok){ setTimeout(heroLoop,1500); return; }
    const order=['Cross','F2L','OLL','PLL']; let gi=0;
    const next=function(){
      if(!alive()) return;
      if(gi>=res.stages.length){ heroStage(4,'Solved in '+res.total+' moves'); setTimeout(function(){ if(alive()) waitVisible(heroLoop); },2600); return; }
      const g=res.stages[gi++]; heroStage(order.indexOf(g.stage),g.label.replace(/ · .*/,''));
      play(parseAlg(g.moves.join(' ')),230,function(){ setTimeout(next,g.moves.length?260:0); });
    };
    setTimeout(next,700);
  });
}

// ---- Progress page
function drawProgress(){
  const all=[].concat.apply([],Object.keys(sess.list).map(function(k){ return sess.list[k]; }));
  const good=all.map(eff).filter(isFinite), t=today();
  const cases=F2L.concat(OLL_FULL,PLL_FULL), known=cases.filter(function(it){ return learned[it.id]; }).length;
  let bestAo5=null; for(let i=5;i<=times.length;i++){ const v=avgOf(5,times.slice(0,i)); if(isFinite(v)&&(bestAo5===null||v<bestAo5)) bestAo5=v; }
  const kpi=[['Timed solves',String(all.length)],['Best single',good.length?fmt(Math.min.apply(null,good)):'–'],['Best average of 5',bestAo5===null?'–':fmt(bestAo5)],['Cases learned',known+' / '+cases.length],['Due for review',String(cases.filter(function(it){ return srs[it.id]&&srs[it.id].d<=t; }).length)]];
  $('pKpi').innerHTML=kpi.map(function(k){ return '<div class="stat"><span>'+k[0]+'</span><b>'+k[1]+'</b></div>'; }).join('');
  // --- line chart: single solves and the rolling average of 5, current session, last 100 solves
  const list=times.slice(-100), n=list.length, host=$('pChart');
  $('pLegend').innerHTML='<span><i style="background:var(--c2)"></i>Single solve</span><span><i style="background:var(--c1)"></i>Average of 5</span>';
  $('pChartNote').textContent='Session “'+sess.cur+'”'+(times.length>100?', last 100 solves':'')+'. DNF solves are left out of the line. The full list is on the Timer tab.';
  const pts=list.map(function(x,i){ return {i:i,v:eff(x),a:i>=4?avgOf(5,list.slice(0,i+1)):null}; });
  const vals=pts.filter(function(p){ return isFinite(p.v); }).map(function(p){ return p.v/1000; });
  if(vals.length<2){ host.innerHTML='<p class="pnote" style="padding:28px 0">Do a few timed solves on the Timer tab and the chart appears here.</p>'; }
  else {
    const W=Math.max(340,Math.round(host.clientWidth||720)),H=250,L=46,R=64,T=12,B=26, lo0=Math.min.apply(null,vals), hi0=Math.max.apply(null,vals), step=[0.5,1,2,5,10,20,30,60].find(function(st){ return (hi0-lo0)/st<=5; })||120;
    const lo=Math.floor(lo0/step)*step, hi=Math.max(lo+step,Math.ceil(hi0/step)*step);
    const X=function(i){ return L+(n===1?0:(W-L-R)*i/(n-1)); }, Y=function(v){ return T+(H-T-B)*(1-(v-lo)/(hi-lo)); };
    let svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Line chart of solve times and the rolling average of five">';
    for(let v=lo;v<=hi+1e-9;v+=step) svg+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" style="stroke:var(--line)" stroke-width="1"/><text x="'+(L-8)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end" font-size="11" style="fill:var(--muted)">'+fmt(v*1000)+'</text>';
    [0,Math.round((n-1)/2),n-1].filter(function(v,i,a){ return a.indexOf(v)===i; }).forEach(function(i){ svg+='<text x="'+X(i).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" font-size="11" style="fill:var(--muted)">#'+(times.length-n+i+1)+'</text>'; });
    const path=function(key){ let d='', pen=false; pts.forEach(function(p){ const v=key==='v'?p.v:p.a; if(v===null||!isFinite(v)){ pen=false; return; } d+=(pen?'L':'M')+X(p.i).toFixed(1)+' '+Y(v/1000).toFixed(1)+' '; pen=true; }); return d; };
    svg+='<path d="'+path('v')+'" fill="none" style="stroke:var(--c2)" stroke-width="1.5" stroke-linejoin="round" opacity=".75"/>';
    pts.forEach(function(p){ if(isFinite(p.v)) svg+='<circle cx="'+X(p.i).toFixed(1)+'" cy="'+Y(p.v/1000).toFixed(1)+'" r="'+(n>40?2:3)+'" style="fill:var(--c2);stroke:var(--surface)" stroke-width="1.5"/>'; });
    svg+='<path d="'+path('a')+'" fill="none" style="stroke:var(--c1)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
    const lastA=pts.slice().reverse().find(function(p){ return p.a!==null&&isFinite(p.a); }), lastV=pts.slice().reverse().find(function(p){ return isFinite(p.v); });
    let ya=lastA?Y(lastA.a/1000):null, yv=Y(lastV.v/1000); if(ya!==null&&Math.abs(ya-yv)<13){ if(ya<=yv) yv=ya+13; else ya=yv+13; }
    if(lastA) svg+='<text x="'+(W-R+8)+'" y="'+(ya+4).toFixed(1)+'" font-size="11" font-weight="600" style="fill:var(--ink)">ao5 '+fmt(lastA.a)+'</text>';
    svg+='<text x="'+(W-R+8)+'" y="'+(yv+4).toFixed(1)+'" font-size="11" style="fill:var(--muted)">single</text>';
    svg+='<line id="pCross" x1="0" x2="0" y1="'+T+'" y2="'+(H-B)+'" style="stroke:var(--muted)" stroke-width="1" visibility="hidden"/></svg>';
    host.innerHTML=svg+'<div class="ctip" hidden></div>';
    const el=host.querySelector('svg'), tip=host.querySelector('.ctip'), cross=host.querySelector('#pCross');
    const move=function(e){
      const r=el.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*W, i=Math.max(0,Math.min(n-1,Math.round((x-L)/(W-L-R)*(n-1)))), p=pts[i];
      cross.setAttribute('x1',X(i)); cross.setAttribute('x2',X(i)); cross.setAttribute('visibility','visible');
      tip.hidden=false; tip.innerHTML='Solve #'+(times.length-n+i+1)+' · <b>'+fmtSolve(list[i])+'</b>'+(p.a!==null?' · ao5 <b>'+fmtAvg(p.a)+'</b>':'');
      tip.style.left=Math.max(70,Math.min(r.width-70,X(i)/W*r.width))+'px'; tip.style.top=(isFinite(p.v)?Y(p.v/1000)/H*r.height:T)+'px';
    };
    el.addEventListener('pointermove',move); el.addEventListener('pointerdown',move);
    el.addEventListener('pointerleave',function(){ tip.hidden=true; cross.setAttribute('visibility','hidden'); });
  }
  // --- bars
  const bars=function(host,rows,unit,empty){ if(!rows.length){ host.innerHTML='<p>'+empty+'</p>'; return; } const mx=Math.max.apply(null,rows.map(function(r){ return r[1]; })); host.innerHTML='';
    rows.forEach(function(r){ const d=document.createElement('div'); d.className='hbar'; d.innerHTML='<span class="nm"></span><span class="tr"><span style="width:'+(100*r[1]/mx).toFixed(1)+'%"></span></span><b></b>'; d.querySelector('.nm').textContent=r[0]; d.querySelector('.nm').title=r[0]; d.querySelector('b').textContent=unit(r[1]); host.appendChild(d); }); };
  const sp=all.filter(function(x){ return x.sp&&x.sp.length===4&&x.pen!=='dnf'; }).slice(-50);
  bars($('pSplits'),sp.length?STAGES4.map(function(nm,i){ return [nm,sp.reduce(function(a,x){ return a+x.sp[i]; },0)/sp.length]; }):[],function(v){ return fmt(v); },'Turn on “Stage splits” on the Timer tab and press after each stage. The average time per stage shows here.');
  const byId={}; cases.concat(OLL_EDGES).forEach(function(it){ byId[it.id]=it; });
  const slow=[]; Object.keys(byId).forEach(function(id){ const it=byId[id], a=(algTimes[id]||[]).slice(-5).concat(((AT.data.sp||{})[id]||[])); if(!a.length) return; const moves=parseAlg(it.alg).length||1; slow.push([it.label||it.name,a.reduce(function(x,y){ return x+y; },0)/a.length/moves]); });
  slow.sort(function(a,b){ return b[1]-a[1]; });
  bars($('pSlow'),slow.slice(0,8),function(v){ return (v/1000).toFixed(2)+' s'; },'Nothing timed yet. Use “Time it” on a case card, or do an attack run with “When I press”.');
  const miss=cases.filter(function(it){ return srs[it.id]&&srs[it.id].w>0; }).map(function(it){ return [it.label||it.name,srs[it.id].w]; }).sort(function(a,b){ return b[1]-a[1]; });
  bars($('pMiss'),miss.slice(0,8),function(v){ return v+(v===1?' miss':' misses'); },'No misses recorded yet. The Recall drill fills this in.');
  // --- review table
  const row=function(nm,l){ const seen=l.filter(function(it){ return srs[it.id]; }); return '<tr><td>'+nm+'</td><td>'+l.length+'</td><td>'+l.filter(function(it){ return learned[it.id]; }).length+'</td><td>'+seen.length+'</td><td>'+seen.filter(function(it){ return srs[it.id].b>=3; }).length+'</td><td>'+seen.filter(function(it){ return srs[it.id].d<=t; }).length+'</td></tr>'; };
  $('pReview').innerHTML='<tr><th>Stage</th><th>Cases</th><th>Learned</th><th>Seen in review</th><th>Well known</th><th>Due now</th></tr>'+row('F2L',F2L)+row('OLL',OLL_FULL)+row('PLL',PLL_FULL);
}

window.addEventListener('resize',function(){ if($('view-progress').classList.contains('on')){ clearTimeout(drawProgress.t); drawProgress.t=setTimeout(drawProgress,150); } });

// ---- Case finder: paint what you see, keep the cases that agree with it
const FN={kind:load('cfop-finder','oll'),col:{},paint:'',lay:{},turner:null,front:load('cfop-finder-front','0,0,1')};
const FN_SIDES=['0,0,1','1,0,0','0,0,-1','-1,0,0']; // green, orange, blue, red going round the cube
function fnLayouts(kind){
  if(FN.lay[kind]) return FN.lay[kind];
  const out=[], items=(kind==='f2l'?F2L:kind==='oll'?OLL_FULL:PLL_FULL).concat([null]);
  items.forEach(function(it){
    const S=it?baseCaseState(it):solvedCube();
    for(let a=0;a<4;a++){
      const st=applyAlg(S,parseAlg(AUFS[a])), map={};
      st.forEach(function(s){
        if(kind==='oll'){ if(s.h[1]===1&&s.p[1]===1&&(s.p[0]||s.p[2])) map[fkey(s.p,s.n)]=1; }
        else if(kind==='pll'){ if(s.p[1]===1&&s.n[1]===0) map[fkey(s.p,s.n)]=FN_SIDES.indexOf(s.h.join(',')); }
        else if(eq(s.hp,[1,-1,1])||eq(s.hp,[1,0,1])) map[fkey(s.p,s.n)]=s.h.join(',');
      });
      out.push({it:it,a:a,map:map});
    }
  });
  FN.lay[kind]=out; return out;
}
function fnMatches(){
  const kind=FN.kind, keys=Object.keys(FN.col).filter(function(k){ return FN.col[k]; }), seen=[], hits=[];
  fnLayouts(kind).forEach(function(L){
    let ok;
    if(kind==='oll') ok=keys.every(function(k){ return L.map[k]===1; });
    else if(kind==='pll') ok=[0,1,2,3].some(function(c){ return keys.every(function(k){ return (L.map[k]+c)%4===FN_SIDES.indexOf(FN.col[k]); }); });
    else ok=keys.every(function(k){ return L.map[k]===FN.col[k]; });
    if(ok && seen.indexOf(L.it)<0){ seen.push(L.it); hits.push(L); }
  });
  return {hits:hits,painted:keys.length};
}
function fnPaintable(kind){
  const keys=[];
  solvedCube().forEach(function(s){
    const centre=Math.abs(s.p[0])+Math.abs(s.p[1])+Math.abs(s.p[2])===1;
    if(kind==='oll'){ if(s.p[1]===1&&!centre&&s.n[1]!==-1) keys.push(fkey(s.p,s.n)); }
    else if(kind==='pll'){ if(s.p[1]===1&&s.n[1]===0) keys.push(fkey(s.p,s.n)); }
    else if((s.p[1]===1&&!centre)||(s.p[0]===1&&s.p[2]===1)) keys.push(fkey(s.p,s.n));
  });
  return keys;
}
if(FN_SIDES.indexOf(FN.front)<0) FN.front='0,0,1';
// F2L: the finder works in green/orange internally and shows the pair in the colours picked as "front colour"
function fnDisp(k){ const i=FN_SIDES.indexOf(k); return (FN.kind==='f2l'&&i>=0) ? FN_SIDES[(i+FN_SIDES.indexOf(FN.front))%4] : k; }
function fnFill(k){ return FN.col[k]?CASE_COL[fnDisp(FN.col[k])]:'var(--dim)'; }
function fnDrawInput(){
  const kind=FN.kind, can=fnPaintable(kind);
  if(kind==='f2l'){
    const st=solvedCube().map(function(s){ const k=fkey(s.p,s.n), paint=can.indexOf(k)>=0; return {p:s.p,n:s.n,h:s.h,hp:s.hp,key:paint?k:null,fill:paint?fnFill(k):CASE_COL[fnDisp(s.h.join(','))]}; });
    if(!FN.turner||FN.turner.host!==$('fnIn').firstChild){ $('fnIn').innerHTML='<div></div>'; FN.turner=new Turner($('fnIn').firstChild,240,function(s){ return s.fill; }); FN.turner.attr=function(s){ return s.key?'data-k="'+s.key+'" ':''; }; }
    FN.turner.set(st); return;
  }
  FN.turner=null;
  const w=250, t=w*0.12, g=w*0.02, m=t+g*2, c=(w-2*m)/3;
  const R=function(x,y,ww,hh,p,n){ const k=fkey(p,n), paint=can.indexOf(k)>=0, fill=paint?fnFill(k):(n[1]===1?CASE_COL['0,1,0']:'var(--dim)');
    return '<rect class="st" '+(paint?'data-k="'+k+'" tabindex="0" role="button" aria-label="sticker" ':'')+'x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+ww.toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="3" stroke-width="1.6" style="fill:'+fill+'"/>'; };
  let out='<svg width="'+w+'" height="'+w+'" viewBox="0 0 '+w+' '+w+'" style="max-width:100%;height:auto" role="group" aria-label="Top layer seen from above, front at the bottom. Tap stickers to colour them.">';
  for(let i=-1;i<=1;i++){
    for(let j=-1;j<=1;j++) out+=R(m+(i+1)*c,m+(j+1)*c,c,c,[i,1,j],[0,1,0]);
    out+=R(m+(i+1)*c+3,g*0.5,c-6,t,[i,1,-1],[0,0,-1]); out+=R(m+(i+1)*c+3,w-t-g*0.5,c-6,t,[i,1,1],[0,0,1]);
    out+=R(g*0.5,m+(i+1)*c+3,t,c-6,[-1,1,i],[-1,0,0]); out+=R(w-t-g*0.5,m+(i+1)*c+3,t,c-6,[1,1,i],[1,0,0]);
  }
  $('fnIn').innerHTML=out+'</svg>';
}
function fnDrawOut(){
  const kind=FN.kind, r=fnMatches(), total=(kind==='f2l'?41:kind==='oll'?57:21), host=$('fnOut'); host.innerHTML='';
  const cases=r.hits.filter(function(L){ return L.it; }), solvedHit=r.hits.some(function(L){ return !L.it; });
  $('fnTitle').textContent=r.painted?(cases.length+(cases.length===1?' match':' matches')):'Matches';
  if(!r.painted){ $('fnMsg').textContent='Nothing coloured yet, so all '+total+' cases are possible. Start with the stickers that stand out.'; return; }
  if(!r.hits.length){ $('fnMsg').textContent='No case looks like this. Check the stickers again: '+(kind==='oll'?'each corner and edge has exactly one yellow sticker.':kind==='pll'?'each side colour appears exactly three times, and the colours go green, orange, blue, red around the cube.':'the corner has white plus the two slot colours, and the edge has the two slot colours.'); return; }
  let msg=cases.length>8?'Showing the first 8. Colour more stickers to narrow it down.':cases.length>1?'Colour more stickers to narrow it down.':cases.length===1?'This is your case.':'';
  if(solvedHit) msg=(kind==='f2l'?'This could also be a pair that is already solved. ':kind==='oll'?'This could also be a top that is already all yellow. ':'This could also be a last layer that only needs a U turn. ')+msg;
  $('fnMsg').textContent=msg;
  cases.slice(0,8).forEach(function(L){
    const it=L.it, pre=L.a?invertAlg(parseAlg(AUFS[L.a]))[0].text:'', turn=kind==='f2l'?F2L_PRE[FN.front]:'', col=colFor(it,kind);
    const st=turn?applyAlg(applyAlg(solvedCube(),parseAlg(turn)),invertAlg(parseAlg(it.alg0||it.alg))):baseCaseState(it), nm=it.label?it.nameT.replace('{F}',CNAME[FN.front]):it.name;
    const el=document.createElement('div'); el.className='fnhit';
    el.innerHTML='<div class="pic">'+(kind==='f2l'?cubeSVG(st,col,84):topSVG(st,col,80,kind==='pll'?arrowPairs(it):null))+'</div>'+
      '<div><b></b><div class="alg"></div><small></small></div>';
    el.querySelector('b').textContent=it.label?it.label+' · '+nm:nm;
    el.querySelector('.alg').textContent=(pre?pre+'  ':'')+it.alg;
    el.querySelector('small').textContent=pre?'Turn the top layer '+pre+' first so it sits like the picture, then do the algorithm.':'Your cube already sits like the picture.';
    const b=document.createElement('button'); b.type='button'; b.textContent='Open';
    b.addEventListener('click',function(){ if(!it.label){ openPlayer(it,kind); return; } const id=it.id+'-fn'; if(turn) VAR[id]=turn; else delete VAR[id]; openPlayer({id:id,name:nm,alg:it.alg},kind); });
    el.appendChild(b); host.appendChild(el);
  });
}
function fnDrawPal(reset){
  const kind=FN.kind, pal=$('fnPal'), fr=$('fnFront'); pal.innerHTML=''; fr.innerHTML=''; $('fnFrontRow').hidden=kind!=='f2l';
  const opts=kind==='oll'?[]:kind==='pll'?FN_SIDES.concat(['']):['0,-1,0','0,0,1','1,0,0',''];
  if(reset||opts.indexOf(FN.paint)<0) FN.paint=kind==='oll'?'0,1,0':opts[0];
  opts.forEach(function(k){
    const b=document.createElement('button'); b.type='button'; if(k) b.style.background=CASE_COL[fnDisp(k)]; else b.className='erase';
    const nm=k?CNAME[fnDisp(k)]:'erase'; b.setAttribute('aria-label',k?'Paint with '+nm:'Erase'); b.title=nm; b.setAttribute('aria-pressed',k===FN.paint?'true':'false');
    b.addEventListener('click',function(){ FN.paint=k; pal.querySelectorAll('button').forEach(function(x){ x.setAttribute('aria-pressed',x===b?'true':'false'); }); });
    pal.appendChild(b);
  });
  if(kind==='f2l') FN_SIDES.forEach(function(k){
    const b=document.createElement('button'); b.type='button'; b.style.background=CASE_COL[k]; b.setAttribute('aria-label','My pair has '+CNAME[k]+' in front'); b.title=CNAME[k]+' in front'; b.setAttribute('aria-pressed',k===FN.front?'true':'false');
    b.addEventListener('click',function(){ FN.front=k; save('cfop-finder-front',k); fnDrawPal(false); fnDrawInput(); fnDrawOut(); });
    fr.appendChild(b);
  });
}
function fnSetKind(kind){
  FN.kind=kind; FN.col={}; save('cfop-finder',kind);
  ['f2l','oll','pll'].forEach(function(k){ $('fn-'+k).classList.toggle('on',k===kind); });
  fnDrawPal(true);
  $('fnHow').textContent = kind==='oll' ? 'Tap every sticker that is yellow, on top or on the sides. Tap again to undo.'
    : kind==='pll' ? 'Pick a colour and tap the side stickers. Front of the cube is at the bottom of the picture.'
    : 'Hold the empty slot at the front-right and pick the colour of the front face. Then paint the corner and edge of that pair. Drag to turn the cube.';
  fnDrawInput(); fnDrawOut();
}
function fnTap(el){
  const k=el&&el.dataset?el.dataset.k:null; if(!k) return;
  if(FN.kind==='oll') FN.col[k]=FN.col[k]?'':'0,1,0'; else FN.col[k]=FN.paint;
  fnDrawInput(); fnDrawOut();
  if(FN.kind!=='f2l'){ const again=$('fnIn').querySelector('[data-k="'+k+'"]'); if(again&&document.activeElement===document.body) again.focus({preventScroll:true}); }
}
$('fnIn').addEventListener('click',function(e){ fnTap(e.target); });
$('fnIn').addEventListener('keydown',function(e){ if((e.key==='Enter'||e.key===' ')&&e.target.dataset&&e.target.dataset.k){ e.preventDefault(); const k=e.target.dataset.k; fnTap(e.target); const again=$('fnIn').querySelector('[data-k="'+k+'"]'); if(again) again.focus({preventScroll:true}); } });
$('fnClear').addEventListener('click',function(){ FN.col={}; fnDrawInput(); fnDrawOut(); });
document.querySelectorAll('[data-fk]').forEach(function(b){ b.addEventListener('click',function(){ fnSetKind(b.dataset.fk); }); });
if(['f2l','oll','pll'].indexOf(FN.kind)<0) FN.kind='oll';

// ---- Language: English text is the source; Thai is swapped in per text node and restored on switch
const TH={"Pair colour":"สีของคู่","Slot": "ช่อง", "Front-right": "หน้า-ขวา", "Front-left": "หน้า-ซ้าย", "Back-right": "หลัง-ขวา", "Back-left": "หลัง-ซ้าย", "Front-left slot: every case is the mirror image of the front-right one, solved with the left hand. No cube turn needed.": "ช่องหน้า-ซ้าย: ทุกเคสเป็นภาพกลับด้านของช่องหน้า-ขวา แก้ด้วยมือซ้าย ไม่ต้องหมุนรูบิคทั้งลูก", "Back-right slot: the same cases inserted at the back with R and B turns, no cube turn. The cube is drawn from the front, the way you hold it, so the slot is at the back. Drag a cube to look behind it.": "ช่องหลัง-ขวา: เคสเดิมแต่ใส่ที่ด้านหลังด้วยการหมุน R และ B ไม่ต้องหมุนรูบิคทั้งลูก รูบิควาดจากด้านหน้าแบบที่คุณถือ ช่องจึงอยู่ด้านหลัง ลากรูบิคเพื่อดูด้านหลังได้", "Back-left slot: the same cases inserted at the back with L and B turns, no cube turn. The cube is drawn from the front, the way you hold it, so the slot is at the back. Drag a cube to look behind it.": "ช่องหลัง-ซ้าย: เคสเดิมแต่ใส่ที่ด้านหลังด้วยการหมุน L และ B ไม่ต้องหมุนรูบิคทั้งลูก รูบิควาดจากด้านหน้าแบบที่คุณถือ ช่องจึงอยู่ด้านหลัง ลากรูบิคเพื่อดูด้านหลังได้","Guide": "คู่มือ", "Learn": "เรียนรู้", "How it works": "วิธีใช้งาน", "The order to learn things in, how to read the moves, the short patterns inside the algorithms, and what to work on after the basics.": "ลำดับการเรียน วิธีอ่านสัญลักษณ์การหมุน ท่าสั้น ๆ ที่ซ่อนอยู่ในสูตร และสิ่งที่ควรฝึกต่อหลังจากพื้นฐาน", "Learning order, notation, trigger patterns and what comes after the basics.": "ลำดับการเรียน สัญลักษณ์ ท่า trigger และสิ่งที่ควรทำต่อหลังพื้นฐาน", "A case appears and the clock starts. Pick its algorithm before time runs out.": "เคสจะปรากฏขึ้นและเวลาเริ่มเดิน เลือกสูตรให้ถูกก่อนหมดเวลา", "After each answer the cube plays the right algorithm. Smart review chooses the cases for you each day; you can also drill any set, F2L included, or practise recognising a PLL from only two sides.": "หลังตอบแต่ละครั้งรูบิคจะเล่นสูตรที่ถูกต้อง โหมดทบทวนอัจฉริยะจะเลือกเคสให้ในแต่ละวัน หรือจะฝึกชุดใดก็ได้ รวมถึง F2L และการจำ PLL จากสองด้าน", "Run every PLL, or every OLL, back to back on a real cube.": "ทำ PLL ทุกสูตร หรือ OLL ทุกสูตร ต่อเนื่องกันบนรูบิคจริง", "Set a pace and the next PLL appears by itself, or switch to pressing after each one to get split times. The 3D cube shows each case and plays its algorithm, and the colours change every time so you learn the pattern, not one colouring.": "ตั้งจังหวะแล้ว PLL ถัดไปจะขึ้นเอง หรือเปลี่ยนเป็นกดหลังแต่ละสูตรเพื่อดูเวลาแยก รูบิค 3 มิติแสดงแต่ละเคสและเล่นสูตร และสีจะเปลี่ยนทุกครั้งเพื่อให้จำรูปแบบ ไม่ใช่จำสี", "Scramble with white on top and green in front, then time the solve.": "สแครมเบิลโดยให้สีขาวอยู่บนและสีเขียวอยู่หน้า แล้วจับเวลาแก้", "Hold Space and release to start; press Space again to stop. On a phone, tap the time. Each solve keeps its scramble, so “Solver” on a time shows a CFOP solution for it.": "กด Space ค้างแล้วปล่อยเพื่อเริ่ม กด Space อีกครั้งเพื่อหยุด บนมือถือให้แตะที่เวลา แต่ละครั้งจะเก็บสแครมเบิลไว้ ปุ่ม “Solver” ที่เวลานั้นจะแสดงวิธีแก้แบบ CFOP","Other algorithms": "สูตรอื่น", "Use as main": "ใช้เป็นสูตรหลัก", "Your main algorithm": "สูตรหลักของคุณ", "New setup": "สุ่มท่าจัดใหม่", "Starred only": "เฉพาะที่ติดดาว", "No starred cases yet. Tap the star on a case to add it.": "ยังไม่มีเคสที่ติดดาว แตะดาวบนเคสเพื่อเพิ่ม", "Search a case: T perm, OLL 33, Sune…": "ค้นหาเคส: T perm, OLL 33, Sune…", "Search for a case": "ค้นหาเคส", "No case with that name.": "ไม่พบเคสชื่อนี้", "Pair trainer": "ฝึกจับคู่ F2L", "Hold a solved cube with yellow on top and green in front and do the scramble. The white cross stays solved. Find one pair and plan how to insert it before you turn, then compare with a short solution.": "ถือรูบิคที่แก้แล้วให้สีเหลืองอยู่บนและสีเขียวอยู่หน้า แล้วทำสแครมเบิล cross สีขาวจะยังอยู่ครบ หาหนึ่งคู่และวางแผนการใส่ก่อนหมุน แล้วเทียบกับวิธีแก้แบบสั้น", "Pairs to solve": "จำนวนคู่ที่ต้องแก้", "Three or four": "สามหรือสี่คู่", "Last pair only": "เฉพาะคู่สุดท้าย", "Show solutions": "แสดงวิธีแก้", "Find a pair, plan how to insert it, then check.": "หาหนึ่งคู่ วางแผนการใส่ แล้วตรวจคำตอบ", "Shortest first. Any of these pairs is a fine choice.": "เรียงจากสั้นที่สุด จะเลือกคู่ไหนก็ได้", "One pair is left.": "เหลืออีกหนึ่งคู่", "Front-right slot": "ช่องหน้า-ขวา", "Front-left slot": "ช่องหน้า-ซ้าย", "Back-right slot": "ช่องหลัง-ขวา", "Back-left slot": "ช่องหลัง-ซ้าย", "Play it": "เล่นให้ดู", "Solutions use top-layer turns and simple inserts, so they are short but not always the very shortest. Drag the cube to see the back slots.": "วิธีแก้ใช้การหมุนชั้นบนกับการใส่แบบง่าย จึงสั้นแต่อาจไม่ใช่สั้นที่สุดเสมอไป ลากรูบิคเพื่อดูช่องด้านหลัง", "Scan with camera": "สแกนด้วยกล้อง", "Scan your cube": "สแกนรูบิคของคุณ", "Capture": "ถ่าย", "Take a photo": "ถ่ายรูป", "Take another photo": "ถ่ายรูปใหม่", "Use this face": "ใช้หน้านี้", "Retake": "ถ่ายใหม่", "Zoom": "ซูม", "Face 1 of 6: green centre facing the camera, yellow side on top.": "หน้าที่ 1 จาก 6: หันตรงกลางสีเขียวเข้าหากล้อง ให้ด้านสีเหลืองอยู่บน", "Face 2 of 6: turn the cube so the orange centre faces the camera. Keep yellow on top.": "หน้าที่ 2 จาก 6: หมุนรูบิคให้ตรงกลางสีส้มหันเข้าหากล้อง ให้สีเหลืองอยู่บนเหมือนเดิม", "Face 3 of 6: turn again so the blue centre faces the camera. Keep yellow on top.": "หน้าที่ 3 จาก 6: หมุนอีกครั้งให้ตรงกลางสีน้ำเงินหันเข้าหากล้อง ให้สีเหลืองอยู่บนเหมือนเดิม", "Face 4 of 6: turn again so the red centre faces the camera. Keep yellow on top.": "หน้าที่ 4 จาก 6: หมุนอีกครั้งให้ตรงกลางสีแดงหันเข้าหากล้อง ให้สีเหลืองอยู่บนเหมือนเดิม", "Face 5 of 6: go back to green in front, then tip the cube so the yellow centre faces the camera. Green side at the bottom of the picture.": "หน้าที่ 5 จาก 6: กลับมาให้สีเขียวอยู่หน้า แล้วเอียงรูบิคให้ตรงกลางสีเหลืองหันเข้าหากล้อง ด้านสีเขียวอยู่ล่างของภาพ", "Face 6 of 6: tip the cube the other way so the white centre faces the camera. Green side at the top of the picture.": "หน้าที่ 6 จาก 6: เอียงรูบิคไปอีกทางให้ตรงกลางสีขาวหันเข้าหากล้อง ด้านสีเขียวอยู่บนของภาพ", "Check the nine colours. Tap a square to change it, then use this face.": "ตรวจสีทั้งเก้าช่อง แตะช่องเพื่อเปลี่ยนสี แล้วกดใช้หน้านี้", "Fill the white frame with one face, in even light without glare, then capture.": "จัดให้หนึ่งหน้าเต็มกรอบสีขาว ในแสงสม่ำเสมอไม่มีแสงสะท้อน แล้วกดถ่าย", "The live camera is not available here. Take a photo of each face instead, with the face filling the frame.": "ใช้กล้องสดที่นี่ไม่ได้ ให้ถ่ายรูปทีละหน้าแทน โดยให้หน้านั้นเต็มกรอบ", "Scan finished. Compare the picture with your cube and repaint any wrong sticker, then press “Solve this cube”.": "สแกนเสร็จแล้ว เทียบภาพกับรูบิคของคุณและระบายสติกเกอร์ที่ผิดใหม่ แล้วกด “แก้รูบิคนี้”", "That picture could not be opened. Try another one.": "เปิดรูปนี้ไม่ได้ ลองรูปอื่น", "Starred cases": "เคสที่ติดดาว", "Star this case": "ติดดาวเคสนี้","Neon":"นีออน","Aurora":"ออโรรา","Ocean":"มหาสมุทร","Forest":"ป่า","Terminal":"เทอร์มินัล","Sakura":"ซากุระ","Lavender":"ลาเวนเดอร์","Paper":"กระดาษ","; most people lose the most in F2L.": " คนส่วนใหญ่เสียเวลามากที่สุดในช่วง F2L", "A case appears and the clock starts. Pick its algorithm before time runs out, then watch the cube play the right one. Smart review chooses the cases for you each day; you can also drill any set, F2L included, or practise recognising a PLL from only two sides.": "เคสจะปรากฏขึ้นและเวลาเริ่มเดิน เลือกสูตรให้ถูกก่อนหมดเวลา แล้วดูรูบิคเล่นสูตรที่ถูกต้อง โหมดทบทวนอัจฉริยะจะเลือกเคสให้ในแต่ละวัน หรือจะฝึกชุดใดก็ได้ รวมถึง F2L และการจำ PLL จากสองด้าน", "A half turn.": "หมุนครึ่งรอบ", "A learning order that works": "ลำดับการเรียนที่ได้ผล", "A sexy move that starts with the two-layer r turn.": "sexy move ที่เริ่มด้วยการหมุน r สองชั้น", "A sledgehammer that starts with the two-layer r turn.": "sledgehammer ที่เริ่มด้วยการหมุน r สองชั้น", "A to Z": "A ถึง Z", "A whole OLL of its own (OLL 27). Many longer algorithms are a Sune with something added.": "เป็น OLL เต็มสูตรในตัวเอง (OLL 27) สูตรยาวหลายสูตรคือ Sune ที่เพิ่มบางอย่างเข้าไป", "Add my own algorithm or note": "เพิ่มสูตรหรือโน้ตของฉัน", "After the basics": "หลังจากพื้นฐาน", "All 41 cases are below, drawn for the front-right slot with white on the bottom. Each card gives two solutions: the shortest one, and another way that is usually easier to understand because it is only top-layer turns and three-move inserts (R U R' or F' U F style). Learn whichever your hands prefer. Grey stickers are last-layer pieces that do not matter yet. Drag any cube to look at it from another side, then press “Reset view” to go back. For the other slots, mirror the moves or turn the cube. Most harder cases become one of the basic inserts after a few setup moves, so step through them and watch what the setup does.": "ด้านล่างคือทั้ง 41 เคส วาดสำหรับช่องหน้า-ขวา โดยสีขาวอยู่ด้านล่าง แต่ละการ์ดมีสองวิธี: วิธีที่สั้นที่สุด และอีกวิธีที่มักเข้าใจง่ายกว่าเพราะใช้แค่การหมุนชั้นบนกับการใส่สามจังหวะ (แบบ R U R' หรือ F' U F) เลือกแบบที่มือถนัด สติกเกอร์สีเทาคือชิ้นของชั้นสุดท้ายที่ยังไม่สำคัญ ลากรูบิคเพื่อดูจากด้านอื่น แล้วกด “รีเซ็ตมุมมอง” เพื่อกลับ สำหรับช่องอื่นให้กลับด้านสูตรหรือหมุนรูบิค เคสยาก ๆ ส่วนใหญ่จะกลายเป็นการใส่พื้นฐานหลังจัดไม่กี่จังหวะ ลองดูทีละจังหวะว่าการจัดทำอะไร", "All of them": "ทั้งหมด", "Another way": "อีกวิธีหนึ่ง", "Answer by": "ตอบโดย", "Apply scramble": "ใช้สแครมเบิลนี้", "Attack": "Attack", "Attempts": "จำนวนครั้ง", "Auto": "อัตโนมัติ", "Average of 12": "เฉลี่ย 12 ครั้ง", "Average of 5": "เฉลี่ย 5 ครั้ง", "Avg time": "เวลาเฉลี่ย", "Back": "ย้อนกลับ", "Back colour": "สีด้านหลัง", "Back to yellow on top": "กลับให้สีเหลืองอยู่บน", "Basic inserts": "การใส่พื้นฐาน", "Best": "ดีที่สุด", "Best average of 5": "เฉลี่ย 5 ครั้งที่ดีที่สุด", "Best pressed run": "รอบกดเองที่ดีที่สุด", "Best single": "ครั้งเดียวที่ดีที่สุด", "Best streak": "ต่อเนื่องสูงสุด", "Both pieces in the slot": "ทั้งสองชิ้นอยู่ในช่อง", "Build it on the bottom": "ทำไว้ด้านล่าง", "CFOP is the method most speedcubers use. Start with the beginner route of 16 algorithms, then grow into the full sets: 41 F2L cases, 57 OLLs and 21 PLLs are all here.": "CFOP คือวิธีที่นักแก้รูบิคเร็วส่วนใหญ่ใช้ เริ่มจากเส้นทางมือใหม่ 16 สูตร แล้วค่อยขยายไปชุดเต็ม: F2L 41 เคส, OLL 57 และ PLL 21 มีครบที่นี่", "Case finder": "ค้นหาเคส", "Cases": "เคส", "Cases learned": "เคสที่เรียนแล้ว", "Cases you got wrong most often in the Recall drill.": "เคสที่ตอบผิดบ่อยที่สุดในแบบฝึกทบทวน", "Change the colours each time": "เปลี่ยนสีทุกครั้ง", "Choosing the algorithm": "เลือกสูตร", "Choosing the name": "เลือกชื่อ", "Clear": "ล้าง", "Clear colours": "ล้างสี", "Clear results": "ล้างผลลัพธ์", "Clear this session": "ล้างเซสชันนี้", "Clear times": "ล้างเวลา", "Close": "ปิด", "Colour in what you see and find which F2L, OLL or PLL case it is.": "ระบายสีตามที่เห็น แล้วหาว่าเป็นเคส F2L, OLL หรือ PLL ใด", "Compare the two stickers facing up. If they match, the pieces go in as a joined pair; if they differ, they meet as the slot opens.": "เทียบสติกเกอร์สองชิ้นที่หันขึ้น ถ้าสีตรงกัน ชิ้นจะเข้าเป็นคู่ที่ติดกัน ถ้าไม่ตรง ทั้งสองจะมาเจอกันตอนเปิดช่อง", "Correct": "ถูก", "Count the yellow corners on top, then check which way the others face. None: H or Pi. One: Sune or Anti-Sune. Two: Headlights, T or Bowtie.": "นับมุมสีเหลืองด้านบน แล้วดูว่ามุมที่เหลือหันไปทางไหน ไม่มีเลย: H หรือ Pi หนึ่งมุม: Sune หรือ Anti-Sune สองมุม: Headlights, T หรือ Bowtie", "Count the yellow edges on top: none, two in an L, or two in a line. Corners do not matter yet.": "นับขอบสีเหลืองด้านบน: ไม่มี, สองชิ้นเป็นรูป L, หรือสองชิ้นเป็นเส้นตรง มุมยังไม่ต้องสนใจ", "Cross": "Cross", "Cross on the bottom.": "Cross ไว้ด้านล่าง", "Cross trainer": "ฝึก Cross", "Dark": "มืด", "Delete session": "ลบเซสชัน", "Diagrams show the top face from above, front at the bottom. A bar outside the square means that piece's yellow sticker faces sideways. Turn the top layer until your cube matches a diagram, then run its algorithm. In the 2-look set, skip to look 2 if the cross is already there. The full set is grouped by the shape the yellow stickers make.": "แผนภาพแสดงหน้าบนมองจากด้านบน ด้านหน้าอยู่ล่างของภาพ แถบนอกสี่เหลี่ยมหมายถึงสติกเกอร์สีเหลืองของชิ้นนั้นหันออกด้านข้าง หมุนชั้นบนจนรูบิคตรงกับแผนภาพ แล้วทำสูตร ในชุด 2-look ถ้ามีกากบาทแล้วให้ข้ามไป look 2 ชุดเต็มจัดกลุ่มตามรูปร่างของสติกเกอร์สีเหลือง", "Do a few timed solves on the Timer tab and the chart appears here.": "จับเวลาแก้สักสองสามครั้งที่แท็บจับเวลา แล้วกราฟจะปรากฏที่นี่", "Dot": "จุด", "Drag the cube to look at it from any side. A “Reset view” button appears next to it once you have turned it.": "ลากรูบิคเพื่อดูจากด้านใดก็ได้ ปุ่ม “รีเซ็ตมุมมอง” จะปรากฏข้าง ๆ เมื่อหมุนแล้ว", "Drills": "แบบฝึก", "Due for review": "ถึงกำหนดทบทวน", "Due now": "ถึงกำหนดตอนนี้", "Each card has Setup moves that create the case from a solved cube (yellow on top, green in front) and a “Time it” button with its own timer.": "แต่ละการ์ดมีท่าจัดเคส (Setup) ที่สร้างเคสจากรูบิคที่แก้แล้ว (เหลืองบน เขียวหน้า) และปุ่ม “จับเวลา” ที่มีตัวจับเวลาของตัวเอง", "Each of the four slots takes a pair: a white corner and the edge with its two other colours. Find both pieces, line them up in the top layer with U turns, then insert them as one unit.": "แต่ละช่องทั้งสี่รับหนึ่งคู่: มุมสีขาวกับขอบที่มีอีกสองสีเดียวกัน หาทั้งสองชิ้น จัดให้ตรงกันในชั้นบนด้วยการหมุน U แล้วใส่เข้าไปพร้อมกัน", "Edge already in the slot": "ขอบอยู่ในช่องแล้ว", "Enter your cube and get a solution in CFOP order.": "ใส่รูบิคของคุณ แล้วรับวิธีแก้ตามลำดับ CFOP", "Enter your cube and get a solution in CFOP order: cross, four F2L pairs, OLL, PLL. The last two steps use the same algorithms as the cards, so you can see which case you had.": "ใส่รูบิคของคุณ แล้วรับวิธีแก้ตามลำดับ CFOP: cross, F2L สี่คู่, OLL, PLL สองขั้นสุดท้ายใช้สูตรเดียวกับในการ์ด จึงเห็นได้ว่าเป็นเคสไหน", "Every 10 seconds": "ทุก 10 วินาที", "Every 15 seconds": "ทุก 15 วินาที", "Every 2 seconds": "ทุก 2 วินาที", "Every 3 seconds": "ทุก 3 วินาที", "Every 4 seconds": "ทุก 4 วินาที", "Every 5 seconds": "ทุก 5 วินาที", "Every 6 seconds": "ทุก 6 วินาที", "Every 8 seconds": "ทุก 8 วินาที", "F2L · all 41": "F2L · ทั้ง 41", "Fastest pace finished": "จังหวะเร็วสุดที่ทำจบ", "Fewer cube rotations.": "หมุนรูบิคทั้งลูกให้น้อยลง", "Final turn": "หมุนครั้งสุดท้าย", "First two layers": "สองชั้นแรก", "Four white edges on the bottom, matched to the side centres.": "ขอบสีขาวสี่ชิ้นที่ด้านล่าง ตรงกับสีตรงกลางด้านข้าง", "From “Time it” on the cards and from pressed attack runs: seconds per move, slowest first.": "จาก “จับเวลา” บนการ์ดและจากรอบ attack ที่กดเอง: วินาทีต่อหนึ่งจังหวะ ช้าสุดอยู่บน", "Front colour": "สีด้านหน้า", "Full · 21": "เต็ม · 21", "Full · 57": "เต็ม · 57", "Hide the name at first, so I have to recognise it": "ซ่อนชื่อก่อน เพื่อให้ฉันต้องจำเคสเอง", "High contrast": "คอนทราสต์สูง", "Hold Space and release to start, press Space to stop. On a phone, tap the time.": "กด Space ค้างแล้วปล่อยเพื่อเริ่ม กด Space เพื่อหยุด บนมือถือให้แตะที่ตัวเลขเวลา", "Hold Space and release to start; on a phone, tap the time. With a pace set, the next PLL appears by itself, and pressing skips ahead. Esc stops the run.": "กด Space ค้างแล้วปล่อยเพื่อเริ่ม บนมือถือให้แตะที่เวลา เมื่อตั้งจังหวะไว้ PLL ถัดไปจะขึ้นเอง และการกดจะข้ามไปก่อน กด Esc เพื่อหยุดรอบ", "Hold the cube with yellow on top and green in front. Pick a colour, then click stickers on the 3D cube or the flat picture to paint each face as you see it. The centres are fixed. The back face is drawn as you see it after turning the cube around sideways.": "ถือรูบิคให้สีเหลืองอยู่บนและสีเขียวอยู่หน้า เลือกสี แล้วคลิกสติกเกอร์บนรูบิค 3 มิติหรือภาพแบน เพื่อระบายแต่ละหน้าตามที่เห็น สีตรงกลางถูกกำหนดไว้แล้ว หน้าด้านหลังวาดตามที่เห็นเมื่อหมุนรูบิคไปด้านข้าง", "Hold white down from the start. You never flip the cube over afterwards, and the F2L pieces you need next are all visible in the top layer.": "ถือสีขาวไว้ด้านล่างตั้งแต่เริ่ม จะไม่ต้องพลิกรูบิคอีก และชิ้น F2L ที่ต้องใช้ต่อไปจะมองเห็นได้ในชั้นบน", "How to use this page": "วิธีใช้หน้านี้", "Include": "รวม", "Inspection gives you 15 seconds to look before the solve; starting late adds +2, and after 17 seconds the solve counts as DNF. With stage splits on, press after the cross, after F2L, after OLL, and at the end.": "ช่วงตรวจดูให้เวลา 15 วินาทีก่อนเริ่มแก้ เริ่มช้าจะบวก +2 และเกิน 17 วินาทีนับเป็น DNF เมื่อเปิดแบ่งเวลาตามขั้น ให้กดหลัง cross, หลัง F2L, หลัง OLL และตอนจบ", "Install as app": "ติดตั้งเป็นแอป", "Intuitive F2L.": "F2L แบบเข้าใจเอง", "Keys: 1 to 4 pick an answer, Enter starts or goes to the next case.": "ปุ่ม: 1 ถึง 4 เลือกคำตอบ Enter เริ่มหรือไปเคสถัดไป", "Know the colour order": "รู้ลำดับสี", "Know which stage costs you time.": "รู้ว่าขั้นไหนกินเวลา", "L shape": "รูปตัว L", "Last pressed run": "รอบกดเองล่าสุด", "Learn the four basic inserts, then reduce every other case to one of them. Understanding beats memorising here.": "เรียนการใส่พื้นฐานสี่แบบ แล้วเปลี่ยนเคสอื่นทั้งหมดให้เป็นหนึ่งในนั้น ตรงนี้ความเข้าใจสำคัญกว่าการท่องจำ", "Learn these four first. Every case below is turned into one of them.": "เรียนสี่แบบนี้ก่อน ทุกเคสด้านล่างจะถูกเปลี่ยนเป็นหนึ่งในนี้", "Learn to insert pairs into the back slots without turning the whole cube. The second solution on many F2L cards opens the slot from the other side.": "ฝึกใส่คู่ลงช่องด้านหลังโดยไม่ต้องหมุนรูบิคทั้งลูก วิธีที่สองในการ์ด F2L หลายใบเปิดช่องจากอีกด้าน", "Learned": "เรียนแล้ว", "Light": "สว่าง", "Line": "เส้นตรง", "Look 1: make the yellow cross": "Look 1: ทำกากบาทสีเหลือง", "Look 1: place the corners": "Look 1: วางมุม", "Look 2: orient the corners": "Look 2: หันมุมให้ถูก", "Look 2: place the edges": "Look 2: วางขอบ", "Look ahead in F2L.": "มองล่วงหน้าใน F2L", "Look for headlights. One side with headlights: T perm. No headlights anywhere: Y perm. Headlights on all four sides: corners are done.": "มองหา headlights (มุมสองชิ้นสีเดียวกันบนด้านเดียว) มีด้านเดียว: T perm ไม่มีเลย: Y perm มีทั้งสี่ด้าน: มุมเสร็จแล้ว", "Looking down at the yellow centre, the side centres run clockwise:": "เมื่อมองลงที่ตรงกลางสีเหลือง สีตรงกลางด้านข้างเรียงตามเข็มนาฬิกา:", "Lower case turns two layers: the face and the middle layer behind it.": "ตัวพิมพ์เล็กคือหมุนสองชั้น: หน้านั้นกับชั้นกลางที่อยู่ถัดไป", "Make the whole top face yellow.": "ทำให้หน้าบนเป็นสีเหลืองทั้งหมด", "Matches": "เคสที่ตรงกัน", "Menu": "เมนู", "Midnight": "มิดไนต์", "Mint": "มินต์", "Most algorithms are built from a few short move patterns that your hands can learn as one motion. Learn these first, then remember an algorithm as a chain of patterns instead of single moves. On every card the patterns are underlined and named under the algorithm, for example T-shape OLL 33 is just sexy move + sledgehammer.": "สูตรส่วนใหญ่ประกอบจากชุดท่าสั้น ๆ ไม่กี่แบบที่มือเรียนรู้เป็นจังหวะเดียวได้ เรียนท่าเหล่านี้ก่อน แล้วจำสูตรเป็นท่าที่ต่อกันแทนการจำทีละจังหวะ ในทุกการ์ด ท่าจะถูกขีดเส้นใต้และบอกชื่อใต้สูตร เช่น OLL 33 รูปตัว T ก็คือ sexy move + sledgehammer", "Most missed in recall": "ตอบผิดบ่อยที่สุดในการทบทวน", "Move the top pieces to their places. Solved.": "ย้ายชิ้นด้านบนไปยังตำแหน่ง เสร็จสมบูรณ์", "My algorithm": "สูตรของฉัน", "My note": "โน้ตของฉัน", "New scramble": "สแครมเบิลใหม่", "New session": "เซสชันใหม่", "Next PLL": "PLL ถัดไป", "Next move": "จังหวะถัดไป", "No limit": "ไม่จำกัด", "No misses recorded yet. The Recall drill fills this in.": "ยังไม่มีการตอบผิด แบบฝึกทบทวนจะเติมข้อมูลส่วนนี้", "No solves in this session yet.": "เซสชันนี้ยังไม่มีการแก้", "Not sure which case you have? Colour in the stickers you see and the matching cases appear. You do not have to fill in everything: the list narrows with every sticker.": "ไม่แน่ใจว่าเป็นเคสไหน? ระบายสติกเกอร์ตามที่เห็น แล้วเคสที่ตรงกันจะปรากฏ ไม่ต้องระบายทั้งหมด รายการจะแคบลงทุกครั้งที่ระบาย", "Notation": "สัญลักษณ์การหมุน", "Nothing timed yet. Use “Time it” on a case card, or do an attack run with “When I press”.": "ยังไม่มีการจับเวลา ใช้ “จับเวลา” บนการ์ดเคส หรือทำรอบ attack แบบ “เมื่อฉันกด”", "OLL · 2-look (10)": "OLL · 2-look (10)", "OLL · full (57)": "OLL · เต็ม (57)", "Once you know full PLL and most of OLL, speed comes less from new algorithms and more from seeing things sooner. In rough order of payoff:": "เมื่อรู้ PLL ครบและ OLL เกือบทั้งหมดแล้ว ความเร็วจะมาจากการมองเห็นเร็วขึ้นมากกว่าสูตรใหม่ เรียงตามความคุ้มค่าโดยประมาณ:", "One solved bar means a U perm; the arrows show which direction. No bar: H if every edge shows the opposite colour, Z if it shows a neighbouring colour.": "มีแถบที่เสร็จแล้วหนึ่งด้านคือ U perm ลูกศรบอกทิศทาง ไม่มีแถบ: เป็น H ถ้าขอบทุกชิ้นเป็นสีตรงข้าม เป็น Z ถ้าเป็นสีข้างเคียง", "Only cases I ticked as Learned": "เฉพาะเคสที่ฉันติ๊กว่าเรียนแล้ว", "Only ticked as Learned": "เฉพาะที่ติ๊กว่าเรียนแล้ว", "Open this case": "เปิดเคสนี้", "Opens in its own window on this computer.": "เปิดในหน้าต่างของตัวเองบนคอมพิวเตอร์เครื่องนี้", "Or enter a scramble": "หรือใส่สแครมเบิล", "Order": "ลำดับ", "Orient": "Orient", "Orient last layer": "หันชั้นสุดท้าย (OLL)", "Orient the last layer": "หันชั้นสุดท้าย (OLL)", "PLL from two sides only (21)": "PLL จากสองด้านเท่านั้น (21)", "PLL · 2-look (6)": "PLL · 2-look (6)", "PLL · full (21)": "PLL · เต็ม (21)", "Pair each white corner with its edge and insert them together.": "จับคู่มุมสีขาวกับขอบของมัน แล้วใส่เข้าไปพร้อมกัน", "Pattern:": "รูปแบบ:", "Permute": "Permute", "Permute last layer": "สลับตำแหน่งชั้นสุดท้าย (PLL)", "Permute the last layer": "สลับตำแหน่งชั้นสุดท้าย (PLL)", "Pick the right algorithm for a random case before time runs out.": "เลือกสูตรที่ถูกสำหรับเคสสุ่มก่อนหมดเวลา", "Place the white edges in that order relative to each other, ignoring the centres. One D turn at the end lines all four up.": "วางขอบสีขาวตามลำดับนั้นเทียบกันเอง โดยยังไม่สนสีตรงกลาง หมุน D หนึ่งครั้งตอนท้ายจะตรงทั้งสี่ชิ้น", "Plan in inspection": "วางแผนในช่วงตรวจดู", "Plan the cross and the first pair.": "วางแผน cross และคู่แรก", "Play": "เล่น", "Play it": "เล่นให้ดู", "Play the algorithm on the 3D cube": "เล่นสูตรบนรูบิค 3 มิติ", "Practise": "ฝึก", "Practise this algorithm": "ฝึกสูตรนี้", "Practise until you can plan it before the first turn.": "ฝึกจนวางแผนได้ก่อนหมุนครั้งแรก", "Press Start. A new case appears and the clock starts running.": "กดเริ่ม เคสใหม่จะปรากฏและเวลาเริ่มเดิน", "Progress": "ความก้าวหน้า", "Progress is saved in this browser": "ความก้าวหน้าถูกบันทึกในเบราว์เซอร์นี้", "Random colours": "สุ่มสี", "Recall drill": "แบบฝึกทบทวน", "Recognise PLL from two sides.": "จำ PLL จากสองด้าน", "Recognise:": "สังเกต:", "Reset cube": "รีเซ็ตรูบิค", "Reset score": "รีเซ็ตคะแนน", "Reset to solved": "รีเซ็ตเป็นแก้แล้ว", "Reset view": "รีเซ็ตมุมมอง", "Restart": "เริ่มใหม่", "Results": "ผลลัพธ์", "Review status": "สถานะการทบทวน", "Right hand takes the corner out and puts it back while the index finger flicks F. Six in a row return the cube.": "มือขวาดึงมุมออกแล้วใส่กลับ ขณะที่นิ้วชี้ดีด F ทำหกครั้งติดกันรูบิคจะกลับเหมือนเดิม", "Run every PLL or OLL back to back, at a set pace or against the clock.": "ทำ PLL หรือ OLL ทุกสูตรต่อเนื่อง ตามจังหวะที่ตั้งหรือแข่งกับเวลา", "Run every PLL, or every OLL, back to back on a real cube. Set a pace and the next PLL appears by itself, or switch to pressing after each one to get split times. The 3D cube shows each case and plays its algorithm, and the colours change every time so you learn the pattern, not one colouring.": "ทำ PLL ทุกสูตร หรือ OLL ทุกสูตร ต่อเนื่องกันบนรูบิคจริง ตั้งจังหวะแล้ว PLL ถัดไปจะขึ้นเอง หรือเปลี่ยนเป็นกดหลังแต่ละสูตรเพื่อดูเวลาแยก รูบิค 3 มิติแสดงแต่ละเคสและเล่นสูตร และสีจะเปลี่ยนทุกครั้งเพื่อให้จำรูปแบบ ไม่ใช่จำสี", "Runs": "จำนวนรอบ", "Save": "บันทึก", "Score": "คะแนน", "Scramble with white on top and green in front, then time the solve. Hold Space and release to start; press Space again to stop. On a phone, tap the time. Each solve keeps its scramble, so “Solver” on a time shows a CFOP solution for it.": "สแครมเบิลโดยให้สีขาวอยู่บนและสีเขียวอยู่หน้า แล้วจับเวลาแก้ กด Space ค้างแล้วปล่อยเพื่อเริ่ม กด Space อีกครั้งเพื่อหยุด บนมือถือให้แตะที่เวลา แต่ละครั้งจะเก็บสแครมเบิลไว้ ปุ่ม “Solver” ที่เวลานั้นจะแสดงวิธีแก้แบบ CFOP", "Scramble your cube with white on top and green in front, then turn it over so white is underneath. Plan the whole cross before you move, then check it against the shortest one.": "สแครมเบิลรูบิคโดยให้สีขาวอยู่บนและสีเขียวอยู่หน้า แล้วพลิกให้สีขาวอยู่ด้านล่าง วางแผน cross ทั้งหมดก่อนขยับ แล้วเทียบกับแบบที่สั้นที่สุด", "Scramble, plan the cross, then solve it with your eyes closed. Next, solve with a limit of 8 moves. When both feel easy, start tracking the first F2L pair while you finish the cross.": "สแครมเบิล วางแผน cross แล้วแก้โดยหลับตา จากนั้นแก้ให้ได้ภายใน 8 จังหวะ เมื่อทั้งสองอย่างง่ายแล้ว ให้เริ่มมองหาคู่ F2L แรกขณะทำ cross", "Scrambled cube": "รูบิคที่สแครมเบิลแล้ว", "Scrambles are applied the usual way, with white on top and green in front. The picture above then shows the result turned over, yellow on top.": "สแครมเบิลใช้แบบปกติ คือสีขาวอยู่บนและสีเขียวอยู่หน้า ภาพด้านบนจะแสดงผลหลังพลิกให้สีเหลืองอยู่บน", "Scrambles, solve times and averages.": "สแครมเบิล เวลาแก้ และค่าเฉลี่ย", "Scrambling": "กำลังสแครมเบิล", "Seen in review": "เคยทบทวนแล้ว", "Set up the case: hold a solved cube with yellow on top and green in front, then do": "จัดเคส: ถือรูบิคที่แก้แล้วให้สีเหลืองอยู่บนและสีเขียวอยู่หน้า แล้วทำ", "Settings": "การตั้งค่า", "Setup": "Setup", "Show cases from a random angle": "แสดงเคสจากมุมสุ่ม", "Show each algorithm as a hint": "แสดงสูตรเป็นคำใบ้", "Show only the cross pieces": "แสดงเฉพาะชิ้นของ cross", "Show the shortest cross": "แสดง cross ที่สั้นที่สุด", "Shuffled": "สุ่มลำดับ", "Single solve": "แก้ครั้งเดียว", "Six algorithms: two for corners, four for edges.": "หกสูตร: สองสูตรสำหรับมุม สี่สูตรสำหรับขอบ", "Slowest algorithms": "สูตรที่ช้าที่สุด", "Smart review (what is due today)": "ทบทวนอัจฉริยะ (ที่ถึงกำหนดวันนี้)", "Smart review brings each case back just before you would forget it: a right answer pushes it further away (1, 2, 4, 8 days and so on), a miss brings it back today. Up to five new cases are added each day.": "ทบทวนอัจฉริยะจะนำแต่ละเคสกลับมาก่อนที่จะลืม ตอบถูกจะเลื่อนออกไปไกลขึ้น (1, 2, 4, 8 วัน เป็นต้น) ตอบผิดจะกลับมาวันนี้ เพิ่มเคสใหม่ได้สูงสุดวันละห้าเคส", "Solution": "วิธีแก้", "Solve the cube in four stages": "แก้รูบิคในสี่ขั้นตอน", "Solve the four white edges so each one also matches the centre next to it. There is nothing to memorise, but this stage decides how smoothly the rest of the solve starts.": "แก้ขอบสีขาวสี่ชิ้นให้แต่ละชิ้นตรงกับสีตรงกลางข้าง ๆ ด้วย ไม่มีอะไรต้องท่องจำ แต่ขั้นนี้กำหนดว่าส่วนที่เหลือจะเริ่มได้ลื่นแค่ไหน", "Solve this cube": "แก้รูบิคนี้", "Solve times": "เวลาแก้", "Solved or twisted, the corner has to come out to meet its edge. Line the edge up first so the two pair up on the way out.": "ไม่ว่าจะถูกหรือบิดอยู่ มุมต้องออกมาเจอกับขอบของมัน จัดขอบให้ตรงก่อน เพื่อให้ทั้งสองจับคู่กันตอนออกมา", "Solver": "Solver", "Solves": "จำนวนครั้ง", "Something is stuck in the slot the wrong way round. Take the pair out with one trigger, then solve the case you get.": "มีชิ้นติดอยู่ในช่องแบบกลับด้าน นำคู่ออกมาด้วยหนึ่งท่า แล้วแก้เคสที่ได้", "Speed": "ความเร็ว", "Speedcubing method · learn and practise · by Radar": "วิธีแก้รูบิคเร็ว · เรียนและฝึก · โดย Radar", "Stage": "ขั้น", "Stage 1": "ขั้นที่ 1", "Stage 2": "ขั้นที่ 2", "Stage 3": "ขั้นที่ 3", "Stage 4": "ขั้นที่ 4", "Stage splits": "แบ่งเวลาตามขั้น", "Start": "เริ่ม", "Step through": "ดูทีละจังหวะ", "Stop this run": "หยุดรอบนี้", "Streak": "ต่อเนื่อง", "Sunset": "ซันเซ็ต", "Switch the PLL tab to the full set and finish all 21 first. The 57 OLLs come after that, one shape group at a time.": "สลับแท็บ PLL เป็นชุดเต็มแล้วเรียนให้ครบ 21 ก่อน จากนั้นค่อยเรียน OLL 57 ทีละกลุ่มรูปร่าง", "Tap a case to see its solution.": "แตะเคสเพื่อดูวิธีแก้", "Tap every sticker that is yellow, on top or on the sides. Tap again to undo.": "แตะทุกสติกเกอร์ที่เป็นสีเหลือง ทั้งด้านบนและด้านข้าง แตะอีกครั้งเพื่อยกเลิก", "Ten algorithms: three for the yellow cross, seven for the corners.": "สิบสูตร: สามสูตรสำหรับกากบาทสีเหลือง เจ็ดสูตรสำหรับมุม", "The 3D cube and the flat picture show the same cube. Paint on either one. You can also drag the 3D cube to look around it. Turning the view only changes what you see; the solution still starts with yellow on top and green in front.": "รูบิค 3 มิติและภาพแบนแสดงรูบิคลูกเดียวกัน ระบายที่ใดก็ได้ ลากรูบิค 3 มิติเพื่อดูรอบ ๆ ได้ การหมุนมุมมองเปลี่ยนแค่สิ่งที่เห็น วิธีแก้ยังเริ่มจากเหลืองบน เขียวหน้า", "The Sune run backwards (OLL 26).": "Sune ทำย้อนกลับ (OLL 26)", "The bars around each diagram show the side colours as they sit before the algorithm, and the arrows show where each piece has to go. Look for patterns, not single stickers: two matching corners on one side are “headlights”, three in a row is a solved bar. No headlights anywhere means Y perm. Turn the top layer to match the diagram, run the algorithm, and finish with a U turn if the layer is still offset.": "แถบรอบแผนภาพแสดงสีด้านข้างก่อนทำสูตร และลูกศรแสดงว่าแต่ละชิ้นต้องไปที่ใด มองหารูปแบบ ไม่ใช่สติกเกอร์เดี่ยว: มุมสองชิ้นสีเดียวกันบนด้านหนึ่งคือ “headlights” สามชิ้นเรียงกันคือแถบที่เสร็จแล้ว ไม่มี headlights เลยคือ Y perm หมุนชั้นบนให้ตรงกับแผนภาพ ทำสูตร แล้วจบด้วยการหมุน U ถ้าชั้นยังเหลื่อมอยู่", "The cube is drawn seen from below so the white side is visible. Drag it to look around.": "รูบิคถูกวาดให้มองจากด้านล่างเพื่อให้เห็นด้านสีขาว ลากเพื่อดูรอบ ๆ", "The edge is in place or flipped. Bring the corner over the slot, then lift the edge out to meet it.": "ขอบอยู่ถูกที่หรือกลับด้านอยู่ นำมุมมาไว้เหนือช่อง แล้วยกขอบออกมาเจอกัน", "The middle layer between L and R, turned the way L turns.": "ชั้นกลางระหว่าง L กับ R หมุนทิศเดียวกับ L", "The most common four moves in cubing. Do it six times in a row and the cube is back where it started.": "สี่จังหวะที่ใช้บ่อยที่สุดในการแก้รูบิค ทำหกครั้งติดกันรูบิคจะกลับเหมือนเดิม", "The same turn, counter-clockwise.": "หมุนแบบเดียวกัน แต่ทวนเข็มนาฬิกา", "The sexy move backwards. It undoes a sexy move.": "sexy move ทำย้อนกลับ ใช้ยกเลิก sexy move", "The sexy move mirrored for the left hand.": "sexy move แบบกลับด้านสำหรับมือซ้าย", "The sledgehammer backwards.": "sledgehammer ทำย้อนกลับ", "The top is yellow; now the pieces move to their places. With two looks you fix the corners first, then cycle the edges. The full set of 21 does both at once.": "ด้านบนเป็นสีเหลืองแล้ว ตอนนี้ย้ายชิ้นไปยังตำแหน่ง แบบสอง look จะแก้มุมก่อนแล้ววนขอบ ชุดเต็ม 21 สูตรทำทั้งสองอย่างในครั้งเดียว", "Theme": "ธีม", "Then grow.": "แล้วค่อยขยาย", "Tick “Learned” on a case card and the meters above fill in. Progress is kept in this browser only.": "ติ๊ก “เรียนแล้ว” บนการ์ดเคส แล้วแถบความก้าวหน้าด้านบนจะเพิ่มขึ้น", "Time it": "จับเวลา", "Time limit": "จำกัดเวลา", "Timed solves": "จำนวนครั้งที่จับเวลา", "Timer": "จับเวลา", "Times": "เวลา", "Tip back": "เอียงไปหลัง", "Tip forward": "เอียงมาหน้า", "To practise a case on a real cube, start from a solved cube held with yellow on top and green in front, and do the Setup moves on its card. The cube then matches the picture. “Time it” opens a timer that keeps your times for that one algorithm.": "ฝึกเคสบนรูบิคจริง: เริ่มจากรูบิคที่แก้แล้ว ถือให้เหลืองอยู่บน เขียวอยู่หน้า แล้วทำท่า Setup บนการ์ด รูบิคจะตรงกับภาพ “จับเวลา” เปิดตัวจับเวลาที่เก็บเวลาของสูตรนั้นโดยเฉพาะ", "To practise a case on a real cube, start from a solved cube held with yellow on top and green in front, and do the Setup moves on its card. “Time it” opens a timer that keeps your times for that one algorithm.": "ฝึกเคสบนรูบิคจริง: เริ่มจากรูบิคที่แก้แล้ว ถือให้เหลืองอยู่บน เขียวอยู่หน้า แล้วทำท่า Setup บนการ์ด “จับเวลา” เปิดตัวจับเวลาที่เก็บเวลาของสูตรนั้นโดยเฉพาะ", "Tool": "เครื่องมือ", "Trainer": "Trainer", "Triggers: short patterns inside the algorithms": "Triggers: ท่าสั้น ๆ ที่ซ่อนอยู่ในสูตร", "Try the moves": "ลองหมุน", "Turn left": "หมุนซ้าย", "Turn on stage splits in the": "เปิดแบ่งเวลาตามขั้นใน", "Turn on “Stage splits” on the Timer tab and press after each stage. The average time per stage shows here.": "เปิด “แบ่งเวลาตามขั้น” ที่แท็บจับเวลา แล้วกดหลังแต่ละขั้น เวลาเฉลี่ยต่อขั้นจะแสดงที่นี่", "Turn right": "หมุนขวา", "Turn the right, left, up, down, front or back face a quarter turn clockwise, as seen looking straight at that face.": "หมุนหน้าขวา ซ้าย บน ล่าง หน้า หรือหลัง หนึ่งในสี่รอบตามเข็มนาฬิกา เมื่อมองตรงไปที่หน้านั้น", "Turn the whole cube: x like R, y like U, z like F.": "หมุนรูบิคทั้งลูก: x เหมือน R, y เหมือน U, z เหมือน F", "Use the": "ใช้", "Use the Timer's scramble": "ใช้สแครมเบิลจากตัวจับเวลา", "Watch and practise": "ดูและฝึก", "Watch the solve": "ดูการแก้", "Well known": "จำได้ดี", "What your practice adds up to: timed solves, where the time goes inside a solve, and which cases need work.": "ผลรวมของการฝึก: การแก้ที่จับเวลา เวลาหายไปตรงไหนในการแก้ และเคสที่ต้องฝึกเพิ่ม", "When I press": "เมื่อฉันกด", "Where the time goes": "เวลาหายไปที่ไหน", "While your hands insert one pair, your eyes look for the next. Turn slower than you can, without pauses; that is faster than fast turning with stops.": "ขณะที่มือใส่คู่หนึ่ง ตาให้มองหาคู่ถัดไป หมุนให้ช้ากว่าที่ทำได้โดยไม่หยุด จะเร็วกว่าหมุนเร็วแล้วหยุดคิด", "With two looks you need ten algorithms: first turn the top edges yellow-side up to form a cross, then do the same for the corners. The full set solves any of the 57 cases in one algorithm.": "แบบสอง look ใช้สิบสูตร: หันขอบด้านบนให้สีเหลืองขึ้นเป็นกากบาทก่อน แล้วทำแบบเดียวกันกับมุม ชุดเต็มแก้ได้ทั้ง 57 เคสในสูตรเดียว", "With white on top the corner cannot go straight in. The first moves turn it onto its side and leave a simpler case.": "เมื่อสีขาวอยู่บน มุมจะใส่ตรง ๆ ไม่ได้ จังหวะแรก ๆ จะพลิกมันไปด้านข้างและเหลือเคสที่ง่ายกว่า", "You get 15 seconds before a timed solve. Every cross can be solved in 8 moves or fewer, so aim to see all four edges before you turn anything.": "มีเวลา 15 วินาทีก่อนการแก้แบบจับเวลา ทุก cross แก้ได้ใน 8 จังหวะหรือน้อยกว่า จึงควรมองให้เห็นขอบทั้งสี่ก่อนหมุน", "You should not need to turn the cube to see the back. The": "ไม่ควรต้องหมุนรูบิคเพื่อดูด้านหลัง ใน", "Your case": "เคสของคุณ", "Your cube": "รูบิคของคุณ", "Your times over time, where a solve goes, and the cases to work on.": "เวลาของคุณตามช่วงเวลา การแก้ใช้เวลาไปกับอะไร และเคสที่ควรฝึก", "blue": "น้ำเงิน", "cross trainer": "ตัวฝึก cross", "green": "เขียว", "has a “PLL from two sides only” set for this.": "มีชุด “PLL จากสองด้านเท่านั้น” สำหรับเรื่องนี้", "no algorithms": "ไม่มีสูตร", "orange": "ส้ม", "red": "แดง", "until you can plan every cross, then start tracking where one corner and edge end up.": "จนวางแผนได้ทุก cross แล้วเริ่มตามดูว่ามุมและขอบหนึ่งคู่ไปอยู่ที่ไหน", "“Back colour” picks which side colour sits at the back of every case. Blue is the standard: the solved bar on Ua perm is blue. Choose green, red or orange and that bar, and every other case, is redrawn with the new colour at the back. “Random colours” gives each case its own random colouring instead. The arrows, tips, Setup moves and step-through all follow the colours you pick.": "“สีด้านหลัง” เลือกว่าสีด้านข้างสีใดอยู่ด้านหลังของทุกเคส สีน้ำเงินคือมาตรฐาน: แถบที่เสร็จแล้วของ Ua perm เป็นสีน้ำเงิน เลือกเขียว แดง หรือส้ม แล้วแถบนั้นและทุกเคสจะถูกวาดใหม่โดยมีสีใหม่อยู่ด้านหลัง “สุ่มสี” ให้แต่ละเคสมีสีสุ่มของตัวเอง ลูกศร คำแนะนำ ท่า Setup และการดูทีละจังหวะจะตามสีที่เลือก", "“Front colour” picks which pair you practise. Green in front is the green and orange pair; orange, blue or red in front gives the other three pairs, so you learn to spot every pair and not just one. “Random colours” gives each card a random pair. The Setup moves then start with a whole-cube turn so your cube matches.": "“สีด้านหน้า” เลือกคู่ที่จะฝึก สีเขียวอยู่หน้าคือคู่เขียว-ส้ม ส่วนส้ม น้ำเงิน หรือแดงอยู่หน้าคืออีกสามคู่ เพื่อให้จำได้ทุกคู่ “สุ่มสี” ให้แต่ละการ์ดเป็นคู่สุ่ม ท่า Setup จะเริ่มด้วยการหมุนทั้งลูกเพื่อให้รูบิคตรงกัน", "Sign in": "เข้าสู่ระบบ", "Next case": "เคสถัดไป", "Not that one.": "ไม่ใช่อันนี้", "Time is up.": "หมดเวลา", "This is your case.": "นี่คือเคสของคุณ", "Colour more stickers to narrow it down.": "ระบายสติกเกอร์เพิ่มเพื่อให้รายการแคบลง", "Open": "เปิด", "Delete": "ลบ", "Pause": "หยุดชั่วคราว", "Solved": "แก้แล้ว", "Your cube already sits like the picture.": "รูบิคของคุณวางตรงกับภาพอยู่แล้ว", "Release to start.": "ปล่อยเพื่อเริ่ม", "Press after each algorithm.": "กดหลังแต่ละสูตร", "Do each algorithm before the bar runs out.": "ทำแต่ละสูตรให้เสร็จก่อนแถบหมด", "Which algorithm solves this case?": "สูตรไหนแก้เคสนี้?", "Which case is this?": "นี่คือเคสอะไร?", "Last one": "สูตรสุดท้าย", "Change my algorithm or note": "แก้ไขสูตรหรือโน้ตของฉัน", "Checked: it solves this case.": "ตรวจแล้ว: สูตรนี้แก้เคสนี้ได้", "Progress is saved to your Claude account": "ความก้าวหน้าถูกบันทึกในบัญชี Claude ของคุณ", "Inspection. Hold and release to start the solve.": "ช่วงตรวจดู กดค้างแล้วปล่อยเพื่อเริ่มแก้", "Corner on top, white facing sideways": "มุมอยู่บน สีขาวหันด้านข้าง", "Corner on top, white facing up": "มุมอยู่บน สีขาวหันขึ้น", "Corner already in the slot": "มุมอยู่ในช่องแล้ว", "Edges only": "เฉพาะขอบ", "Corners only": "เฉพาะมุม", "Adjacent corner swap": "สลับมุมที่ติดกัน", "Diagonal corner swap": "สลับมุมแนวทแยง", "G perms": "G perms", "Press “Solve this cube” when the picture matches your cube.": "กด “แก้รูบิคนี้” เมื่อภาพตรงกับรูบิคของคุณ", "The cross is already solved.": "cross เสร็จอยู่แล้ว", "Open the app": "เปิดแอป", "Plan the cross, then press “Show the shortest cross”.": "วางแผน cross แล้วกด “แสดง cross ที่สั้นที่สุด”", "Nothing to do": "ไม่ต้องทำอะไร", "English": "English", "Language": "ภาษา", "15-second inspection": "ช่วงตรวจดู 15 วินาที", "2-look only": "เฉพาะ 2-look", "2-look OLL.": "OLL แบบ 2-look", "2-look PLL.": "PLL แบบ 2-look", "Yellow on top, green in front (the left visible face), orange on the right. Drag the cube to look at it from any side, then press “Reset view” to go back.": "สีเหลืองอยู่บน สีเขียวอยู่หน้า (หน้าซ้ายที่มองเห็น) สีส้มอยู่ขวา ลากรูบิคเพื่อดูจากด้านใดก็ได้ แล้วกด “รีเซ็ตมุมมอง” เพื่อกลับ", "All stickers are blank except the centres. Paint each face, then press “Solve this cube”.": "สติกเกอร์ทั้งหมดว่างยกเว้นตรงกลาง ระบายแต่ละหน้า แล้วกด “แก้รูบิคนี้”", "Hold the empty slot at the front-right and pick the colour of the front face. Then paint the corner and edge of that pair. Drag to turn the cube.": "ถือให้ช่องว่างอยู่หน้า-ขวา แล้วเลือกสีของหน้าด้านหน้า จากนั้นระบายมุมและขอบของคู่นั้น ลากเพื่อหมุนรูบิค", "Pick a colour and tap the side stickers. Front of the cube is at the bottom of the picture.": "เลือกสีแล้วแตะสติกเกอร์ด้านข้าง ด้านหน้าของรูบิคอยู่ล่างของภาพ", "Showing the first 8. Colour more stickers to narrow it down.": "แสดง 8 เคสแรก ระบายสติกเกอร์เพิ่มเพื่อให้รายการแคบลง", "This cube is already solved. Paint your cube or apply a scramble first.": "รูบิคนี้แก้เสร็จแล้ว ระบายรูบิคของคุณหรือใส่สแครมเบิลก่อน", "This does not solve the pictured case here. Check for a typo; cube rotations such as y are not followed.": "สูตรนี้แก้เคสในภาพไม่ได้ ตรวจดูว่าพิมพ์ผิดหรือไม่ การหมุนทั้งลูกอย่าง y ไม่ถูกนำมาคิด", "Now: Cross. Press when it is done.": "ตอนนี้: Cross กดเมื่อทำเสร็จ", "Checked: it solves this case": "ตรวจแล้ว: สูตรนี้แก้เคสนี้ได้", "Tap to reveal": "แตะเพื่อดู", "front": "หน้า", "back": "หลัง", "left": "ซ้าย", "right": "ขวา"};
const TH_PAT=[["^(\\d+) / (\\d+) learned$", "เรียนแล้ว $1 / $2"], ["^(\\d+) seconds$", "$1 วินาที"], ["^2-look (\\d+) / (\\d+) · full (\\d+) / (\\d+)$", "2-look $1 / $2 · เต็ม $3 / $4"], ["^(\\d+) algorithms in this run, a new one every (\\d+) seconds\\.$", "รอบนี้มี $1 สูตร เปลี่ยนสูตรใหม่ทุก $2 วินาที"], ["^(\\d+) algorithms in this run, starting with (.+)\\. Press after each one\\.$", "รอบนี้มี $1 สูตร เริ่มด้วย $2 กดหลังแต่ละสูตร"], ["^(\\d+) moves\\. Hold yellow on top and green in front for the whole solution\\.$", "$1 จังหวะ ถือให้สีเหลืองอยู่บนและสีเขียวอยู่หน้าตลอดการแก้"], ["^Due now: (\\d+) · new cases left today: (\\d+) · seen: (\\d+) of (\\d+) · well known: (\\d+)$", "ถึงกำหนดตอนนี้: $1 · เคสใหม่ที่เหลือวันนี้: $2 · เคยเจอ: $3 จาก $4 · จำได้ดี: $5"], ["^F2L pair (\\d) · (front|back)-(left|right) slot$", "F2L คู่ที่ $1 · ช่อง $2-$3"], ["^Shortest cross, (\\d+) moves?:$", "cross ที่สั้นที่สุด $1 จังหวะ:"], ["^Nothing coloured yet, so all (\\d+) cases are possible\\. Start with the stickers that stand out\\.$", "ยังไม่ได้ระบายสี จึงเป็นไปได้ทั้ง $1 เคส เริ่มจากสติกเกอร์ที่เด่นที่สุด"], ["^Session “(.+)”(, last 100 solves)?\\. DNF solves are left out of the line\\. The full list is on the Timer tab\\.$", "เซสชัน “$1” ไม่รวมการแก้ที่เป็น DNF ในเส้นกราฟ รายการทั้งหมดอยู่ที่แท็บจับเวลา"], ["^in (\\d+) algorithms? on this site$", "อยู่ใน $1 สูตรในเว็บนี้"], ["^Next: (.+)$", "ถัดไป: $1"], ["^(OLL|PLL) · case (\\d+)$", "$1 · เคส $2"], ["^Solved in (.+)$", "แก้เสร็จใน $1"], ["^Slowest this run: (.+)$", "ช้าที่สุดในรอบนี้: $1"], ["^(\\d+) stickers are still blank\\. Paint every sticker before solving\\.$", "ยังมีสติกเกอร์ว่าง $1 ชิ้น ระบายให้ครบทุกชิ้นก่อนแก้"]].map(function(p){ return [new RegExp(p[0]),p[1]]; });
let LANG=load('cfop-lang','en');
const TR_SRC=new WeakMap(), TR_ATTR=['placeholder','aria-label','title'];
function trText(t){
  const k=t.replace(/\s+/g,' ').trim(); if(!k) return null;
  if(TH[k]) return TH[k];
  for(let i=0;i<TH_PAT.length;i++){ const m=k.match(TH_PAT[i][0]); if(m) return TH_PAT[i][1].replace(/\$(\d)/g,function(_,d){ const g=m[+d]||''; return TH[g]||g; }); }
  return null;
}
function trSkip(n){
  for(let e=n.nodeType===1?n:n.parentElement;e;e=e.parentElement){
    const tg=e.tagName; if(tg==='SCRIPT'||tg==='STYLE'||tg==='CODE'||tg==='TEXTAREA'||tg==='svg'||tg==='SVG') return true;
    if(e.hasAttribute('data-notr')||e.id==='scramble'||e.id==='cScr'||(e.classList&&e.classList.contains('alg'))) return true;
  }
  return false;
}
function trNode(n){
  if(trSkip(n)) return;
  let rec=TR_SRC.get(n);
  if(rec&&n.nodeValue!==rec.out) rec=null;           // the app wrote new English text into this node
  if(!rec){ rec={src:n.nodeValue,out:n.nodeValue}; TR_SRC.set(n,rec); }
  let want=rec.src;
  if(LANG==='th'){ const t=trText(rec.src); if(t!=null){ const lead=rec.src.match(/^\s*/)[0], tail=rec.src.match(/\s*$/)[0]; want=(lead?' ':'')+t+(tail?' ':''); } }
  if(want!==n.nodeValue) n.nodeValue=want;
  rec.out=want;
}
const TR_ASRC=new WeakMap();
function trAttrs(e){
  if(trSkip(e)) return;
  let m=TR_ASRC.get(e); if(!m){ m={}; TR_ASRC.set(e,m); }
  TR_ATTR.forEach(function(a){
    if(!e.hasAttribute(a)) return;
    const cur=e.getAttribute(a); let r=m[a];
    if(!r||cur!==r.out) r=m[a]={src:cur,out:cur};
    let want=r.src; if(LANG==='th'){ const t=trText(r.src); if(t!=null) want=t; }
    if(want!==cur) e.setAttribute(a,want);
    r.out=want;
  });
}
function trTree(root){
  if(root.nodeType===3){ trNode(root); return; }
  if(root.nodeType!==1) return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT); let n; const list=[]; while((n=w.nextNode())) list.push(n);
  list.forEach(trNode);
  if(root.matches&&root.matches('[placeholder],[aria-label],[title]')) trAttrs(root);
  root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(trAttrs);
}
function setLang(l){
  LANG=(l==='th')?'th':'en'; document.documentElement.lang=LANG; trTree(document.body);
}
(function(){
  const sel=$('lang'); sel.value=LANG==='th'?'th':'en';
  sel.addEventListener('change',function(){ save('cfop-lang',sel.value); setLang(sel.value); });
  new MutationObserver(function(ms){
    if(LANG!=='th') return;
    ms.forEach(function(m){
      if(m.type==='characterData') trNode(m.target);
      else m.addedNodes.forEach(trTree);
    });
  }).observe(document.body,{childList:true,subtree:true,characterData:true});
  if(LANG==='th') setTimeout(function(){ setLang('th'); },0);
})();

['f2l','oll','pll'].forEach(function(kind){
  const lab=document.createElement('label'); lab.className='rchk favonly'; lab.innerHTML='<input type="checkbox" data-favonly="'+kind+'"> Starred only';
  $('view-'+kind).querySelector('.tools').appendChild(lab);
  lab.querySelector('input').addEventListener('change',function(e){ FAV_ONLY[kind]=e.target.checked; favApply(kind); });
});

// ---- Search: jump to any case
(function(){
  const box=$('q'), out=$('qOut'); let hits=[], sel=0;
  const norm=function(t){ return t.toLowerCase().replace(/[^a-z0-9]+/g,''); };
  const index=function(){
    const l=[]; const add=function(it,kind,title,extra){ l.push({it:it,kind:kind,title:title,key:norm(title+' '+(extra||'')),sub:kind==='f2l'?'F2L':kind.toUpperCase()}); };
    F2L.forEach(function(it){ add(it,'f2l',(it.label||'')+' · '+it.name,'f2l'); });
    OLL_2LOOK.filter(function(it){ return /^o\d/.test(it.id); }).forEach(function(it){ add(it,'oll',it.name,'oll 2-look cross'); });
    OLL_FULL.forEach(function(it){ add(it,'oll',it.name,it.group); });
    PLL_FULL.forEach(function(it){ add(it,'pll',it.name,'pll '+it.group); });
    return l;
  };
  const draw=function(){
    out.innerHTML=''; out.hidden=!box.value.trim();
    if(out.hidden) return;
    if(!hits.length){ const p=document.createElement('p'); p.textContent='No case with that name.'; out.appendChild(p); return; }
    hits.forEach(function(h,i){
      const b=document.createElement('button'); b.type='button'; b.className='qhit'+(i===sel?' on':'');
      const t=document.createElement('span'); t.textContent=h.title; const k=document.createElement('small'); k.textContent=h.sub+(fav[h.it.id]?' ★':'');
      b.appendChild(t); b.appendChild(k); b.addEventListener('click',function(){ go(h); }); out.appendChild(b);
    });
  };
  const go=function(h){ box.value=''; hits=[]; draw(); goCase(h.it,h.kind); };
  box.addEventListener('input',function(){
    const words=box.value.toLowerCase().split(/\s+/).map(norm).filter(Boolean), all=index(), whole=norm(box.value);
    hits=words.length?all.filter(function(h){ const t=h.title.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); return words.every(function(w){ return t.some(function(x){ return x.indexOf(w)===0; }); }); }):[];
    if(words.length&&!hits.length) hits=all.filter(function(h){ return words.every(function(w){ return h.key.indexOf(w)>=0; }); });
    hits.sort(function(a,b){ return (norm(a.title).indexOf(whole)===0?0:1)-(norm(b.title).indexOf(whole)===0?0:1)||a.title.length-b.title.length; });
    hits=hits.slice(0,8); sel=0; draw();
  });
  box.addEventListener('keydown',function(e){
    if(e.key==='ArrowDown'){ e.preventDefault(); sel=Math.min(sel+1,hits.length-1); draw(); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); sel=Math.max(sel-1,0); draw(); }
    else if(e.key==='Enter'&&hits[sel]){ e.preventDefault(); go(hits[sel]); }
    else if(e.key==='Escape'){ box.value=''; hits=[]; draw(); }
    e.stopPropagation();
  });
})();

// ---- F2L pair trainer
const FP={st:null,scr:'',play:0};
const fpTurner=new Turner($('fpCube'),220,colorer('full'));
function fpNew(){
  FP.play++; const level=$('fpLevel').value; let sc,st,n=0;
  do { sc=SOLVER.pairScramble(level); st=applyAlg(solvedCube(),parseAlg(sc.join(' '))); n=SOLVER.pairs(st).length; } while(level==='last'?n!==1:n<3);
  FP.st=st; FP.scr=sc.join(' '); $('fpScr').textContent=FP.scr; fpTurner.set(st); $('fpSol').innerHTML=''; $('fpMsg').textContent='Find a pair, plan how to insert it, then check.';
}
$('fpNew').addEventListener('click',fpNew);
$('fpLevel').addEventListener('change',fpNew);
$('fpShow').addEventListener('click',function(){
  const list=SOLVER.pairs(FP.st), host=$('fpSol'); host.innerHTML=''; FP.play++; fpTurner.set(FP.st);
  $('fpMsg').textContent=list.length>1?'Shortest first. Any of these pairs is a fine choice.':'One pair is left.';
  list.forEach(function(p,i){
    const row=document.createElement('div'); row.className='fprow';
    row.innerHTML='<span class="fpname"></span><span class="alg"></span><button type="button">Play it</button>';
    row.querySelector('.fpname').textContent=({'front-right':'Front-right slot','front-left':'Front-left slot','back-right':'Back-right slot','back-left':'Back-left slot'})[p.name];
    row.querySelector('.alg').textContent=p.moves.join(' ')+'  ('+p.moves.length+')';
    row.querySelector('button').addEventListener('click',function(){
      const id=++FP.play, toks=parseAlg(p.moves.join(' ')); fpTurner.set(FP.st);
      const step=function(k){ if(id!==FP.play||k>=toks.length) return; fpTurner.turn(toks[k],function(){ setTimeout(function(){ step(k+1); },160/SPEED); }); };
      setTimeout(function(){ step(0); },300);
    });
    host.appendChild(row);
  });
});

// ---- Theme picker
(function(){
  const sel=$('skin'), cur=load('cfop-skin','auto'); sel.value=cur; if(!sel.value) sel.value='auto';
  if(sel.value!=='auto') document.documentElement.setAttribute('data-skin',sel.value);
  sel.addEventListener('change',function(){
    const k=sel.value; save('cfop-skin',k);
    if(k==='auto') document.documentElement.removeAttribute('data-skin'); else document.documentElement.setAttribute('data-skin',k);
  });
})();

// ---- Views
const VIEWS=['start','cross','f2l','oll','pll','recall','attack','timer','progress','finder','solver','guide'];
function route(){
  let v=location.hash.replace('#',''); if(VIEWS.indexOf(v)<0) v='start';
  VIEWS.forEach(function(n){ $('view-'+n).classList.toggle('on',n===v); });
  if(v!=='recall' && RQ.state==='ask') rIdle();
  if(v!=='attack' && (AT.mode==='run'||AT.mode==='armed')) aIdle();
  if(v==='attack' && AT.mode==='idle') aIdle();
  if(v==='progress') drawProgress();
  document.querySelectorAll('#nav a').forEach(function(a){ a.classList.toggle('on',a.getAttribute('href')==='#'+v); });
  const d=$('player'); if(d.open){ stopPlay(); pTurner.finish(); try{ d.close(); }catch(e){ d.removeAttribute('open'); } }
  $('here').textContent={cross:'Cross',f2l:'First two layers',oll:'OLL',pll:'PLL',recall:'Recall drill',attack:'Attack',timer:'Timer',progress:'Progress',finder:'Case finder',solver:'Solver',guide:'Guide'}[v]||''; $('menuBtn').hidden=(v==='start');
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);

renderSet('f2l'); renderSet('oll'); renderSet('pll'); meters(); playTurner.draw(); newScramble(); drawTimes(); cNew(); fpNew(); rReadCfg(); rIdle(); aIdle(); fnSetKind(FN.kind); heroT.draw(); if(REDUCED) heroStage(4,''); else setTimeout(heroLoop,600); $('sScr').value=$('scramble').textContent; setSolverState(scrambledState($('sScr').value)); runSolver(); route();

// ---- Desktop app: an install button where the Claude desktop app offers one, and the app's own icon
(async function(){
  if(!window.claude||typeof window.claude.use!=='function') return;
  let desktop=null; try{ desktop=await window.claude.use('desktop'); }catch(e){}
  if(!desktop) return;
  try{
    if(desktop.app&&desktop.app.dock){
      const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d');
      g.fillStyle='#10131a'; g.beginPath(); if(g.roundRect) g.roundRect(8,8,240,240,48); else g.rect(8,8,240,240); g.fill();
      const cols=['#f6f6f2','#17a05a','#f5d312','#2b6fd6','#f5d312','#ef8a1d','#d6333b','#f5d312','#17a05a'];
      cols.forEach(function(col,i){ g.fillStyle=col; g.beginPath(); const x=36+(i%3)*64, y=36+Math.floor(i/3)*64; if(g.roundRect) g.roundRect(x,y,56,56,10); else g.rect(x,y,56,56); g.fill(); });
      desktop.app.dock.setIcon(c.toDataURL('image/png')).catch(function(){});
    }
  }catch(e){}
  if(!desktop.install) return;
  const offer=function(state){
    if(state==='opened'||state==='cancelled') return;
    const open=state==='installed'&&desktop.install.open;
    if(open||state==='available'){ $('appRow').hidden=false; $('appBtn').textContent=open?'Open the app':'Install as app'; $('appBtn').onclick=function(){ desktop.install[open?'open':'request']().then(offer,function(){}); }; }
    else $('appRow').hidden=true;
  };
  try{ offer(await desktop.install.state()); }catch(e){}
})();

SYNC.late=function(){ // account data arrived after the page had already started: bring the main progress in
  learned=load('cfop-learned',{}); algTimes=load('cfop-algtimes',{}); custom=load('cfop-custom',{}); srs=load('cfop-srs',{}); mainSel=load('cfop-main',{}); fav=load('cfop-fav',{}); applyMain(); { const sl=load('cfop-f2lslot','fr'); if(F2L_SLOTS[sl]&&sl!==f2lSlot){ f2lSlot=sl; F2L.forEach(function(it){ f2lSetPre(it,it.pre0); }); f2lSlotUI(); } }
  { const l2=load('cfop-lang','en'); if(l2!==LANG){ $('lang').value=l2==='th'?'th':'en'; setTimeout(function(){ setLang(l2); },0); } }
  const s2=load('cfop-sessions',null); if(s2&&s2.list&&s2.list[s2.cur]){ sess=s2; times=sess.list[sess.cur]; }
  renderSet('f2l'); renderSet('oll'); renderSet('pll'); meters(); drawTimes();
};
window.__cfop=function(code){ return eval(code); };
}
(function(){
  let started=false; const start=function(){ if(started) return; started=true; APP(); syncShow(); };
  if(!window.claude||typeof window.claude.use!=='function'){ start(); return; }
  const cloud=syncConnect();
  Promise.race([cloud,new Promise(function(r){ setTimeout(function(){ r('slow'); },3500); })]).then(function(res){
    if(res&&res!=='slow') syncMerge(res);
    start();
    if(res==='slow') cloud.then(function(d){ if(d){ syncMerge(d); if(SYNC.late) SYNC.late(); syncSoon(); } });
    else if(res) syncSoon();
  });
})();
