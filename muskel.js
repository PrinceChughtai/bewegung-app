/* Muskelfigur: Quaternius "Superhero Male" (CC0) in model/. CPU-Skinning, ein gemeinsamer WebGL2-Kontext.
   Ohne WebGL2 oder ohne Modell bleibt figur.js bei der Strichfigur. */
(function(){
'use strict';
var base=(document.currentScript&&document.currentScript.src||'').replace(/[^\/]*$/,'')+'model/';
var D=Math.PI/180,M=null,gl=null,cv=null,prog=null,flat=null,state='loading';

function mx(a,b){var r=new Array(9);for(var i=0;i<3;i++)for(var j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r}
function mv(m,v){return[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]]}
function add(a,b){return[a[0]+b[0],a[1]+b[1],a[2]+b[2]]}
function sub(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
function norm(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]}
function qm(q){var x=q[0],y=q[1],z=q[2],w=q[3];return[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]}
/* kürzeste Drehung von Richtung a nach b */
function between(a,b){a=norm(a);b=norm(b);var c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],w=1+a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  var q=[c[0],c[1],c[2],w],l=Math.hypot(q[0],q[1],q[2],q[3])||1;return qm([q[0]/l,q[1]/l,q[2]/l,q[3]/l])}
/* Mischung zweier Drehungen (orthonormalisiert) */
function blend(a,b,t){var m=a.map(function(v,i){return v+(b[i]-v)*t});
  var x=norm([m[0],m[3],m[6]]),y=[m[1],m[4],m[7]],d=x[0]*y[0]+x[1]*y[1]+x[2]*y[2];y=norm([y[0]-x[0]*d,y[1]-x[1]*d,y[2]-x[2]*d]);
  var z=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];return[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]]}

function img(n){return new Promise(function(ok,no){var i=new Image();i.onload=function(){ok(i)};i.onerror=no;i.src=base+n})}
function get(n,t){return fetch(base+n).then(function(r){if(!r.ok)throw new Error(n);return r[t]()})}

