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
    J['sh'+S]=sh;J['el'+S]=el;J['wr'+S]=wr;J['ha'+S]=hd;J['hp'+S]=hp;J['kn'+S]=kn;J['an'+S]=an;J['to'+S]=to;F[S]={A:A,Af:Af,H:H,Hk:Hk,Ft:M(Hk,RX(g('af'+S))),ik:g('ik'+S),grip:g('g'+S)}});
  F.cot=g('cot');Object.defineProperty(J,'F',{value:F});return J}
/* Gelenkpunkte: Muskelmodell, wenn geladen, sonst Strichfigur */
function joints(p){var J=fk(p);return window.Muskel&&Muskel.state()==='ready'?Muskel.pose(J.F):ground(J)}
function ground(J){var m=1e9,cot=J.F&&J.F.cot;for(var k in J){if(cot&&/^(el|wr|ha)/.test(k))continue;var y=J[k][1]-(k==='head'?SEG.head:.025);if(y<m)m=y}if(cot)m-=.4;
  var o={};for(k in J)o[k]=[J[k][0],J[k][1]-m,J[k][2]];return o}
function lerpP(a,b,t){var o={},k;for(k in a)o[k]=a[k];for(k in b)o[k]=b[k];for(k in o)o[k]=(a[k]||0)+((b[k]||0)-(a[k]||0))*t;return o}
function ease(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2}
function sm(a,b,x){var t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
function ext(a,b){var o={},k;for(k in a)o[k]=a[k];for(k in b)o[k]=b[k];return o}

/* ---------- Grundhaltungen ---------- */
var STAND={saL:7,saR:7,efL:10,efR:10};
var BANK={hfL:90,hfR:90,kfL:90,kfR:90,haL:9,haR:9,saL:7,saR:7,efL:12,efR:12};
var LANGSITZ={hfL:90,hfR:90,haL:6,haR:6,saL:12,saR:12,sfL:20,sfR:20,efL:15,efR:15,afL:-10,afR:-10};
var LIEGEN={pitch:-90,saL:8,saR:8,afL:-25,afR:-25};

/* ---------- Gelb je Muskelgruppe (gedehnt oder arbeitend), aus der aktuellen Pose ---------- */
function v(p,k){return p[k]||0}
function both(p,fn){var o={};['L','R'].forEach(function(S){var w=fn(function(k){return v(p,k+S)});for(var g in w)o[g+S]=w[g]});return o}

/* ---------- Vorführungen pro Test ---------- */
/* Felder: view Kamera-Winkel, hl Muskelgruppen, muscle = echte Muskeln (BodyParts3D) in durchsichtiger Haut: Funktion Pose → Gelb-Stärke 0–1 je Gruppe (glute, quad, add, ham, calf; mit L/R nur eine Seite), legend Text dazu, keys Stufen {p Pose, c Text, side L/R, hl, nowall}.
   sides:'L'|'R' = Stufen gelten für diese Seite. Die andere Seite entsteht gespiegelt (zuerst rechts, dann links).
   stick 'hand' = Stab in der Hand der aktiven Seite, 'both' = beide Hände. box {at:i} = Kiste unter der Ferse aus Stufe i. */
var DEMO={
 rueckenkratz:{view:200,hl:['armL','armR'],sides:'R',sideLab:{R:'Rechts oben',L:'Links oben'},keys:[
  {p:STAND,c:'Aufrecht stehen.'},
  {p:ext(STAND,{ikR:1,ikL:-1,sfR:175,saR:12,efR:150,sfL:-55,saL:15,srL:90,efL:120}),c:'Obere Hand über die Schulter nach unten, untere Hand den Rücken hoch. Finger zueinander schieben. Abstand messen.'}]},
 leahy:{view:90,hl:['armL'],stick:'hand',level:1,bench:1,sides:'L',keys:[
  {p:ext(BANK,{sfL:45,efL:0,srL:-90}),c:'Aufrecht sitzen. Stab in einer Hand, Handfläche oben. Stab waagerecht.'},
  {p:ext(BANK,{sfL:90,efL:0,srL:-90}),c:'Arm gestreckt nach vorn heben. Stab bleibt waagerecht.'},
  {p:ext(BANK,{sfL:175,efL:0,srL:-90}),c:'Weiter nach oben. Grenze: Stab dreht sich oder Ellbogen beugt. Winkel messen.'}]},
 lat:{view:90,hl:['armL','armR'],stick:'both',wall:1,keys:[
  {p:ext(STAND,{sfL:20,sfR:20,saL:0,saR:0,efL:0,efR:0,srL:-90,srR:-90}),c:'A: Rücken an der Wand. Stab schulterbreit, Handflächen oben.'},
  {p:ext(STAND,{sfL:170,sfR:170,saL:0,saR:0,efL:0,efR:0,srL:-90,srR:-90}),c:'Arme hoch, bis der untere Rücken die Wand verlässt.'},
  {p:{tf:22,nf:50,hfL:150,hfR:150,kfL:122,kfR:122,haL:8,haR:8,sfL:75,sfR:75,saL:0,saR:0,efL:0,efR:0,srL:-90,srR:-90},c:'B: Auf den Boden setzen, Gesäß am Boden. Knie hoch, Füße flach. Rücken rund, Stirn auf die Knie, Stab vor den Schienbeinen.',nowall:1},
  {p:{tf:22,nf:50,hfL:150,hfR:150,kfL:122,kfR:122,haL:6,haR:6,sfL:155,sfR:155,saL:0,saR:0,efL:0,efR:0,srL:-90,srR:-90},c:'Arme gestreckt nach vorn oben heben. Stirn bleibt auf den Knien. Löst sie sich: Grenze, dort stoppen.',nowall:1}]},
 brust:{view:20,vp:8,hl:['armL','armR'],cot:1,keys:[
  {p:{pitch:-90,cot:1,hfL:45,hfR:45,kfL:100,kfR:100,haL:8,haR:8,saL:90,saR:90,efL:0,efR:0,srL:-90,srR:-90},c:'Rücklings auf eine schmale Bank. Leichte Gewichte, Arme seitlich auf Schulterhöhe.'},
  {p:{pitch:-90,cot:1,hfL:45,hfR:45,kfL:100,kfR:100,haL:8,haR:8,saL:90,saR:90,shL:40,shR:40,efL:0,efR:0,srL:-90,srR:-90},c:'Arme sinken lassen: allein oder ein Partner führt sie sanft. Ziel: 45° unter der Körperlinie.'}]},
 aussenrot:{view:20,hl:['armR'],sides:'R',keys:[
  {p:{tf:3,hfR:135,kfR:110,hyR:10,hfL:80,hyL:50,kfL:130,hrL:-80,sfR:68,saR:-12,efR:110,srR:0,saL:15,sfL:25,efL:30},c:'Auf den Boden setzen. Ein Knie aufstellen, das andere Bein liegt. Ellbogen aufs Knie, Unterarm senkrecht.'},
  {p:{tf:3,hfR:135,kfR:110,hyR:10,hfL:80,hyL:50,kfL:130,hrL:-80,sfR:68,saR:-12,efR:110,srR:-45,saL:15,sfL:25,efL:30},c:'Unterarm nach hinten drehen. Ellbogen bleibt liegen. Von vorn messen.'}]},
 zehen:{muscle:function(p){var t=v(p,'tf');return{ham:sm(15,90,t),glute:.7*sm(55,115,t),calf:.7*sm(45,115,t)}},
  legend:'Gelb = wird gedehnt (Beinbeuger, Gesäß, Wade). Rot = übrige Muskeln.',
  view:90,hl:['armL','armR','trunk'],keys:[
  {p:ext(STAND,{saL:0,saR:0}),c:'Füße zusammen, Knie gestreckt.'},
  {p:ext(STAND,{tf:60,nf:10,sfL:22,sfR:22,saL:0,saR:0,efL:0,efR:0}),c:'Hände an den Beinen nach unten gleiten lassen.'},
  {p:ext(STAND,{tf:115,nf:20,sfL:105,sfR:105,saL:0,saR:0,efL:0,efR:0}),c:'Tiefsten Punkt merken: Knie, Schienbein, Fuß oder Boden.'}]},
 bein:{muscle:function(p){var t=v(p,'tf');return both(p,function(q){var h=q('hf');return{quad:sm(15,75,h),ham:sm(15,85,h+t),calf:.6*sm(60,115,t)}})},
  legend:'Gelb = arbeitet oder wird gedehnt: Quadrizeps hebt das Bein, Beinbeuger und Wade werden lang. Rot = übrige Muskeln.',
  view:90,hl:['legR'],wall:1,keys:[
  {p:STAND,c:'Aktiv: Rücken an die Wand. Aufrecht stehen.',side:'R'},
  {p:ext(STAND,{hfR:75,afR:-10}),c:'Bein gestreckt so hoch wie möglich heben. Winkel messen.',side:'R'},
  {p:STAND,c:'Aktiv: Rücken an die Wand. Aufrecht stehen.',side:'L',hl:['legL']},
  {p:ext(STAND,{hfL:75,afL:-10}),c:'Bein gestreckt so hoch wie möglich heben. Winkel messen.',side:'L',hl:['legL']},
  {p:ext(STAND,{saL:0,saR:0}),c:'Passiv: frei stehen, Füße zusammen.',hl:['legL','legR'],nowall:1},
  {p:ext(STAND,{tf:115,nf:20,sfL:105,sfR:105,saL:0,saR:0,efL:0,efR:0}),c:'Knie gestreckt nach vorn beugen. Winkel messen. Lücke = passiv minus aktiv.',hl:['legL','legR'],nowall:1}]},
 schneider:{muscle:function(p){return both(p,function(q){return{add:sm(20,50,q('hy'))}})},
  legend:'Gelb = wird gedehnt (Adduktoren, innen am Oberschenkel). Rot = übrige Muskeln.',
  view:0,vp:25,hl:['legL','legR'],wall:1,keys:[
  {p:{hfL:115,hfR:115,hyL:30,hyR:30,kfL:145,kfR:145,hrL:-50,hrR:-50,saL:22,saR:22,sfL:5,sfR:5,efL:10,efR:10},c:'Rücken an die Wand. Fußsohlen zusammen, Füße nah zum Körper.'},
  {p:{hfL:95,hfR:95,hyL:50,hyR:50,kfL:140,kfR:140,hrL:-82,hrR:-82,saL:22,saR:22,sfL:5,sfR:5,efL:10,efR:10},c:'Knie ohne Hände nach außen sinken lassen. Abstand Knie zum Boden messen.'}]},
 graetsche:{muscle:function(p){var t=sm(0,65,v(p,'tf'));return{add:.6+.4*t,ham:.9*t}},
  legend:'Gelb = wird gedehnt (Adduktoren, Beinbeuger). Rot = übrige Muskeln.',
  view:35,vp:30,hl:['trunk'],keys:[
  {p:ext(LANGSITZ,{hyL:42,hyR:42,haL:0,haR:0}),c:'Beine weit grätschen, dann ein Stück zurück.'},
  {p:ext(LANGSITZ,{hyL:42,hyR:42,haL:0,haR:0,tf:65,nf:25,sfL:80,sfR:80}),c:'Nach vorn beugen. Rücken darf rund werden. Abstand Stirn zum Boden messen.'}]},
 hocke:{muscle:function(p){var t=v(p,'kfL')/140;return{glute:sm(.35,1,t),quad:sm(.3,.95,t)}}, /* Tiefe aus dem Kniewinkel */
  legend:'Gelb = arbeitet (Gesäß, Quadrizeps). Rot = stützt.',
  view:90,hl:['legL','legR'],keys:[
  {p:ext(STAND,{haL:8,haR:8,hrL:-15,hrR:-15}),c:'Füße schulterbreit, Spitzen leicht nach außen.'},
  {p:ext(STAND,{tf:35,hfL:115,hfR:115,kfL:140,kfR:140,afL:-25,afR:-25,haL:14,haR:14,hrL:-15,hrR:-15,sfL:60,sfR:60,efL:30,efR:30}),c:'Tief in die Hocke. Fersen bleiben unten. Halten.'}]},
 laengs:{muscle:function(p){return both(p,function(q){var h=q('hf');return{ham:sm(15,80,h),glute:.5*sm(30,80,h),quad:sm(15,70,-h)}})},
  legend:'Gelb = wird gedehnt: vorn Beinbeuger und Gesäß, hinten die Vorderseite (Quadrizeps). Rot = übrige Muskeln.',
  view:90,hl:['legL','legR'],blocks:1,sides:'L',sideLab:{L:'Links vorn',R:'Rechts vorn'},keys:[
  {p:ext(STAND,{hfL:35,hfR:-25,saL:25,saR:25}),c:'Ein Bein vorn, ein Bein hinten. Hüfte gerade.'},
  {p:ext(STAND,{hfL:80,hfR:-75,afL:-10,afR:50,saL:28,saR:28,efL:5,efR:5}),c:'Langsam nach unten. Hände stützen. Abstand Becken zum Boden messen.'}]},
 nerv:{muscle:function(p){return both(p,function(q){var e=1-sm(5,60,q('kf'));return{ham:e*sm(30,95,q('hf')),calf:e*sm(0,35,-q('af'))}})},
  legend:'Gelb = unter Spannung (Beinbeuger, Wade). Den Nerv selbst zeigt die Figur nicht.',
  view:90,hl:['legL'],box:{at:1},sides:'L',keys:(function(){
  var b=ext(STAND,{hfL:80}),s=[];
  function k(p,c,v){b=ext(b,p);s.push({p:b,c:c,v:v})}
  k({hfL:112,kfL:62,afL:20},'Ferse auf eine Kiste zwischen Knie- und Hüfthöhe.');
  k({hfL:80,kfL:0},'Knie strecken.');
  k({afL:-35},'Fuß und Zehen zu dir ziehen.');
  k({haL:-14},'Bein leicht vor das Standbein führen.',40);
  k({hrL:35},'Bein nach innen drehen. Zehen kippen zur Mitte.',40);
  k({tf:25,sfL:20,sfR:20},'Hüfte nach vorn kippen.');
  k({tf:42,sfL:30,sfR:30},'Unteren Rücken rund machen.');
  k({tf:58,sfL:40,sfR:40},'Oberen Rücken rund machen.');
  k({nf:40},'Kinn zur Brust ziehen.');
  k({tf:85,sfL:138,sfR:130,efL:8,efR:12},'Fuß greifen und alles zusammenziehen.');
  return s})()}
};

/* ---------- Stufen aufbereiten: Seiten spiegeln, Griff setzen ---------- */
var SL={L:'Links',R:'Rechts'};
function swapLR(k){return k.replace(/(L|R)$/,function(c){return c==='L'?'R':'L'})}
function mirror(p){var o={};for(var k in p){var v=p[k];if(k==='yaw'||k==='roll'||k==='ts')v=-v;o[/[a-z][LR]$/.test(k)?swapLR(k):k]=v}return o}
function steps(d){
  var base=d.keys.map(function(x){var p=x.p;if(d.stick==='both')p=ext(p,{gL:1,gR:1});else if(d.stick==='hand')p=ext(p,(function(){var o={};o['g'+(d.sides||'L')]=1;return o})());
    return ext(x,{p:p,hl:x.hl||d.hl,n:0})});
  var out=[];
  if(d.sides){['R','L'].forEach(function(S){base.forEach(function(x,i){var m=S===d.sides?x:ext(x,{p:mirror(x.p),hl:x.hl.map(swapLR)});
    out.push(ext(m,{side:S,i:i,n:base.length}))})})}
  else out=base.slice();
  /* Nummer innerhalb der Seite */
  if(!d.sides){var by={};out.forEach(function(x){var s=x.side||'';by[s]=(by[s]||0)+1;x.i=by[s]-1});out.forEach(function(x){x.n=by[x.side||'']})}
  return out}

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
  var d=DEMO[k];if(!d||!host)return null;opt=opt||{};var K=steps(d);
  var cv=document.createElement('canvas');cv.style.cssText='width:100%;height:100%;display:block;touch-action:none;cursor:grab';
  host.appendChild(cv);
  var dark=matchMedia&&matchMedia('(prefers-color-scheme:dark)').matches;
  var ink=hexRgb(css('--ink',dark?'#EDEAE2':'#1B1B19')),bgc=hexRgb(css('--card',dark?'#201F1C':'#FFFFFF')),acc=hexRgb(css('--hi','#B5471B'));
  var body0=dark?[150,145,135]:[120,114,104],body1=dark?[225,220,210]:[200,194,184];
  var acc0=[acc[0]*.7,acc[1]*.7,acc[2]*.7],acc1=[Math.min(255,acc[0]*1.25),Math.min(255,acc[1]*1.25),Math.min(255,acc[2]*1.25)];
  /* Kamera-Ziel aus allen Schlüssel-Posen */
  var tgt,rad,fitted=null,boxes={};
  function fit(mode){fitted=mode;var bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9];
    boxes={};
    K.forEach(function(x){var J=joints(x.p);for(var j in J)for(var i=0;i<3;i++){bb[i]=Math.min(bb[i],J[j][i]);bb[i+3]=Math.max(bb[i+3],J[j][i])}
      if(d.box&&x.i===d.box.at&&!boxes[x.side||'L']){var a=J['an'+(x.side||'L')];boxes[x.side||'L']=[a[0],Math.max(.05,a[1]-.045),a[2]]}});
    tgt=[(bb[0]+bb[3])/2,(bb[1]+bb[4])/2,(bb[2]+bb[5])/2];rad=Math.max(.55,Math.hypot(bb[3]-bb[0],bb[4]-bb[1],bb[5]-bb[2])/2+.08)}
  var cam={yaw:(d.view||0)*D,pitch:(d.vp||12)*D},drag=null,moved=false,chosen=false,stopAt=null,cur=-1,lastSide=null,vbase=d.view||0,paused=false,t0=performance.now(),raf=0,alive=true,lastCap=-1,capEl=opt.caption||null;
  var MOVE=1.3,HOLD=1.6,per=MOVE+HOLD,total=K.length*per;
  cv.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY,yaw:cam.yaw,pitch:cam.pitch};moved=true;cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'});
  cv.addEventListener('pointermove',function(e){if(!drag)return;cam.yaw=drag.yaw+(e.clientX-drag.x)*.012;cam.pitch=Math.max(-.2,Math.min(1.3,drag.pitch+(e.clientY-drag.y)*.008))});
  function up(){drag=null;cv.style.cursor='grab'}
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  function poseAt(time){var tt=time%total,i=Math.floor(tt/per),f=tt-i*per,a=K[i],b=K[(i+1)%K.length];
    var u=f<HOLD?0:ease((f-HOLD)/MOVE),n=u<.5?a:b;return{p:lerpP(a.p,b.p,u),i:i,nowall:n.nowall,hl:n.hl,side:n.side||'L'}}
  function label(x){var sl=x.side?((d.sideLab||SL)[x.side]+' · '):'';return sl+(x.n>1?'Stufe '+(x.i+1)+'/'+x.n+'  ':'')+x.c}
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
    /* Echte Muskeln nur bei Tests mit muscle; bis sie da sind (oder bei Fehler) bleibt die Figur wie bisher */
    var mus=false;if(mode==='ready'){if(d.muscle&&Muskel.musState()==='idle')Muskel.loadMuscles();mus=!!d.muscle&&Muskel.musState()==='ready';Muskel.muscles(mus);cv.style.background=mus?'#0F2A21':''}
    if(fitted!==mode)fit(mode);
    var time=Math.max(0,(now-t0)/1000);
    if(stopAt!==null&&!paused&&time>=stopAt){paused=stopAt*1000;t0=now-paused;time=stopAt;stopAt=null;if(opt.onstate)opt.onstate(false)}
    var st=poseAt(time),J=joints(st.p),solid=mode==='ready';st.mus=mus;
    /* Stufen mit eigener Kamera (v), damit seitliche Bewegungen sichtbar sind */
    if(!moved){var kv=chosen?undefined:K[st.i].v,want=(d.sides&&st.side!==d.sides?-1:1)*(kv!==undefined?kv:vbase)*D;cam.yaw+=(want-cam.yaw)*.12}
    if(capEl&&st.i!==lastCap){lastCap=st.i;capEl.textContent=label(K[st.i])}
    /* Seitenwechsel: Kamera spiegeln, solange niemand selbst gedreht hat */
    if(d.sides&&!moved&&st.side!==lastSide){if(lastSide!==null||st.side!==d.sides)cam.yaw=(st.side===d.sides?1:-1)*vbase*D;lastSide=st.side}
    var cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),dist=rad*3.2,foc=Math.min(w,h)*.56/rad*dist;
    if(opt.focus){var fj=J[opt.focus.replace('*',st.side)];if(fj)tgt=fj;foc*=opt.zoom||4} /* Nahaufnahme (Testseite) */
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
    var bx=boxes[st.side];if(bx)box(bx[0]-.15,bx[0]+.15,0,bx[1],bx[2]-.15,bx[2]+.12);
    if(d.blocks){[J.haL,J.haR].forEach(function(hp){if(hp[1]>.06)box(hp[0]-.05,hp[0]+.05,0,hp[1]-.02,hp[2]-.08,hp[2]+.08)})}
    if(d.wall&&!st.nowall){var zw=Math.min(J.pel[2],J.neck[2],J.head[2])-.07;var n0=props.length;box(-.6,.6,0,1.9*SEG.trunk*3.1,zw-.03,zw);for(var wi=n0;wi<props.length;wi++)props[wi].d+=1e3}
    /* Schatten */
    c.lineCap='round';
    var sx=0,sz=0,sn=0,sr=.12;for(var jn in J){sx+=J[jn][0];sz+=J[jn][2];sn++}sx/=sn;sz/=sn;for(jn in J)sr=Math.max(sr,Math.hypot(J[jn][0]-sx,J[jn][2]-sz)*.8);
    c.fillStyle=dark?'rgba(0,0,0,.25)':'rgba(0,0,0,.06)';c.beginPath();
    for(var a2=0;a2<=32;a2++){var an2=a2/32*Math.PI*2,q2=P([sx+Math.cos(an2)*sr,0,sz+Math.sin(an2)*sr*.7]);a2?c.lineTo(q2[0],q2[1]):c.moveTo(q2[0],q2[1])}c.fill();
    /* Körper, Tiefe sortiert */
    var items=props.map(function(x){x.kind='poly';return x});
    BODY.forEach(function(b){var p=P(J[b[0]]),q=P(J[b[1]]);items.push({kind:'seg',d:(p[2]+q[2])/2,p:p,q:q,w:b[3],hl:st.hl.indexOf(b[2])>=0})});
    var hp=P(J.head);items.push({kind:'head',d:hp[2],p:hp});
    if(d.stick){var a1=d.stick==='both'?J.haL:J['ha'+st.side],a2=d.stick==='both'?J.haR:null;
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
    shapes.push({v:ring,line:1,color:st.mus?[243,240,228,.18]:col(.14),soft:1});
    var sx=0,sz=0,n=0,sr=.1,k;for(k in J){sx+=J[k][0];sz+=J[k][2];n++}sx/=n;sz/=n;for(k in J)sr=Math.max(sr,Math.hypot(J[k][0]-sx,J[k][2]-sz)*.8);
    var sh=[];for(var i=0;i<32;i++){var a1=i/32*Math.PI*2,a2=(i+1)/32*Math.PI*2;sh.push(sx,.001,sz,sx+Math.cos(a1)*sr,.001,sz+Math.sin(a1)*sr*.7,sx+Math.cos(a2)*sr,.001,sz+Math.sin(a2)*sr*.7)}
    shapes.push({v:sh,color:[0,0,0,dark?.25:.07],soft:1});
    function box(x0,x1,y0,y1,z0,z1,soft){var v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
      [[0,1,2,3,.15],[4,5,6,7,.15],[0,1,5,4,.2],[3,2,6,7,.09],[0,3,7,4,.19],[1,2,6,5,.19]].forEach(function(f){var t=[];[0,1,2,0,2,3].forEach(function(i){t.push.apply(t,v[f[i]])});
        shapes.push({v:t,color:col(f[4],soft?.35:1),soft:soft})})}
    var bx=boxes[st.side];if(bx)box(bx[0]-.13,bx[0]+.13,0,bx[1],bx[2]-.13,bx[2]+.1);
    if(d.blocks)[J.haL,J.haR].forEach(function(p){if(p[1]>.06)box(p[0]-.05,p[0]+.05,0,p[1]-.02,p[2]-.08,p[2]+.08)});
    if(d.bench)box(-.2,.2,0,Math.max(.05,J.pel[1]-.085),-.2,.1);
    if(d.cot)box(-.09,.09,0,Math.max(.05,J.pel[1]-.07),J.head[2]-.05,J.pel[2]+.08);
    if(d.stick){/* Stab liegt in der Faust: durch den Griffpunkt, entlang der Knöchellinie */
      var h1=J.gpL||J.haL,h2=J.gpR||J.haR,e1,e2;
      if(d.stick==='both'){e1=add(h1,[(h1[0]-h2[0])*.25,(h1[1]-h2[1])*.25,(h1[2]-h2[2])*.25]);e2=add(h2,[(h2[0]-h1[0])*.25,(h2[1]-h1[1])*.25,(h2[2]-h1[2])*.25])}
      else{var gc=J['gp'+st.side]||J['ha'+st.side],gd=J['gd'+st.side]||[1,0,0];if(d.level){var gl=Math.hypot(gd[0],gd[2]);if(gl>.3)gd=[gd[0]/gl,0,gd[2]/gl]}e1=add(gc,[gd[0]*.25,gd[1]*.25,gd[2]*.25]);e2=add(gc,[-gd[0]*.25,-gd[1]*.25,-gd[2]*.25])}
      var T=.008,dir=[e2[0]-e1[0],e2[1]-e1[1],e2[2]-e1[2]],tri=[];
      [[0,T,0],[0,0,T],[T,0,0]].forEach(function(o){[e1,e2,add(e2,o),e1,add(e2,o),add(e1,o)].forEach(function(p){tri.push(p[0]-o[0]/2,p[1]-o[1]/2,p[2]-o[2]/2)})});
      shapes.push({v:tri,color:col(.75)})}
    if(d.wall&&!st.nowall){var zw=Math.min(J.pel[2],J.neck[2],J.head[2])-.1;box(-.55,.55,0,1.1,zw-.03,zw,1)}
    var muscle;if(st.mus)muscle={work:d.muscle(st.p),ghost:.22,base:[.5,.14,.12]};
    var img=Muskel.render({w:w,h:h,dpr:dpr,hl:muscle?[]:st.hl,acc:muscle?[242,194,48]:acc,muscle:muscle,shapes:shapes,cam:{yaw:cam.yaw,pitch:cam.pitch,tgt:tgt,dist:dist,foc:foc}});
    c.drawImage(img,0,0,w,h);
    if(muscle){ /* Namensnennung CC BY 4.0 */
      c.font='10px system-ui,sans-serif';c.fillStyle='rgba(243,240,228,.75)';var cr=['Muskeln: BodyParts3D © DBCLS','CC BY 4.0'];if(c.measureText(cr.join(' · ')).width<w-12)cr=[cr.join(' · ')];
      cr.forEach(function(t,i){c.fillText(t,6,h-6-(cr.length-1-i)*12)})}}
  raf=requestAnimationFrame(frame);
  return{
    view:function(deg){vbase=deg;moved=false;chosen=true;cam.yaw=(d.sides&&lastSide&&lastSide!==d.sides?-1:1)*deg*D;cam.pitch=(d.vp||12)*D},
    toggle:function(){stopAt=null;cur=-1;if(paused){t0=performance.now()-paused;paused=false}else{paused=performance.now()-t0}return!paused},
    hold:function(i){stopAt=null;cur=i;paused=Math.max(1,(i*per+.2)*1000)},
    /* Eine Stufe vor (mit Bewegung) oder zurück (direkt). Hält danach an. Gibt die Stufe zurück. */
    step:function(dir){var n=K.length,i=(paused||stopAt!==null)&&cur>=0?cur:Math.max(0,lastCap),j=(i+dir+n)%n;cur=j;
      if(dir>0){var from=j===0?(n-1)*per+HOLD:(j-1)*per+HOLD;paused=false;t0=performance.now()-from*1000;stopAt=j===0?total+.05:j*per+.05}
      else{stopAt=null;paused=Math.max(1,(j*per+.05)*1000)}
      if(opt.onstate)opt.onstate(dir>0);return j},
    paused:function(){return!!paused},
    count:K.length,
    stop:function(){alive=false;cancelAnimationFrame(raf)},
    defView:d.view||0}
}
window.Figur={has:function(k){return!!DEMO[k]},mount:mount,DEMO:DEMO,fk:fk};
})();
