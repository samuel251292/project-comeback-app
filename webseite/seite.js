// Zeiten aus dem Planer der App (createPlanner, Beispielprofil, 11. Jänner 2027). [Uhrzeit, Titel, Zusatz, Art]
const DAYS=[
 {tab:'Frei',why:['Ein freier Tag beginnt mit Bewegung.','Das Training liegt am Vormittag, danach kommt das Frühstück. Abends geht es rechtzeitig ins Bett.'],
  sleep:[[0,6],[21.5,24]],work:[],train:[[7,7.5]],
  plan:[['06:00','Aufstehen'],['07:00','Training','Beweglichkeit und Rumpf','train'],['07:45','Frühstück','Kiwi & Kürbiskern'],['12:30','Mittagessen','Nudeln mit Tomaten-Linsen-Sauce'],['18:30','Abendessen','Linseneintopf'],['21:30','Schlafen']]},
 {tab:'Frühdienst',why:['Eine Stunde früher auf, Training am Nachmittag.','Frühstück gibt es vor der Abfahrt, das Mittagessen zum Mitnehmen. Trainiert wird erst, wenn du wieder zu Hause bist.'],
  sleep:[[0,5],[21.5,24]],work:[[5.5,14.5]],train:[[15.5,16]],
  plan:[['05:00','Aufstehen'],['05:15','Frühstück','Kiwi & Kürbiskern'],['05:30','Abfahrt'],['06:00','Dienst','bis 14:00 Uhr'],['12:30','Mittagessen','Bohnen-Wrap, für unterwegs'],['15:30','Training','Beweglichkeit und Rumpf','train'],['18:30','Abendessen','Linseneintopf'],['21:30','Schlafen']]},
 {tab:'Tagdienst',why:['Das Training wandert in den Abend.','Eine Stunde nach der Ankunft geht es los. So bleibt Zeit zum Durchatmen und genug Abstand zum Schlaf.'],
  sleep:[[0,6],[21.5,24]],work:[[7.5,17]],train:[[18,18.5]],
  plan:[['06:00','Aufstehen'],['06:30','Frühstück','Kiwi & Kürbiskern'],['07:30','Abfahrt'],['08:00','Dienst','bis 16:30 Uhr'],['12:30','Mittagessen','Bohnen-Wrap, für unterwegs'],['18:00','Training','Beweglichkeit und Rumpf','train'],['18:30','Abendessen','Linseneintopf'],['21:30','Schlafen']]},
 {tab:'Nachtdienst',why:['Vor und nach der Nacht zählt Erholung.','Heute ist kein Training geplant. Du schläfst vorher länger, isst vor der Abfahrt und holst den Schlaf am nächsten Tag nach.'],
  sleep:[[0,8]],work:[[18.5,24]],train:[],
  plan:[['08:00','Aufstehen'],['08:30','Frühstück','Kiwi & Kürbiskern'],['12:30','Mittagessen','Nudeln mit Tomaten-Linsen-Sauce'],['17:15','Abendessen','Linseneintopf'],['18:30','Abfahrt'],['19:00','Dienst','bis 07:00 Uhr'],['23:00','Zwischenmahlzeit','für unterwegs'],null,['07:30','Zu Hause'],['07:45','Schlafen','Erholung nach dem Nachtdienst'],['16:15','Aufstehen']]}
];
const MOVES=[['bodyweight-squat','Kniebeuge'],['push-up','Liegestütz'],['jumping-jacks','Hampelmann'],['pull-up','Klimmzug'],['mountain-climbers','Bergsteiger'],['single-arm-db-row','Einarmiges Rudern'],['bicycle-crunch','Fahrrad-Crunch'],['kettlebell-sumo-deadlift','Sumo-Kreuzheben'],['dead-bug','Dead Bug'],['bird-dog','Bird Dog']];
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
/** Weich los, weich an: 0 bis 1 zwischen a und b, ohne Knick an beiden Enden. */
const ease=(x,a=0,b=1)=>{const k=clamp((x-a)/(b-a));return k*k*k*(k*(k*6-15)+10)};
// Weiches Scrollen am Computer. Am Handy bleibt das gewohnte Scrollen des Geräts.
if(!calm&&window.Lenis)new Lenis({autoRaf:true,anchors:{offset:-70},lerp:.075,allowNestedScroll:true});