function build(g,bin,imgs){
  var CT={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
  function acc(i){var a=g.accessors[i],v=g.bufferViews[a.bufferView],T=CT[a.componentType],n=NC[a.type],sz=T.BYTES_PER_ELEMENT*n,st=v.byteStride||sz,off=(v.byteOffset||0)+(a.byteOffset||0);
    var out=new T(a.count*n),dv=new Uint8Array(out.buffer),src=new Uint8Array(bin);for(var k=0;k<a.count;k++)dv.set(src.subarray(off+k*st,off+k*st+sz),k*sz);return out}
  var nodes=g.nodes,parent=[],W=[],names={};
  nodes.forEach(function(n,i){(n.children||[]).forEach(function(c){parent[c]=i})});
  function world(i){if(W[i])return W[i];var n=nodes[i],R=qm(n.rotation||[0,0,0,1]),t=n.translation||[0,0,0];
    if(parent[i]===undefined)return W[i]={R:R,t:t};var p=world(parent[i]);return W[i]={R:mx(p.R,R),t:add(p.t,mv(p.R,t))}}
  nodes.forEach(function(n,i){world(i);names[n.name]=i});
  var joints=g.skins[0].joints,order=[];
  (function walk(i){order.push(i);(nodes[i].children||[]).forEach(walk)})(names.pelvis);
  var parts=[],minY=1e9,maxY=-1e9;
  nodes.forEach(function(n){if(n.mesh===undefined)return;g.meshes[n.mesh].primitives.forEach(function(p){var a=p.attributes;
    var P={pos:acc(a.POSITION),nor:acc(a.NORMAL),uv:acc(a.TEXCOORD_0),j:acc(a.JOINTS_0),w:acc(a.WEIGHTS_0),idx:acc(p.indices),mat:g.materials[p.material].name};
    P.n=P.pos.length/3;P.out=new Float32Array(P.n*3);P.on=new Float32Array(P.n*3);P.extra=new Float32Array(P.n*2);
    for(var k=0;k<P.n;k++){var y=P.pos[k*3+1];minY=Math.min(minY,y);maxY=Math.max(maxY,y)}parts.push(P)})});
  var scale=1/(maxY-minY);
  /* Hose (Bauchnabel bis Knie) und Muskelgruppen je Punkt */
  var pelY=world(names.pelvis).t[1],knY=world(names.calf_l).t[1];
  var group=joints.map(function(ni){var n=nodes[ni].name,s=/_l(_|$)/.test(n)?'L':'R';
    if(/^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/.test(n))return'arm'+s;
    if(/^(thigh|calf|foot|ball)/.test(n))return'leg'+s;
    if(/^(spine|pelvis)/.test(n))return'trunk';return''});
  var lower=joints.map(function(ni){return/^(pelvis|spine|thigh|calf)/.test(nodes[ni].name)?1:0});
  parts.forEach(function(P){P.grp=[];for(var k=0;k<P.n;k++){var g2={},low=0;for(var i=0;i<4;i++){var j=P.j[k*4+i],w=P.w[k*4+i];if(group[j])g2[group[j]]=(g2[group[j]]||0)+w;low+=lower[j]*w}
    P.grp.push(g2);var y=P.pos[k*3+1];P.extra[k*2+1]=P.mat==='MI_Superhero_Male'&&low>.5&&y<pelY+.17&&y>knY+.03?1:0}});
  M={parts:parts,joints:joints,order:order,parent:parent,world:W,names:names,nodes:nodes,scale:scale,imgs:imgs};
}

/* ---------- Hand-Zielpunkte (IK) für Griffe hinter dem Rücken ---------- */
/* Maße in Metern ab Halsansatz, Rumpf-Achsen. x nach außen, y hoch, z nach vorn. */
var GRIP={
  '1':{wrist:[.025,-.035,-.158],elbow:[.4,.9,.15],hand:[-.12,-1,.03],palm:[0,0,1]},     /* von oben: Handfläche am Rücken */
  '-1':{wrist:[.015,-.385,-.118],elbow:[.8,-.5,-.2],hand:[-.1,1,-.2],palm:[0,0,-1]}};   /* von unten: Handrücken am Rücken */
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function mul(a,k){return[a[0]*k,a[1]*k,a[2]*k]}
function perp(a,d){return norm(sub(a,mul(d,dot(a,d))))}
/* Drehung, die (Richtung a, Seite sa) auf (Richtung b, Seite sb) legt */
function align(a,sa,b,sb){function fr(d,s){d=norm(d);s=perp(s,d);var t=[d[1]*s[2]-d[2]*s[1],d[2]*s[0]-d[0]*s[2],d[0]*s[1]-d[1]*s[0]];return[d[0],s[0],t[0],d[1],s[1],t[1],d[2],s[2],t[2]]}
  var A=fr(a,sa),B=fr(b,sb);return mx(B,[A[0],A[3],A[6],A[1],A[4],A[7],A[2],A[5],A[8]])}
function quat(m){var t=m[0]+m[4]+m[8],s,q;
  if(t>0){s=Math.sqrt(t+1)*2;q=[(m[7]-m[5])/s,(m[2]-m[6])/s,(m[3]-m[1])/s,s/4]}
  else if(m[0]>m[4]&&m[0]>m[8]){s=Math.sqrt(1+m[0]-m[4]-m[8])*2;q=[s/4,(m[1]+m[3])/s,(m[2]+m[6])/s,(m[7]-m[5])/s]}
  else if(m[4]>m[8]){s=Math.sqrt(1+m[4]-m[0]-m[8])*2;q=[(m[1]+m[3])/s,s/4,(m[5]+m[7])/s,(m[2]-m[6])/s]}
  else{s=Math.sqrt(1+m[8]-m[0]-m[4])*2;q=[(m[2]+m[6])/s,(m[5]+m[7])/s,s/4,(m[3]-m[1])/s]}
  return q}
function slerp(a,b,t){var p=quat(a),q=quat(b),c=p[0]*q[0]+p[1]*q[1]+p[2]*q[2]+p[3]*q[3];if(c<0){q=q.map(function(v){return-v})}
  var r=p.map(function(v,i){return v+(q[i]-v)*t}),l=Math.hypot(r[0],r[1],r[2],r[3]);return qm(r.map(function(v){return v/l}))}
function reach(Dm,pos,F,S,bp){
  var v=F[S].ik,w=Math.min(1,Math.abs(v));if(w<.001)return;
  var G=GRIP[v>0?'1':'-1'],l='_'+S.toLowerCase(),s=S==='L'?1:-1;
  function loc(a){return mv(F.Tr,[a[0]*s,a[1],a[2]])}
  var sh=pos['upperarm'+l],tg=add(pos.neck_01,loc(G.wrist)),a=bp('upperarm'+l),b=bp('lowerarm'+l),c=bp('hand'+l),
      L1=Math.hypot.apply(null,sub(b,a)),L2=Math.hypot.apply(null,sub(c,b));
  var to=sub(tg,sh),len=Math.min(Math.hypot.apply(null,to),(L1+L2)*.999),n=norm(to),x=(L1*L1-L2*L2+len*len)/(2*len),h=Math.sqrt(Math.max(0,L1*L1-x*x));
  var el=add(sh,add(mul(n,x),mul(perp(loc(G.elbow),n),h))),u=norm(sub(el,sh)),f=norm(sub(add(sh,mul(n,len)),el));
  var front=[0,0,1],inner=perp(mul(u,-1),f),hd=norm(loc(G.hand)),palm=perp(loc(G.palm),hd);
  var Du=align(sub(b,a),front,u,perp(f,u));
  /* Unterarm: Drehung zur Handfläche je zur Hälfte, damit das Handgelenk nicht verdreht */
  var Dfa=align(sub(c,b),front,f,inner),Dh=align(sub(c,b),[0,-1,0],hd,palm),Dfh=align(sub(c,b),[0,-1,0],f,perp(palm,f));
  var tw=slerp(Dfa,Dfh,.55);
  [['upperarm',Du],['lowerarm',tw],['hand',Dh]].forEach(function(p){Dm[p[0]+l]=slerp(Dm[p[0]+l],p[1],w)})}

/* ---------- Faustgriff um einen Stab ----------
   Ruhepose: Arm entlang x, Handfläche nach unten (-y), Knöchellinie entlang z.
   Finger beugen = Drehung um z (links negativ, rechts positiv). Daumen schließt von der anderen Seite. */
var FING=/^(thumb|index|middle|ring|pinky)/;
var CURL={'01':55,'02':80,'03':55},TCURL={'01':[-35,10],'02':[0,50],'03':[0,55]};
function RZ(d){var c=Math.cos(d*D),s=Math.sin(d*D);return[c,-s,0,s,c,0,0,0,1]}
function RX(d){var c=Math.cos(d*D),s=Math.sin(d*D);return[1,0,0,0,c,-s,0,s,c]}
function curl(Dm,F){M.order.forEach(function(i){var n=M.nodes[i].name,m=/^(thumb|index|middle|ring|pinky)_(0\d)_(l|r)$/.exec(n);if(!m)return;
  var S=m[3].toUpperCase(),g=F[S].grip||0,s=S==='L'?1:-1,pn=M.nodes[M.parent[i]].name,R;
  if(!g||!Dm[pn])return;
  if(m[1]==='thumb'){var t=TCURL[m[2]]||[0,0];R=mx(RX(-s*t[0]*g),RZ(-s*t[1]*g))}else R=RZ(-s*(CURL[m[2]]||0)*g);
  Dm[n]=mx(Dm[pn],R)})}
/* Griffpunkt (Mitte der Faust) und Richtung der Knöchellinie, in Modell-Einheiten vor dem Skalieren */
function grip(Dm,pos,S){var l='_'+S.toLowerCase(),W=M.world,N=M.names,h=Dm['hand'+l],s=S==='L'?1:-1;
  var k=W[N['middle_01'+l]].t,ix=W[N['index_01'+l]].t,px=W[N['pinky_01'+l]].t,hd=W[N['hand'+l]].t;
  var c=add(pos['hand'+l],mv(h,sub(add(k,[-s*GOFF[0],-GOFF[1],0]),hd)));return{c:c,d:norm(mv(h,sub(ix,px)))}}
var GOFF=[.012,.024];

/* Pose aus den Gelenk-Winkel-Matrizen von figur.js (F) → Hautpunkte + Gelenkpunkte J */
function pose(F){
  var N=M.names,W=M.world,Dm={},pos={},down=[0,-1,0];
  function bp(n){return W[N[n]].t}
  Dm.pelvis=blend(F.R0,F.Tr,.35);Dm.spine_01=blend(F.R0,F.Tr,.75);Dm.spine_02=F.Tr;Dm.spine_03=F.Tr;
  Dm.neck_01=blend(F.Tr,F.He,.5);Dm.Head=F.He;
  ['L','R'].forEach(function(S){var l='_'+S.toLowerCase(),s=S==='L'?1:-1,a=F[S];
    var up=mv(a.A,down),tr=mv(F.Tr,down),el=Math.acos(Math.max(-1,Math.min(1,up[0]*tr[0]+up[1]*tr[1]+up[2]*tr[2])))/D;
    var lift=Math.max(0,el-50)/130*24*s*D,c=Math.cos(lift),sn=Math.sin(lift);
    Dm['clavicle'+l]=mx(F.Tr,[c,-sn,0,sn,c,0,0,0,1]);
    var au=between(sub(bp('lowerarm'+l),bp('upperarm'+l)),down),af=between(sub(bp('hand'+l),bp('lowerarm'+l)),down);
    Dm['upperarm'+l]=mx(a.A,au);Dm['lowerarm'+l]=mx(a.Af,af);Dm['hand'+l]=mx(a.Af,af);
    var lt=between(sub(bp('calf'+l),bp('thigh'+l)),down),lc=between(sub(bp('foot'+l),bp('calf'+l)),down);
    Dm['thigh'+l]=mx(a.H,lt);Dm['calf'+l]=mx(a.Hk,lc);Dm['foot'+l]=mx(a.Ft,lc)});
  function place(){M.order.forEach(function(i){var n=M.nodes[i].name,p=M.parent[i],pn=M.nodes[p].name;
    if(!Dm[n])Dm[n]=Dm[pn];
    pos[n]=n==='pelvis'?[0,0,0]:add(pos[pn],mv(Dm[pn],sub(W[i].t,W[p].t)))})}
  place();
  var gr=F.L.grip||F.R.grip;
  if(F.L.ik||F.R.ik){reach(Dm,pos,F,'L',bp);reach(Dm,pos,F,'R',bp)}
  if(F.L.ik||F.R.ik||gr){Object.keys(Dm).forEach(function(n){if(FING.test(n))delete Dm[n]});if(gr)curl(Dm,F);place()}
  var mats=M.joints.map(function(i){var n=M.nodes[i].name,R=Dm[n];if(!R||!pos[n])return null;return{R:R,t:sub(pos[n],mv(R,W[i].t))}});
  var s=M.scale,min=1e9,cot=F.cot; /* cot: Person liegt erhöht, Arme dürfen tiefer hängen, der Boden bleibt */
  M.parts.forEach(function(P){var p=P.pos,q=P.nor,o=P.out,on=P.on,J=P.j,w=P.w;
    for(var k=0;k<P.n;k++){var x=p[k*3],y=p[k*3+1],z=p[k*3+2],nx=q[k*3],ny=q[k*3+1],nz=q[k*3+2],X=0,Y=0,Z=0,A=0,B=0,C=0;
      for(var i=0;i<4;i++){var wt=w[k*4+i];if(!wt)continue;var m=mats[J[k*4+i]];if(!m)continue;var R=m.R,t=m.t;
        X+=wt*(R[0]*x+R[1]*y+R[2]*z+t[0]);Y+=wt*(R[3]*x+R[4]*y+R[5]*z+t[1]);Z+=wt*(R[6]*x+R[7]*y+R[8]*z+t[2]);
        A+=wt*(R[0]*nx+R[1]*ny+R[2]*nz);B+=wt*(R[3]*nx+R[4]*ny+R[5]*nz);C+=wt*(R[6]*nx+R[7]*ny+R[8]*nz)}
      o[k*3]=X*s;o[k*3+1]=Y*s;o[k*3+2]=Z*s;on[k*3]=A;on[k*3+1]=B;on[k*3+2]=C;if(Y*s<min&&!(cot&&((P.grp[k].armL||0)+(P.grp[k].armR||0))>.3))min=Y*s}});
  if(cot)min-=.4;
  function at(n){var v=pos[n];return[v[0]*s,v[1]*s-min,v[2]*s]}
  var J={pel:at('pelvis'),neck:at('neck_01')},h=add(pos.Head,mv(Dm.Head,[0,.1,.02]));J.head=[h[0]*s,h[1]*s-min,h[2]*s];
  ['L','R'].forEach(function(S){var l='_'+S.toLowerCase();J['sh'+S]=at('upperarm'+l);J['el'+S]=at('lowerarm'+l);J['wr'+S]=at('hand'+l);J['ha'+S]=at('middle_02'+l);
    var gp=grip(Dm,pos,S);J['gp'+S]=[gp.c[0]*s,gp.c[1]*s-min,gp.c[2]*s];Object.defineProperty(J,'gd'+S,{value:gp.d});
    J['hp'+S]=at('thigh'+l);J['kn'+S]=at('calf'+l);J['an'+S]=at('foot'+l);J['to'+S]=at('ball_leaf'+l)});
  M.parts.forEach(function(P){for(var k=1;k<P.n*3;k+=3)P.out[k]-=min});
  if(musOn&&MU)skinMus(mats,s,min);
  return J}

/* ---------- Muskeln (BodyParts3D, CC BY 4.0): 4 Gelenke je Punkt, Gewichte von der Haut übernommen, gleiche Matrizen wie die Haut ---------- */
var MU=null,musOn=false,musState='idle';
function buildMus(meta,bin){
  var sz=meta.sizes,o1=sz[0],o2=o1+sz[1],o3=o2+sz[2],pos=new Int16Array(bin.slice(0,o1)),nor=new Int8Array(bin.slice(o1,o2)),jw=new Uint8Array(bin.slice(o2,o3)),idx=new Uint16Array(bin.slice(o3,o3+sz[3])),sc=1/meta.scale;
  
  var parts=meta.parts.map(function(p){var n=p.nv,v0=p.vo,P={name:p.name,grp:p.group,side:p.side,n:n,nt:p.nt,pos:new Float32Array(n*3),nor:new Float32Array(n*3),j:new Uint8Array(n*4),w:new Float32Array(n*4),
      out:new Float32Array(n*3),on:new Float32Array(n*3),idx:idx.subarray(p.io,p.io+p.nt*3)};
    for(var k=0;k<n;k++){var q=v0+k;for(var c=0;c<3;c++){P.pos[k*3+c]=pos[q*3+c]*sc;P.nor[k*3+c]=nor[q*3+c]/127}
      for(c=0;c<4;c++){P.j[k*4+c]=jw[q*8+c];P.w[k*4+c]=jw[q*8+4+c]/255}}
    return P});
  MU={parts:parts,meta:meta};
  parts.forEach(function(P){P.vao=gl.createVertexArray();gl.bindVertexArray(P.vao);
    function at(i,b){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0)}
    P.bp=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,P.bp);gl.bufferData(gl.ARRAY_BUFFER,P.out,gl.DYNAMIC_DRAW);at(0,P.bp);
    P.bn=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,P.bn);gl.bufferData(gl.ARRAY_BUFFER,P.on,gl.DYNAMIC_DRAW);at(1,P.bn);
    var ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,P.idx,gl.STATIC_DRAW)});
  gl.bindVertexArray(null)}
