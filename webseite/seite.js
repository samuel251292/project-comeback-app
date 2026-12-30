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
// Weiches Scrollen am Computer. Am Handy bleibt das gewohnte Scrollen des Geräts.
if(!calm&&window.Lenis)new Lenis({autoRaf:true,anchors:{offset:-70},lerp:.11,allowNestedScroll:true});

// ---- Tagesablauf ----
const KIND={Aufstehen:'wake',Schlafen:'sleep',Training:'train',Abfahrt:'work',Dienst:'work','Zu Hause':'wake'},mins=t=>+t.slice(0,2)*60+ +t.slice(3);
for(const d of DAYS){let add=0;d.ev=[];for(const p of d.plan){if(!p){add=1440;continue}d.ev.push({t:mins(p[0])+add,time:p[0],title:p[1],sub:p[2]??'',kind:KIND[p[1]]??'meal',next:!!add})}
  d.from=d.ev[0].t-60;d.to=d.ev.at(-1).t+60}
// Balken über Mitternacht hinaus: Dienst bis 07:00, Heimfahrt, Schlaf bis 16:15
Object.assign(DAYS[3],{work:[[18.5,31.5]],sleep:[[0,8],[31.75,40.25]]});
let day=1,seen=-1,p=0;
const box=$('.day'),clock=$('.clock'),what=$('.what'),pin=$('.pin'),photos=$$('.photos [data-k]');
DAYS.forEach((d,n)=>{const b=document.createElement('button');b.type='button';b.textContent=d.tab;b.onclick=()=>pick(n);$('.tabs').append(b)});
function pick(n){
  day=n;seen=-1;const d=DAYS[n];$$('.tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
  const pos=h=>clamp((h*60-d.from)/(d.to-d.from))*100;
  $('.segs').innerHTML=['sleep','work','train'].flatMap(k=>d[k].map(([a,b])=>`<i class="b-${k}" style="left:${pos(a)}%;width:${pos(b)-pos(a)}%"></i>`)).join('');
  $('#liste').innerHTML=d.ev.map(e=>`<li>${e.next?'Am nächsten Tag, ':''}${e.time} Uhr: ${e.title}${e.sub?', '+e.sub.replace('&','&amp;'):''}</li>`).join('');
  drawDay();
}
/** Jeder Punkt des Tages bekommt gleich viel Scrollweg, dazwischen läuft die Uhr. */
function drawDay(){
  const {ev,from,to}=DAYS[day],x=clamp(p*1.06-.02)*(ev.length-.35),i=Math.min(ev.length-1,Math.floor(x)),e=ev[i],n=ev[i+1],run=n?clamp((x-i-.45)/.55):0;
  const t=Math.round((e.t+(n?(n.t-e.t)*run:0))/5)*5%1440;
  clock.textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  pin.style.left=(e.t+(n?(n.t-e.t)*run:0)-from)/(to-from)*100+'%';
  if(i!==seen){seen=i;$('strong',what).textContent=e.title;$('span',what).textContent=(e.next?'Am nächsten Tag. ':'')+e.sub;photos.forEach(f=>f.classList.toggle('on',f.dataset.k===e.kind));box.dataset.kind=e.kind;
    if(!calm)what.animate([{transform:'translateX(28px)',opacity:0},{transform:'none',opacity:1}],{duration:320,easing:'cubic-bezier(.2,.7,.2,1)'})}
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
  running={b,id:setInterval(step,620)};step();
}
// Mit der Maus ziehen
let drag=null;strip.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')drag={x:e.clientX,s:strip.scrollLeft,moved:0}});
addEventListener('pointermove',e=>{if(!drag)return;const d=e.clientX-drag.x;drag.moved=Math.max(drag.moved,Math.abs(d));strip.scrollLeft=drag.s-d});addEventListener('pointerup',()=>{const d=drag;setTimeout(()=>{if(drag===d)drag=null})});
strip.addEventListener('click',e=>{if(drag?.moved>6){e.stopPropagation();e.preventDefault()}},true);strip.addEventListener('dragstart',e=>e.preventDefault());

// ---- Alles, was am Scrollen hängt ----
const scenes=$$('[data-scene]'),tells=$$('.tells article'),screens=$$('.pin-phone img'),phone=$('.pin-phone .phone'),head=$('#kopf');
function frame(){
  const H=innerHeight;
  head.classList.toggle('solid',scrollY>H*.7);
  for(const s of scenes){const r=s.getBoundingClientRect();if(r.bottom<-50||r.top>H+50)continue;
    if(s===box){p=clamp(-r.top/(r.height-H));drawDay()}
    else if(s.classList.contains('say')){const q=clamp((H*.85-r.top)/(r.height*.72+H*.12))*spans.length;spans.forEach((w,i)=>w.style.opacity=calm?1:clamp(q-i,.22,1))}
    else if(!calm)s.style.setProperty('--p',clamp(s.classList.contains('hero')?-r.top/H:(H-r.top)/(r.height+H)).toFixed(4))}
  if(phone.offsetParent){let best=0,min=1e9;tells.forEach((a,i)=>{const r=a.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-H/2);if(d<min){min=d;best=i}});
    screens.forEach((m,i)=>m.className=i===best?'on':i<best?'past':'');
    if(!calm){const r=tells[best].getBoundingClientRect(),k=clamp((r.top+r.height/2-H/2)/H,-1,1);phone.style.transform=`rotateY(${-9+k*16}deg) rotateX(${k*7}deg)`}}
}
let wait=false;const ask=()=>{if(!wait){wait=true;requestAnimationFrame(()=>{wait=false;frame()})}};
addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);
pick(1);frame();
