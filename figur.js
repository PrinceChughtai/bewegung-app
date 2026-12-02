/* 3D-Vorführ-Figur: zeigt pro Test die Bewegung. Eigene Mini-Engine (Canvas 2D), kein Download, offline.
   Gelenk-Kinematik: Winkel pro Gelenk → 3D-Punkte → Perspektive. Drehen per Finger. */
(function(){
'use strict';
var SEG={trunk:.30,sh:.105,hip:.06,ua:.186,fa:.15,hand:.07,th:.245,sk:.246,ft:.12,neck:.045,head:.068};
var D=Math.PI/180;
function mx(a,b){var r=new Array(9);for(var i=0;i<3;i++)for(var j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r}
function mv(m,v){return[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]]}
function RX(d){var c=Math.cos(d*D),s=Math.sin(d*D);return[1,0,0,0,c,-s,0,s,c]}
function RY(d){var c=Math.cos(d*D),s=Math.sin(d*D);return[c,0,s,0,1,0,-s,0,c]}
function RZ(d){var c=Math.cos(d*D),s=Math.sin(d*D);return[c,-s,0,s,c,0,0,0,1]}
function add(a,b){return[a[0]+b[0],a[1]+b[1],a[2]+b[2]]}
function M(){var r=arguments[0];for(var i=1;i<arguments.length;i++)r=mx(r,arguments[i]);return r}

/* Pose-Parameter (Grad). Seiten-Suffix L/R.
   Rumpf: tf vorbeugen, ts seitlich, nf Kopf nicken. Wurzel: pitch (z. B. -90 = Rückenlage), yaw, roll.
   Schulter: sf heben nach vorn (180 = über Kopf), sa seitlich, sh waagerecht nach hinten, sr Innenrotation. ef Ellbogen.
   Hüfte: hf Bein nach vorn, ha seitlich, hy Bein waagerecht nach außen (Sitzen), hr Innenrotation. kf Knie. af Fuß strecken. */
function fk(p){
  function g(k){return p[k]||0}
  var R0=M(RY(g('yaw')),RX(g('pitch')),RZ(g('roll')));
  var pel=[0,0,0],Tr=M(R0,RX(g('tf')),RZ(g('ts')));
  var neck=add(pel,mv(Tr,[0,SEG.trunk,0]));
  var J={pel:pel,neck:neck},F={R0:R0,Tr:Tr,He:M(Tr,RX(g('nf')))};
  J.head=add(neck,mv(M(Tr,RX(g('nf'))),[0,SEG.neck+SEG.head,SEG.head*.2]));
  ['L','R'].forEach(function(S){var s=S==='L'?1:-1;
    var sh=add(neck,mv(Tr,[s*SEG.sh,-.035,0]));
    var A=M(Tr,RY(s*g('sh'+S)),RZ(s*g('sa'+S)),RX(-g('sf'+S)),RY(-s*g('sr'+S)));
    var el=add(sh,mv(A,[0,-SEG.ua,0])),Af=M(A,RX(-g('ef'+S)));
    var wr=add(el,mv(Af,[0,-SEG.fa,0])),hd=add(wr,mv(Af,[0,-SEG.hand,0]));
    var hp=add(pel,mv(R0,[s*SEG.hip,-.02,0]));
    var H=M(R0,RY(s*g('hy'+S)),RZ(s*g('ha'+S)),RX(-g('hf'+S)),RY(-s*g('hr'+S)));
    var kn=add(hp,mv(H,[0,-SEG.th,0])),Hk=M(H,RX(g('kf'+S)));
    var an=add(kn,mv(Hk,[0,-SEG.sk,0]));
    var to=add(an,mv(M(Hk,RX(-90+g('af'+S))),[0,-SEG.ft,0]));
    J['sh'+S]=sh;J['el'+S]=el;J['wr'+S]=wr;J['ha'+S]=hd;J['hp'+S]=hp;J['kn'+S]=kn;J['an'+S]=an;J['to'+S]=to;F[S]={A:A,Af:Af,H:H,Hk:Hk,Ft:M(Hk,RX(g('af'+S))),ik:g('ik'+S)}});
  Object.defineProperty(J,'F',{value:F});return J}
/* Gelenkpunkte: Muskelmodell, wenn geladen, sonst Strichfigur */
function joints(p){var J=fk(p);return window.Muskel&&Muskel.state()==='ready'?Muskel.pose(J.F):ground(J)}
function ground(J){var m=1e9;for(var k in J){var y=J[k][1]-(k==='head'?SEG.head:.025);if(y<m)m=y}
  var o={};for(k in J)o[k]=[J[k][0],J[k][1]-m,J[k][2]];return o}
function lerpP(a,b,t){var o={},k;for(k in a)o[k]=a[k];for(k in b)o[k]=b[k];for(k in o)o[k]=(a[k]||0)+((b[k]||0)-(a[k]||0))*t;return o}
function ease(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2}
function ext(a,b){var o={},k;for(k in a)o[k]=a[k];for(k in b)o[k]=b[k];return o}

/* ---------- Grundhaltungen ---------- */
var STAND={saL:7,saR:7,efL:10,efR:10};
var BANK={hfL:90,hfR:90,kfL:90,kfR:90,haL:9,haR:9,saL:7,saR:7,efL:12,efR:12};
var LANGSITZ={hfL:90,hfR:90,haL:6,haR:6,saL:12,saR:12,sfL:20,sfR:20,efL:15,efR:15,afL:-10,afR:-10};
var LIEGEN={pitch:-90,saL:8,saR:8,afL:-25,afR:-25};

/* ---------- Vorführungen pro Test ---------- */
var DEMO={
 rueckenkratz:{view:200,hl:['armL','armR'],keys:[
  {p:STAND,c:'Aufrecht stehen.'},
  {p:ext(STAND,{ikR:1,ikL:-1,sfR:175,saR:12,efR:150,sfL:-55,saL:15,srL:90,efL:120}),c:'Rechte Hand oben, linke Hand unten. Finger zueinander schieben.'},
  {p:STAND,c:'Seiten tauschen.'},
  {p:ext(STAND,{ikL:1,ikR:-1,sfL:175,saL:12,efL:150,sfR:-55,saR:15,srR:90,efR:120}),c:'Linke Hand oben. Abstand messen.'}]},
 leahy:{view:90,hl:['armL'],stick:'hand',bench:1,keys:[
  {p:ext(BANK,{efL:0,srL:-30}),c:'Aufrecht sitzen. Stab waagerecht, Handfläche oben.'},
  {p:ext(BANK,{sfL:175,efL:0,srL:-30}),c:'Arm gestreckt langsam nach oben. Stab bleibt waagerecht.'}]},
 lat:{view:90,hl:['armL','armR'],stick:'both',wall:1,keys:[
  {p:ext(STAND,{sfL:20,sfR:20,saL:0,saR:0,efL:0,efR:0}),c:'A: Rücken an der Wand. Stab schulterbreit.'},
  {p:ext(STAND,{sfL:170,sfR:170,saL:0,saR:0,efL:0,efR:0}),c:'Arme hoch, bis der untere Rücken die Wand verlässt.'},
  {p:{tf:48,nf:38,hfL:118,hfR:118,kfL:84,kfR:84,haL:6,haR:6,sfL:55,sfR:55,saL:0,saR:0,efL:0,efR:0},c:'B: Auf den Boden setzen. Knie anziehen, Rücken rund, Stirn auf die Knie.',nowall:1},
  {p:{tf:48,nf:38,hfL:118,hfR:118,kfL:84,kfR:84,haL:6,haR:6,sfL:155,sfR:155,saL:0,saR:0,efL:0,efR:0},c:'Stab nach vorn oben heben. Grenze: Stirn löst sich von den Knien.',nowall:1}]},
 brust:{view:180,vp:55,hl:['armL','armR'],bench:1,keys:[
  {p:ext(BANK,{saL:90,saR:90,efL:0,efR:0,srL:-90,srR:-90}),c:'Sitzen. Arme seitlich auf Kopfhöhe, Daumen nach hinten.'},
  {p:ext(BANK,{saL:90,saR:90,shL:45,shR:45,efL:0,efR:0,srL:-90,srR:-90}),c:'Helfer führt die Arme nach hinten. Ziel: 45° hinter der Körperlinie.'}]},
 aussenrot:{view:20,hl:['armR'],bench:1,keys:[
  {p:ext(BANK,{tf:25,sfR:55,saR:20,efR:120,srR:0}),c:'Ellbogen aufs Knie. Unterarm senkrecht nach oben.'},
  {p:ext(BANK,{tf:25,sfR:55,saR:20,efR:120,srR:-45}),c:'Unterarm nach hinten drehen. Ellbogen bleibt liegen.'}]},
 zehen:{view:90,hl:['armL','armR','trunk'],keys:[
  {p:ext(STAND,{saL:0,saR:0}),c:'Füße zusammen, Knie gestreckt.'},
  {p:ext(STAND,{tf:115,nf:20,sfL:105,sfR:105,saL:0,saR:0,efL:0,efR:0}),c:'Hände an den Beinen nach unten. Tiefsten Punkt merken.'}]},
 bein:{view:90,hl:['legR'],keys:[
  {p:LIEGEN,c:'Rückenlage, beide Beine gestreckt.'},
  {p:ext(LIEGEN,{hfR:70}),c:'Aktiv: Bein gestreckt so hoch wie möglich.'},
  {p:ext(LIEGEN,{hfR:95}),c:'Passiv: Helfer hebt weiter. Knie bleibt gestreckt.'}]},
 schneider:{view:0,vp:25,hl:['legL','legR'],wall:1,keys:[
  {p:{hfL:115,hfR:115,hyL:30,hyR:30,kfL:145,kfR:145,hrL:-50,hrR:-50,saL:12,saR:12,sfL:35,sfR:35,efL:30,efR:30},c:'Rücken an die Wand. Fußsohlen zusammen.'},
  {p:{hfL:95,hfR:95,hyL:50,hyR:50,kfL:140,kfR:140,hrL:-82,hrR:-82,saL:12,saR:12,sfL:35,sfR:35,efL:30,efR:30},c:'Knie ohne Hände nach außen sinken lassen. Abstand zum Boden messen.'}]},
 graetsche:{view:150,vp:40,hl:['trunk'],keys:[
  {p:ext(LANGSITZ,{hyL:42,hyR:42,haL:0,haR:0}),c:'Beine weit grätschen, dann ein Stück zurück.'},
  {p:ext(LANGSITZ,{hyL:42,hyR:42,haL:0,haR:0,tf:65,nf:25,sfL:80,sfR:80}),c:'Nach vorn beugen. Rücken darf rund werden.'}]},
 hocke:{view:90,hl:['legL','legR'],keys:[
  {p:ext(STAND,{haL:8,haR:8,hrL:-15,hrR:-15}),c:'Füße schulterbreit, Spitzen leicht nach außen.'},
  {p:ext(STAND,{tf:35,hfL:115,hfR:115,kfL:140,kfR:140,afL:-25,afR:-25,haL:14,haR:14,hrL:-15,hrR:-15,sfL:60,sfR:60,efL:30,efR:30}),c:'Tief in die Hocke. Fersen bleiben unten. Halten.'}]},
 laengs:{view:90,hl:['legL','legR'],blocks:1,keys:[
  {p:ext(STAND,{hfL:35,hfR:-25,saL:25,saR:25}),c:'Ein Bein vorn, ein Bein hinten. Hüfte gerade.'},
  {p:ext(STAND,{hfL:80,hfR:-75,afL:-10,afR:50,saL:28,saR:28,efL:5,efR:5}),c:'Langsam nach unten. Hände stützen. Nicht erzwingen.'}]},
 nerv:{view:90,hl:['legL'],box:1,keys:[
  {p:ext(STAND,{hfL:60,kfL:30}),c:'Ferse auf die Kiste.'},
  {p:ext(STAND,{hfL:60,afL:-20}),c:'Knie strecken. Fuß zu dir ziehen.'},
  {p:ext(STAND,{hfL:60,afL:-20,tf:35,nf:35,sfL:45,sfR:45}),c:'Stufe für Stufe weiter. Beim ersten Kribbeln stoppen.'}]}
};

/* ---------- Zeichnen ---------- */
var BODY=[['pel','neck','trunk',.115],['shL','shR','trunk',.075],['hpL','hpR','trunk',.09],
 ['shL','elL','armL',.05],['elL','wrL','armL',.042],['wrL','haL','armL',.03],
 ['shR','elR','armR',.05],['elR','wrR','armR',.042],['wrR','haR','armR',.03],
 ['hpL','knL','legL',.075],['knL','anL','legL',.058],['anL','toL','legL',.04],
 ['hpR','knR','legR',.075],['knR','anR','legR',.058],['anR','toR','legR',.04],['neck','head','trunk',.05]];
function css(n,fb){try{var v=getComputedStyle(document.documentElement).getPropertyValue(n).trim();return v||fb}catch(e){return fb}}
function hexRgb(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(function(c){return c+c}).join('');var n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]}
function mix(a,b,t){return'rgb('+Math.round(a[0]+(b[0]-a[0])*t)+','+Math.round(a[1]+(b[1]-a[1])*t)+','+Math.round(a[2]+(b[2]-a[2])*t)+')'}

function mount(host,k,opt){
  var d=DEMO[k];if(!d||!host)return null;opt=opt||{};
  var cv=document.createElement('canvas');cv.style.cssText='width:100%;height:100%;display:block;touch-action:none;cursor:grab';
  host.appendChild(cv);
  var dark=matchMedia&&matchMedia('(prefers-color-scheme:dark)').matches;
  var ink=hexRgb(css('--ink',dark?'#EDEAE2':'#1B1B19')),bgc=hexRgb(css('--card',dark?'#201F1C':'#FFFFFF')),acc=hexRgb(css('--accent','#B5471B'));
  var body0=dark?[150,145,135]:[120,114,104],body1=dark?[225,220,210]:[200,194,184];
  var acc0=[acc[0]*.7,acc[1]*.7,acc[2]*.7],acc1=[Math.min(255,acc[0]*1.25),Math.min(255,acc[1]*1.25),Math.min(255,acc[2]*1.25)];
  /* Kamera-Ziel aus allen Schlüssel-Posen */
  var tgt,rad,fitted=null;
  function fit(mode){fitted=mode;var bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9];
    d.keys.forEach(function(x){var J=joints(x.p);for(var j in J)for(var i=0;i<3;i++){bb[i]=Math.min(bb[i],J[j][i]);bb[i+3]=Math.max(bb[i+3],J[j][i])}});
    tgt=[(bb[0]+bb[3])/2,(bb[1]+bb[4])/2,(bb[2]+bb[5])/2];rad=Math.max(.55,Math.hypot(bb[3]-bb[0],bb[4]-bb[1],bb[5]-bb[2])/2+.08)}
  var cam={yaw:(d.view||0)*D,pitch:(d.vp||12)*D},drag=null,paused=false,t0=performance.now(),raf=0,alive=true,lastCap=-1,capEl=opt.caption||null;
  var MOVE=1.3,HOLD=1.4,per=MOVE+HOLD,total=d.keys.length*per;
  cv.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY,yaw:cam.yaw,pitch:cam.pitch};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'});
  cv.addEventListener('pointermove',function(e){if(!drag)return;cam.yaw=drag.yaw+(e.clientX-drag.x)*.012;cam.pitch=Math.max(-.2,Math.min(1.3,drag.pitch+(e.clientY-drag.y)*.008))});
  function up(){drag=null;cv.style.cursor='grab'}
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  function poseAt(time){var tt=time%total,i=Math.floor(tt/per),f=tt-i*per,a=d.keys[i],b=d.keys[(i+1)%d.keys.length];
    var u=f<HOLD?0:ease((f-HOLD)/MOVE);return{p:lerpP(a.p,b.p,u),i:i,nowall:u<.5?a.nowall:b.nowall}}
  function frame(now){
    if(!alive)return;
    if(!cv.isConnected){alive=false;return}
    var w=cv.clientWidth,h=cv.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
    if(!w||!h){raf=requestAnimationFrame(frame);return}
    if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
    var c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    if(paused)t0=now-(paused);
    var mode=window.Muskel?Muskel.state():'failed';
    if(mode==='loading'){t0=now;raf=requestAnimationFrame(frame);return}
    if(fitted!==mode)fit(mode);
    var time=Math.max(0,(now-t0)/1000),st=poseAt(time),J=joints(st.p),solid=mode==='ready';
    if(capEl&&st.i!==lastCap){lastCap=st.i;capEl.textContent=(st.i+1)+'/'+d.keys.length+'  '+d.keys[st.i].c}
    var cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),dist=rad*3.2,foc=Math.min(w,h)*.56/rad*dist;
    function P(v){var x=v[0]-tgt[0],y=v[1]-tgt[1],z=v[2]-tgt[2];var x1=cy*x+sy*z,z1=-sy*x+cy*z;var y1=cp*y-sp*z1,z2=sp*y+cp*z1;
      var dd=dist-z2,f=foc/dd;return[w/2+x1*f,h/2-y1*f,dd,f]}
    if(solid){drawSolid(c,w,h,dpr,J,st,dist,foc);raf=requestAnimationFrame(frame);return}
    /* Boden */
    c.lineWidth=1;c.strokeStyle=mix(bgc,ink,.12);
    for(var r=.25;r<=1.0;r+=.25){c.beginPath();for(var a=0;a<=48;a++){var an=a/48*Math.PI*2,q=P([tgt[0]+Math.cos(an)*r,0,tgt[2]+Math.sin(an)*r]);a?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.stroke()}
    /* Requisiten */
    var props=[];
    function box(x0,x1,y0,y1,z0,z1){var v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],F=[[0,1,2,3],[4,5,6,7],[0,1,5,4],[3,2,6,7],[0,3,7,4],[1,2,6,5]];
      F.forEach(function(fc){var pts=fc.map(function(i){return P(v[i])});props.push({d:pts.reduce(function(s,p){return s+p[2]},0)/4,poly:pts})})}
    if(d.bench){var by=J.pel[1]-.04;box(-.2,.2,0,by,-.2,.12)}
    if(d.box){var hy=Math.max(.05,J.anL[1]-.03);box(J.anL[0]-.15,J.anL[0]+.15,0,hy,J.anL[2]-.15,J.anL[2]+.12)}
    if(d.blocks){[J.haL,J.haR].forEach(function(hp){if(hp[1]>.06)box(hp[0]-.05,hp[0]+.05,0,hp[1]-.02,hp[2]-.08,hp[2]+.08)})}
    if(d.wall&&!st.nowall){var zw=Math.min(J.pel[2],J.neck[2],J.head[2])-.07;var n0=props.length;box(-.6,.6,0,1.9*SEG.trunk*3.1,zw-.03,zw);for(var wi=n0;wi<props.length;wi++)props[wi].d+=1e3}
    /* Schatten */
    c.lineCap='round';
    var sx=0,sz=0,sn=0,sr=.12;for(var jn in J){sx+=J[jn][0];sz+=J[jn][2];sn++}sx/=sn;sz/=sn;for(jn in J)sr=Math.max(sr,Math.hypot(J[jn][0]-sx,J[jn][2]-sz)*.8);
    c.fillStyle=dark?'rgba(0,0,0,.25)':'rgba(0,0,0,.06)';c.beginPath();
    for(var a2=0;a2<=32;a2++){var an2=a2/32*Math.PI*2,q2=P([sx+Math.cos(an2)*sr,0,sz+Math.sin(an2)*sr*.7]);a2?c.lineTo(q2[0],q2[1]):c.moveTo(q2[0],q2[1])}c.fill();
    /* Körper, Tiefe sortiert */
    var items=props.map(function(x){x.kind='poly';return x});
    BODY.forEach(function(b){var p=P(J[b[0]]),q=P(J[b[1]]);items.push({kind:'seg',d:(p[2]+q[2])/2,p:p,q:q,w:b[3],hl:d.hl.indexOf(b[2])>=0})});
    var hp=P(J.head);items.push({kind:'head',d:hp[2],p:hp});
    if(d.stick){var a1=d.stick==='both'?J.haL:J.haL,a2=d.stick==='both'?J.haR:null;
      var s1=a2?add(a1,[(a1[0]-a2[0])*.25,(a1[1]-a2[1])*.25,(a1[2]-a2[2])*.25]):add(a1,[.25,0,0]),s2=a2?add(a2,[(a2[0]-a1[0])*.25,(a2[1]-a1[1])*.25,(a2[2]-a1[2])*.25]):add(a1,[-.25,0,0]);
      var sp1=P(s1),sp2=P(s2);items.push({kind:'stick',d:(sp1[2]+sp2[2])/2-.01,p:sp1,q:sp2})}
    items.sort(function(A,B){return B.d-A.d});
    var dmin=dist-rad,dmax=dist+rad;
    items.forEach(function(it){var t=Math.max(0,Math.min(1,(dmax-it.d)/(dmax-dmin)));
      if(it.kind==='poly'){c.fillStyle=mix(bgc,ink,.07+.06*t);c.strokeStyle=mix(bgc,ink,.22);c.lineWidth=1;c.beginPath();it.poly.forEach(function(p,i){i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])});c.closePath();c.fill();c.stroke();return}
      if(it.kind==='stick'){c.strokeStyle=mix(bgc,ink,.75);c.lineWidth=Math.max(2,.018*it.p[3]);c.beginPath();c.moveTo(it.p[0],it.p[1]);c.lineTo(it.q[0],it.q[1]);c.stroke();return}
      if(it.kind==='head'){c.fillStyle=mix(body0,body1,t);c.beginPath();c.arc(it.p[0],it.p[1],SEG.head*it.p[3],0,7);c.fill();return}
      c.strokeStyle=it.hl?mix(acc0,acc1,t):mix(body0,body1,t);c.lineWidth=it.w*it.p[3];c.beginPath();c.moveTo(it.p[0],it.p[1]);c.lineTo(it.q[0],it.q[1]);c.stroke()});
    raf=requestAnimationFrame(frame)}
  /* Muskelfigur: Boden, Schatten, Requisiten als 3D-Flächen mit Tiefentest */
  function drawSolid(c,w,h,dpr,J,st,dist,foc){
    var shapes=[];function col(t,a){var m=[0,1,2].map(function(i){return bgc[i]+(ink[i]-bgc[i])*t});m.push(a===undefined?1:a);return m}
    var ring=[];for(var r=.25;r<=1;r+=.25)for(var a=0;a<48;a++)[a,a+1].forEach(function(k){var an=k/48*Math.PI*2;ring.push(tgt[0]+Math.cos(an)*r,0,tgt[2]+Math.sin(an)*r)});
    shapes.push({v:ring,line:1,color:col(.14),soft:1});
    var sx=0,sz=0,n=0,sr=.1,k;for(k in J){sx+=J[k][0];sz+=J[k][2];n++}sx/=n;sz/=n;for(k in J)sr=Math.max(sr,Math.hypot(J[k][0]-sx,J[k][2]-sz)*.8);
    var sh=[];for(var i=0;i<32;i++){var a1=i/32*Math.PI*2,a2=(i+1)/32*Math.PI*2;sh.push(sx,.001,sz,sx+Math.cos(a1)*sr,.001,sz+Math.sin(a1)*sr*.7,sx+Math.cos(a2)*sr,.001,sz+Math.sin(a2)*sr*.7)}
    shapes.push({v:sh,color:[0,0,0,dark?.25:.07],soft:1});
    function box(x0,x1,y0,y1,z0,z1,soft){var v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
      [[0,1,2,3,.15],[4,5,6,7,.15],[0,1,5,4,.2],[3,2,6,7,.09],[0,3,7,4,.19],[1,2,6,5,.19]].forEach(function(f){var t=[];[0,1,2,0,2,3].forEach(function(i){t.push.apply(t,v[f[i]])});
        shapes.push({v:t,color:col(f[4],soft?.35:1),soft:soft})})}
    if(d.box){var hy=Math.max(.05,J.anL[1]-.045);box(J.anL[0]-.13,J.anL[0]+.13,0,hy,J.anL[2]-.13,J.anL[2]+.1)}
    if(d.blocks)[J.haL,J.haR].forEach(function(p){if(p[1]>.06)box(p[0]-.05,p[0]+.05,0,p[1]-.02,p[2]-.08,p[2]+.08)});
    if(d.bench)box(-.2,.2,0,Math.max(.05,J.pel[1]-.085),-.2,.1);
    if(d.stick){var h1=J.haL,h2=d.stick==='both'?J.haR:null;
      var e1=h2?add(h1,[(h1[0]-h2[0])*.25,(h1[1]-h2[1])*.25,(h1[2]-h2[2])*.25]):add(h1,[.25,0,0]),e2=h2?add(h2,[(h2[0]-h1[0])*.25,(h2[1]-h1[1])*.25,(h2[2]-h1[2])*.25]):add(h1,[-.25,0,0]);
      var T=.008,dir=[e2[0]-e1[0],e2[1]-e1[1],e2[2]-e1[2]],tri=[];
      [[0,T,0],[0,0,T],[T,0,0]].forEach(function(o){[e1,e2,add(e2,o),e1,add(e2,o),add(e1,o)].forEach(function(p){tri.push(p[0]-o[0]/2,p[1]-o[1]/2,p[2]-o[2]/2)})});
      shapes.push({v:tri,color:col(.75)})}
    if(d.wall&&!st.nowall){var zw=Math.min(J.pel[2],J.neck[2],J.head[2])-.1;box(-.55,.55,0,1.1,zw-.03,zw,1)}
    var img=Muskel.render({w:w,h:h,dpr:dpr,hl:d.hl,acc:acc,shapes:shapes,cam:{yaw:cam.yaw,pitch:cam.pitch,tgt:tgt,dist:dist,foc:foc}});
    c.drawImage(img,0,0,w,h)}
  raf=requestAnimationFrame(frame);
  return{
    view:function(deg){cam.yaw=deg*D;cam.pitch=(d.vp||12)*D},
    toggle:function(){if(paused){t0=performance.now()-paused;paused=false}else{paused=performance.now()-t0}return!paused},
    hold:function(i){paused=Math.max(1,(i*per+.2)*1000)},
    stop:function(){alive=false;cancelAnimationFrame(raf)},
    defView:d.view||0}
}
window.Figur={has:function(k){return!!DEMO[k]},mount:mount,DEMO:DEMO,fk:fk};
})();