function skinMus(mats,s,min){
  MU.parts.forEach(function(P){var p=P.pos,q=P.nor,o=P.out,on=P.on;
    for(var k=0;k<P.n;k++){var x=p[k*3],y=p[k*3+1],z=p[k*3+2],nx=q[k*3],ny=q[k*3+1],nz=q[k*3+2],X=0,Y=0,Z=0,A=0,B=0,C=0;
      for(var i=0;i<4;i++){var wt=P.w[k*4+i];if(!wt)continue;var m=mats[P.j[k*4+i]];if(!m)continue;var R=m.R,t=m.t;
        X+=wt*(R[0]*x+R[1]*y+R[2]*z+t[0]);Y+=wt*(R[3]*x+R[4]*y+R[5]*z+t[1]);Z+=wt*(R[6]*x+R[7]*y+R[8]*z+t[2]);
        A+=wt*(R[0]*nx+R[1]*ny+R[2]*nz);B+=wt*(R[3]*nx+R[4]*ny+R[5]*nz);C+=wt*(R[6]*nx+R[7]*ny+R[8]*nz)}
      o[k*3]=X*s;o[k*3+1]=Y*s-min;o[k*3+2]=Z*s;on[k*3]=A;on[k*3+1]=B;on[k*3+2]=C}})}
