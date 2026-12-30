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
/** Weich los, weich an: 0 bis 1 zwischen a und b. */
const ease=(x,a=0,b=1)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)};
// Weiches Scrollen am Computer. Am Handy bleibt das gewohnte Scrollen des Geräts.
if(!calm&&window.Lenis)new Lenis({autoRaf:true,anchors:{offset:-70},lerp:.075,allowNestedScroll:true});

// ---- Tagesablauf ----
const KIND={Aufstehen:'wake',Schlafen:'sleep',Training:'train',Abfahrt:'work',Dienst:'work','Zu Hause':'wake'},mins=t=>+t.slice(0,2)*60+ +t.slice(3);
for(const d of DAYS){let add=0;d.ev=[];for(const p of d.plan){if(!p){add=1440;continue}d.ev.push({t:mins(p[0])+add,time:p[0],title:p[1],sub:p[2]??'',kind:KIND[p[1]]??'meal',next:!!add})}
  d.from=d.ev[0].t-60;d.to=d.ev.at(-1).t+60}
// Balken über Mitternacht hinaus: Dienst bis 07:00, Heimfahrt, Schlaf bis 16:15
Object.assign(DAYS[3],{work:[[18.5,31.5]],sleep:[[0,8],[31.75,40.25]]});
const springs=new Map();let day=1,pos=0,from=null,fromAt=-1e9;
const box=$('.day'),clock=$('.clock'),what=$('.what'),pin=$('.pin'),photos=$$('.photos [data-k]'),SWITCH=1100;
// Zählwerk: jede Ziffer ist ein Streifen von 0 bis 9 und rollt auf kürzestem Weg zur nächsten
const reel=`<i class="reel"><b>${[0,1,2,3,4,5,6,7,8,9,0].join('<br>')}</b></i>`;clock.innerHTML=reel+reel+'<i class="dot">:</i>'+reel+reel;
const reels=$$('.reel b',clock),digits=e=>[...e.time.replace(':','')].map(Number),turn=(a,b,s)=>{let d=(b-a+10)%10;if(d>5)d-=10;return a+d*s};let now=[0,5,0,0,0];
DAYS.forEach((d,n)=>{const b=document.createElement('button');b.type='button';b.textContent=d.tab;b.onclick=()=>pick(n);$('.tabs').append(b)});
// Immer dieselben Balken, damit sie beim Dienstwechsel gleiten
const bars=[['sleep',0],['sleep',1],['work',0],['train',0]].map(([k,m])=>{const i=document.createElement('i');i.className='b-'+k;$('.segs').append(i);return{i,k,m}});
function pick(n,first){
  const d=DAYS[n];if(!first&&!calm){from=[...now];fromAt=performance.now()}day=n;$$('.tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
  const at=h=>clamp((h*60-d.from)/(d.to-d.from))*100;
  for(const{i,k,m}of bars){const s=d[k][m];if(s){i.style.left=at(s[0])+'%';i.style.width=at(s[1])-at(s[0])+'%'}else i.style.width='0%'}
  $('#liste').innerHTML=d.ev.map(e=>`<li>${e.next?'Am nächsten Tag, ':''}${e.time} Uhr: ${e.title}${e.sub?', '+e.sub.replace('&','&amp;'):''}</li>`).join('');
  what.innerHTML=d.ev.map(e=>`<div><strong${e.kind==='train'?' class="hot"':''}>${e.title}</strong><span>${(e.next?'Am nächsten Tag. ':'')+e.sub.replace('&','&amp;')}</span></div>`).join('');
  pos=Math.min(pos,d.ev.length-1);springs.delete(box);springs.set(box,{x:pos,v:0});drawDay();wake();
}
/** pos ist die Stelle im Tag: 2 heißt dritter Punkt, 2,5 heißt halb unterwegs zum vierten. Ziffern, Text, Bild und Balken folgen alle demselben Wert. */
function drawDay(){
  const {ev,from:a0,to}=DAYS[day],i=clamp(Math.floor(pos),0,ev.length-1),f=clamp(pos-i),e=ev[i],n=ev[i+1]??e;
  const A=digits(e),B=digits(n),pinAt=(e.t+(n.t-e.t)*f-a0)/(to-a0)*100;
  let goal=[...A.map((d,k)=>turn(d,B[k],f)),pinAt];
  const s=from?ease((performance.now()-fromAt)/SWITCH):1;if(s<1)goal=goal.map((g,k)=>k<4?turn(from[k],((g%10)+10)%10,s):from[k]+(g-from[k])*s);else from=null;
  now=goal;reels.forEach((r,k)=>r.style.transform=`translateY(${-(((goal[k]%10)+10)%10)/11*100}%)`);pin.style.left=goal[4]+'%';
  [...what.children].forEach((w,k)=>{const d=k-pos,o=1-ease(Math.abs(d),0,.62);w.style.opacity=o;w.style.visibility=o>.001?'visible':'hidden';w.style.transform=calm?'none':`translateY(${clamp(d,-1,1)*44}px)`});
  const m=n===e?0:ease(f);
  for(const h of photos){const k=h.dataset.k,o=(e.kind===k?1-m:0)+(n.kind===k?m:0);h.style.opacity=o;h.style.transform=calm?'none':`scale(${1.08-.08*o})`}
  clock.style.color=`color-mix(in srgb,#ff5b16 ${(((e.kind==='train'?1-m:0)+(n.kind==='train'?m:0))*100).toFixed(1)}%,#fafafa)`;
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
// Jeder Wert hängt an einer gedämpften Feder: Sie läuft sanft los und sanft aus und schwingt nicht über.
const scenes=$$('[data-scene]'),tells=$$('.tells article'),screens=$$('.pin-phone img'),phone=$('.pin-phone .phone'),head=$('#kopf');
let dt=16,moving=false;
function spring(key,goal,speed,lag=0){let s=springs.get(key);if(!s||calm){s={x:goal,v:0};springs.set(key,s);return goal}
  const h=dt/1000;if(lag){const end=goal;s.g=(s.g??s.x)+(goal-(s.g??s.x))*(1-Math.exp(-h/lag));if(Math.abs(end-s.g)<.0003)s.g=end;else moving=true;goal=s.g}
  const d=s.x-goal,j=(s.v+speed*d)*h,k=Math.exp(-speed*h);s.v=(s.v-speed*j)*k;s.x=goal+(d+j)*k;
  if(Math.abs(s.x-goal)<.0003&&Math.abs(s.v)<.002){s.x=goal;s.v=0}else moving=true;return s.x}
/** Stufen statt Zwischenstand: Hört man mittendrin auf zu scrollen, läuft der Wechsel trotzdem zu Ende. */
const stop=(x,last)=>clamp(Math.round(x),0,last);
function frame(){
  const H=innerHeight;moving=!!from;
  head.classList.toggle('solid',scrollY>H*.7);
  for(const s of scenes){const r=s.getBoundingClientRect(),far=r.bottom<-H||r.top>2*H;
    if(s===box){const last=DAYS[day].ev.length-1,g=stop(clamp(-r.top/(r.height-H))*(last+1)-.5,last);if(far)springs.set(s,{x:g,v:0});pos=spring(s,g,6.2,.2);if(!far)drawDay()}
    else if(far)continue;
    else if(s.classList.contains('say')){const q=spring(s,clamp((H*.9-r.top)/(r.height*.75+H*.1)),7)*(spans.length+3);spans.forEach((w,i)=>w.style.opacity=calm?1:.2+.8*ease((q-i)/3))}
    else if(!calm)s.style.setProperty('--p',spring(s,clamp(s.classList.contains('hero')?-r.top/H:(H-r.top)/(r.height+H)),8).toFixed(4))}
  if(phone.offsetParent){const a=tells[0].getBoundingClientRect(),k=spring('app',stop((H/2-a.top-a.height/2)/a.height,tells.length-1),6.2,.2);
    screens.forEach((m,n)=>m.style.transform=`translateY(${(n-k)*100}%)`);
    if(!calm)phone.style.transform=`rotateY(${-10*Math.cos(Math.PI*k)}deg) rotateX(${3*Math.sin(Math.PI*k)}deg)`}
}
let on=false,then=0;
function loop(t){dt=Math.min(50,t-then||16);then=t;frame();if(moving)requestAnimationFrame(loop);else on=false}
function wake(){if(!on){on=true;then=performance.now()-16;requestAnimationFrame(loop)}}
addEventListener('scroll',wake,{passive:true});addEventListener('resize',wake);
pick(1,true);frame();