// ---- Tagesablauf ----
const KIND={Aufstehen:'wake',Schlafen:'sleep',Training:'train',Abfahrt:'work',Dienst:'work','Zu Hause':'wake'},mins=t=>+t.slice(0,2)*60+ +t.slice(3);
for(const d of DAYS){let add=0;d.ev=[];for(const p of d.plan){if(!p){add=1440;continue}d.ev.push({t:mins(p[0])+add,time:p[0],title:p[1],sub:p[2]??'',kind:KIND[p[1]]??'meal',next:!!add})}
  d.from=d.ev[0].t-60;d.to=d.ev.at(-1).t+60}
// Balken über Mitternacht hinaus: Dienst bis 07:00, Heimfahrt, Schlaf bis 16:15
Object.assign(DAYS[3],{work:[[18.5,31.5]],sleep:[[0,8],[31.75,40.25]]});
let day=1,p=0,shown=0,shift=0,shiftAt=-1e9;
const box=$('.day'),clock=$('.clock'),what=$('.what'),pin=$('.pin'),photos=$$('.photos [data-k]'),SWITCH=900;
// Jede Ziffer hat ihren festen Platz, sonst zittert die Uhr beim Laufen
clock.innerHTML='<i>0</i><i>5</i><i class="dot">:</i><i>0</i><i>0</i>';const digits=[...clock.children];
DAYS.forEach((d,n)=>{const b=document.createElement('button');b.type='button';b.textContent=d.tab;b.onclick=()=>pick(n);$('.tabs').append(b)});
// Immer dieselben Balken, damit sie beim Dienstwechsel gleiten
const bars=[['sleep',0],['sleep',1],['work',0],['train',0]].map(([k,m])=>{const i=document.createElement('i');i.className='b-'+k;$('.segs').append(i);return{i,k,m}});
function pick(n,first){
  const d=DAYS[n],before=shown;day=n;$$('.tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
  const pos=h=>clamp((h*60-d.from)/(d.to-d.from))*100;
  for(const{i,k,m}of bars){const s=d[k][m];if(s){i.style.left=pos(s[0])+'%';i.style.width=pos(s[1])-pos(s[0])+'%'}else i.style.width='0%'}
  $('#liste').innerHTML=d.ev.map(e=>`<li>${e.next?'Am nächsten Tag, ':''}${e.time} Uhr: ${e.title}${e.sub?', '+e.sub.replace('&','&amp;'):''}</li>`).join('');
  what.innerHTML=d.ev.map(e=>`<div><strong${e.kind==='train'?' class="hot"':''}>${e.title}</strong><span>${(e.next?'Am nächsten Tag. ':'')+e.sub.replace('&','&amp;')}</span></div>`).join('');
  drawDay();if(!first&&!calm){shift=before-shown;shiftAt=performance.now();wake()}
}
/** Jeder Punkt des Tages: erst stehen lassen, dann läuft die Uhr weich zum nächsten, Text und Bild blenden dabei über. */
function drawDay(){
  const {ev,from,to}=DAYS[day],last=ev.length-1,x=clamp(p*1.04-.02)*(last+.3),i=Math.min(last,Math.floor(x)),f=x-i,e=ev[i],n=ev[i+1];
  const go=n?ease(f,.22,.92):0,m=e.t+(n?(n.t-e.t)*go:0);shown=m;
  const s=1-ease((performance.now()-shiftAt)/SWITCH),t=((Math.round(m+shift*s)%1440)+1440)%1440;
  const text=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');digits.forEach((g,k)=>{if(g.textContent!==text[k])g.textContent=text[k]});
  pin.style.left=(m-from)/(to-from)*100+'%';
  const out=n?ease(f,.2,.52):0,into=n?ease(f,.6,.94):0;
  [...what.children].forEach((w,k)=>{const o=k===i?1-out:k===i+1?into:0;w.style.opacity=o;w.style.visibility=o?'visible':'hidden';w.style.transform=calm?'none':`translateX(${k===i?-34*out:34*(1-into)}px)`});
  const mix=n?ease(f,.24,.9):0;
  for(const h of photos){const k=h.dataset.k,o=(e.kind===k?1-mix:0)+(n&&n.kind===k?mix:0);h.style.opacity=o;h.style.transform=calm?'none':`scale(${1.1-.1*o})`}
  const hot=(e.kind==='train'?1-mix:0)+(n?.kind==='train'?mix:0);clock.style.color=`color-mix(in srgb,#ff5b16 ${(hot*100).toFixed(1)}%,#fafafa)`;
}

// ---- Satz, der beim Scrollen hell wird ----
const words=$('.words');words.innerHTML=words.textContent.split(' ').map(w=>`<span>${w}</span>`).join(' ');const spans=$$('span',words);

// ---- Übungen: antippen, dann zählt der Coach fünf Wiederholungen ----
const strip=$('.strip');
for(const[id,name]of MOVES){const b=document.createElement('button');b.type='button';b.className='move';b.innerHTML=`<img src="img/ex/${id}-1.webp" alt="" loading="lazy" width="384" height="384"><img src="img/ex/${id}-2.webp" alt="" loading="lazy" width="384" height="384"><b>${name}</b><span class="count" aria-hidden="true"></span>`;b.onclick=()=>reps(b);strip.append(b)}
let running=null;
function reps(b){
  if(running){clearInterval(running.id);running.b.classList.remove('two','go');$('.count',running.b).textContent='';if(running.b===b){running=null;return}}
  let n=0;b.classList.add('go');const step=()=>{n++;b.classList.toggle('two',n%2===1);if(n%2)$('.count',b).textContent=(n+1)/2;if(n>=10){clearInterval(running.id);const c=$('.count',b);setTimeout(()=>{if(!running){b.classList.remove('go');c.textContent=''}},700);running=null}};
  running={b,id:setInterval(step,820)};step();
}
// Mit der Maus ziehen
let drag=null;strip.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')drag={x:e.clientX,s:strip.scrollLeft,moved:0}});
addEventListener('pointermove',e=>{if(!drag)return;const d=e.clientX-drag.x;drag.moved=Math.max(drag.moved,Math.abs(d));strip.scrollLeft=drag.s-d});addEventListener('pointerup',()=>{const d=drag;setTimeout(()=>{if(drag===d)drag=null})});
strip.addEventListener('click',e=>{if(drag?.moved>6){e.stopPropagation();e.preventDefault()}},true);strip.addEventListener('dragstart',e=>e.preventDefault());

// ---- Alles, was am Scrollen hängt ----
// Jeder Wert gleitet seinem Ziel nach. So gibt es auch bei schnellem Scrollen keinen Sprung.
const scenes=$$('[data-scene]'),tells=$$('.tells article'),screens=$$('.pin-phone img'),phone=$('.pin-phone .phone'),head=$('#kopf'),soft=new Map(),TAU=150;
let dt=16,moving=false;
function glide(key,goal){const old=soft.get(key);if(old===undefined||calm){soft.set(key,goal);return goal}
  let v=old+(goal-old)*(1-Math.exp(-dt/TAU));if(Math.abs(goal-v)<.00015)v=goal;else moving=true;soft.set(key,v);return v}
function frame(){
  const H=innerHeight;moving=performance.now()-shiftAt<SWITCH;
  head.classList.toggle('solid',scrollY>H*.7);
  for(const s of scenes){const r=s.getBoundingClientRect(),far=r.bottom<-H||r.top>2*H;
    if(s===box){const g=clamp(-r.top/(r.height-H));if(far)soft.set(s,g);p=glide(s,g);if(!far)drawDay()}
    else if(far)continue;
    else if(s.classList.contains('say')){const q=glide(s,clamp((H*.9-r.top)/(r.height*.75+H*.1)))*(spans.length+3);spans.forEach((w,i)=>w.style.opacity=calm?1:.2+.8*ease((q-i)/3))}
    else if(!calm)s.style.setProperty('--p',glide(s,clamp(s.classList.contains('hero')?-r.top/H:(H-r.top)/(r.height+H))).toFixed(4))}
  if(phone.offsetParent){const a=tells[0].getBoundingClientRect(),c=glide('app',clamp((H/2-a.top-a.height/2)/a.height,0,tells.length-1)),i=Math.floor(c),k=i+ease(c-i,.2,.8);
    screens.forEach((m,n)=>m.style.transform=`translateY(${(n-k)*100}%)`);
    if(!calm)phone.style.transform=`rotateY(${-10*Math.cos(Math.PI*k)}deg) rotateX(${3*Math.sin(Math.PI*k)}deg)`}
}
let on=false,then=0;
function loop(t){dt=Math.min(50,t-then||16);then=t;frame();if(moving)requestAnimationFrame(loop);else on=false}
function wake(){if(!on){on=true;then=performance.now()-16;requestAnimationFrame(loop)}}
addEventListener('scroll',wake,{passive:true});addEventListener('resize',wake);
pick(1,true);frame();