var mainP;
function loadMus(){if(musState!=='idle')return mainP;musState='loading';var b2=base.replace(/model\/$/,'muskeln/');
  return mainP.then(function(){if(state!=='ready')throw new Error('Figur fehlt');return Promise.all([fetch(b2+'muskeln.json').then(function(r){if(!r.ok)throw new Error('muskeln.json');return r.json()}),fetch(b2+'muskeln.bin').then(function(r){if(!r.ok)throw new Error('muskeln.bin');return r.arrayBuffer()})])})
   .then(function(r){buildMus(r[0],r[1]);musState='ready';musOn=true}).catch(function(e){musState='failed';console.warn('Muskeln nicht geladen:',e.message||e)})}

/* ---------- WebGL ---------- */
var CAM='uniform vec3 uT;uniform vec2 uYaw,uPit,uSize;uniform float uDist,uFoc,uBias;'+
 'vec4 proj(vec3 v){vec3 a=v-uT;float x=uYaw.x*a.x+uYaw.y*a.z,z=-uYaw.y*a.x+uYaw.x*a.z;float y=uPit.x*a.y-uPit.y*z,z2=uPit.y*a.y+uPit.x*z;'+
 'float d=uDist-z2;return vec4(x*uFoc*2./uSize.x,y*uFoc*2./uSize.y,((d-uDist-uBias)/3.)*d,d);}';
var VS='#version 300 es\nin vec3 p,n;in vec2 uv,ex;out vec3 vP,vN;out vec2 vU,vE;'+CAM+
 'vec3 rot(vec3 a){float x=uYaw.x*a.x+uYaw.y*a.z,z=-uYaw.y*a.x+uYaw.x*a.z;return vec3(x,uPit.x*a.y-uPit.y*z,uPit.y*a.y+uPit.x*z);}'+
 'void main(){gl_Position=proj(p);vP=rot(p);vN=rot(n);vU=uv;vE=ex;}';
var FS='#version 300 es\nprecision highp float;in vec3 vP,vN;in vec2 vU,vE;out vec4 o;uniform sampler2D uTex,uNor;uniform vec3 uAcc,uMC;uniform float uAl,uHi;uniform int uKind;'+
 'void main(){vec3 N=normalize(vN);vec3 base;'+
 'if(uKind==0){base=texture(uTex,vU).rgb;vec3 m=texture(uNor,vU).xyz*2.-1.;vec3 q1=dFdx(vP),q2=dFdy(vP);vec2 s1=dFdx(vU),s2=dFdy(vU);'+
 'vec3 a=cross(q2,N),b=cross(N,q1);vec3 T=a*s1.x+b*s2.x,B=a*s1.y+b*s2.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));'+
 'N=normalize(mat3(T*k,-B*k,N)*vec3(m.xy*1.3,m.z));if(vE.y>.5)base=vec3(.13,.14,.16);base=mix(base,uAcc*(.55+.7*dot(base,vec3(.33))),vE.x*.62);}'+
 'else if(uKind==1){base=texture(uTex,vU).rgb;}else if(uKind==3){base=mix(uMC,uAcc,uHi);N=normalize(N)*(gl_FrontFacing?1.:-1.);}else{base=vec3(.12,.08,.06);}'+
 'float key=max(dot(N,normalize(vec3(-.45,.55,.7))),0.),fill=max(dot(N,normalize(vec3(.8,.1,.35))),0.),rim=pow(1.-abs(N.z),3.);'+
 'vec3 c=base*(.38+.72*key+.22*fill)+rim*.12;if(uKind==3)c+=uHi*.12*base;float al=uAl;if(uAl<.99&&uKind==0){float r2=pow(1.-abs(N.z),2.);c+=r2*vec3(.55,.62,.55);al=min(1.,uAl+r2*.5);}o=vec4(c*al,al);}';
var VS2='#version 300 es\nin vec3 p;'+CAM+'void main(){gl_Position=proj(p);}';
var FS2='#version 300 es\nprecision mediump float;uniform vec4 uC;out vec4 o;void main(){o=uC;}';

function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function link(v,f,attr){var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));attr.forEach(function(a,i){gl.bindAttribLocation(p,i,a)});gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p}
function tex(i){var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t}
var dyn,T={};
function init(){
  cv=document.createElement('canvas');gl=cv.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});if(!gl)throw new Error('kein WebGL2');
  cv.addEventListener('webglcontextlost',function(){state='failed'});
  prog=link(VS,FS,['p','n','uv','ex']);flat=link(VS2,FS2,['p']);dyn=gl.createBuffer();
  T.skin=tex(M.imgs[0]);T.nor=tex(M.imgs[1]);T.eye=tex(M.imgs[2]);
  function buf(data,usage,target){var b=gl.createBuffer();target=target||gl.ARRAY_BUFFER;gl.bindBuffer(target,b);gl.bufferData(target,data,usage||gl.STATIC_DRAW);return b}
  M.parts.forEach(function(P){P.vao=gl.createVertexArray();gl.bindVertexArray(P.vao);
    function at(i,b,n){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,0,0)}
    P.bp=buf(P.out,gl.DYNAMIC_DRAW);at(0,P.bp,3);P.bn=buf(P.on,gl.DYNAMIC_DRAW);at(1,P.bn,3);at(2,buf(P.uv),2);P.be=buf(P.extra,gl.DYNAMIC_DRAW);at(3,P.be,2);
    buf(P.idx,gl.STATIC_DRAW,gl.ELEMENT_ARRAY_BUFFER);P.type=P.idx instanceof Uint16Array?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT});
  gl.bindVertexArray(null)}

/* o: {w,h,F,hl,acc,cam:{yaw,pitch,tgt,dist,foc},shapes:[{tri|line,color}]} → fertiges Canvas */
function render(o){
  var dpr=o.dpr,W=Math.round(o.w*dpr),H=Math.round(o.h*dpr);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  var c=o.cam;
  function cam(p){gl.useProgram(p);function u(n){return gl.getUniformLocation(p,n)}
    gl.uniform3fv(u('uT'),c.tgt);gl.uniform2f(u('uYaw'),Math.cos(c.yaw),Math.sin(c.yaw));gl.uniform2f(u('uPit'),Math.cos(c.pitch),Math.sin(c.pitch));
    gl.uniform2f(u('uSize'),o.w,o.h);gl.uniform1f(u('uDist'),c.dist);gl.uniform1f(u('uFoc'),c.foc);return u}
  /* Boden und Requisiten */
  var u2=cam(flat);gl.bindVertexArray(null);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);gl.bindBuffer(gl.ARRAY_BUFFER,dyn);gl.enableVertexAttribArray(0);
  o.shapes.forEach(function(s){gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(s.v),gl.DYNAMIC_DRAW);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    var a=s.color[3];gl.uniform4f(u2('uC'),s.color[0]/255*a,s.color[1]/255*a,s.color[2]/255*a,a);gl.depthMask(!s.soft);
    gl.drawArrays(s.line?gl.LINES:gl.TRIANGLES,0,s.v.length/3)});
  gl.depthMask(true);gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.BLEND);
  /* Figur */
  var u=cam(prog);gl.uniform1i(u('uTex'),0);gl.uniform1i(u('uNor'),1);gl.uniform3f(u('uAcc'),o.acc[0]/255,o.acc[1]/255,o.acc[2]/255);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T.nor);gl.activeTexture(gl.TEXTURE0);
  var key=o.hl.join(),mus=o.muscle&&MU&&musOn;
  gl.uniform1f(u('uAl'),1);gl.uniform1f(u('uHi'),0);
  if(mus){var wk=o.muscle.work||{},base0=o.muscle.base||[.5,.15,.13];gl.uniform1i(u('uKind'),3);
    MU.parts.forEach(function(P){gl.bindVertexArray(P.vao);gl.bindBuffer(gl.ARRAY_BUFFER,P.bp);gl.bufferSubData(gl.ARRAY_BUFFER,0,P.out);gl.bindBuffer(gl.ARRAY_BUFFER,P.bn);gl.bufferSubData(gl.ARRAY_BUFFER,0,P.on);
      gl.uniform3f(u('uMC'),base0[0],base0[1],base0[2]);gl.uniform1f(u('uHi'),wk[P.grp+P.side]||wk[P.grp]||0);/* Gesäß liegt außen: Tiefen-Vorrang, sonst zackige Schnittkante mit Beinbeuger/Adduktoren */gl.uniform1f(u('uBias'),P.name==='gluteus maximus'?.035:P.name==='gluteus medius'?.012:0);gl.drawElements(gl.TRIANGLES,P.idx.length,gl.UNSIGNED_SHORT,0)});
    gl.uniform1f(u('uBias'),0);gl.uniform1f(u('uHi'),0);gl.uniform1f(u('uAl'),o.muscle.ghost===undefined?.28:o.muscle.ghost);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK)}
  M.parts.forEach(function(P){var body=P.mat==='MI_Superhero_Male',eye=P.mat==='MI_Eyes';
    gl.bindVertexArray(P.vao);
    if(P.key!==key){P.key=key;for(var k=0;k<P.n;k++){var s=0;o.hl.forEach(function(h){s+=P.grp[k][h]||0});P.extra[k*2]=body?Math.min(1,s):0}gl.bindBuffer(gl.ARRAY_BUFFER,P.be);gl.bufferSubData(gl.ARRAY_BUFFER,0,P.extra)}
    gl.bindBuffer(gl.ARRAY_BUFFER,P.bp);gl.bufferSubData(gl.ARRAY_BUFFER,0,P.out);gl.bindBuffer(gl.ARRAY_BUFFER,P.bn);gl.bufferSubData(gl.ARRAY_BUFFER,0,P.on);
    gl.uniform1i(u('uKind'),body?0:eye?1:2);gl.bindTexture(gl.TEXTURE_2D,eye?T.eye:T.skin);
    gl.drawElements(gl.TRIANGLES,P.idx.length,P.type,0)});
  gl.bindVertexArray(null);if(mus){gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE)}
  return cv}

mainP=Promise.all([get('man.gltf','json'),get('man.bin','arrayBuffer'),Promise.all(['skin.jpg','normal.jpg','eye.jpg'].map(img))])
 .then(function(r){build(r[0],r[1],r[2]);init();state='ready'})
 .catch(function(e){state='failed';console.warn('Muskelfigur nicht geladen:',e.message||e)});
window.Muskel={state:function(){return state},pose:pose,render:render,loadMuscles:loadMus,musState:function(){return musState},muscles:function(on){musOn=!!on&&musState==='ready'}};
})();
