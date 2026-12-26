'use strict';
const $=s=>document.querySelector(s);
const demo=$('.demo'),mouse=$('.mouse'),field=$('.field');
const pause=$('#pauseTour'),motion=matchMedia('(prefers-reduced-motion: reduce)');
new ResizeObserver(([entry])=>{
  demo.style.transform='scale('+entry.contentRect.width/1280+')';
}).observe(demo.parentElement);

// Time, visual state, pointer position and caption in the original 1280px frame.
const cues=[
  [0,'',875,528,'Добавляем коллекцию'],
  [550,'',1105,346],
  [1050,'adding'],[1410,'adding press'],
  [1580,'edit',1105,346,'Создание коллекции'],
  [2180,'edit',673,504],[2680,'edit aim'],[3010,'edit click'],
  [3170,'edit invalid',673,504,'Проверяем пустое поле'],
  [4170,'edit invalid',475,360],
  [4810,'edit typing',475,360,'Вводим название «Банки»'],
  [6080,'edit typing',666,504],[6580,'edit aim'],[7010,'edit click'],
  [7170,'created success',666,504,'Коллекция создана'],
  [8450,'created success',1080,330],[8920,'created success fan'],
  [9650,'created fan'],[10300,'created',900,540],
  [11500,'created',900,540],[12000,'',875,528]
];
let time=0,last=0,raf,visible=false,paused=motion.matches;
function paint(){
  let current,x,y,caption;
  for(const cue of cues){
    if(cue[0]>time)break;
    current=cue;
    if(cue[2]!=null)[x,y]=cue.slice(2,4);
    if(cue[4])caption=cue[4];
  }
  const name='demo '+current[1];
  if(demo.className!==name)demo.className=name;
  mouse.style.transform='translate('+x+'px,'+y+'px)';
  mouse.style.opacity=time<400||time>11200?0:1;
  const value=time>=5000&&time<12000?'Банки'.slice(0,1+Math.floor((time-5000)/155)):'';
  if(field.textContent!==value)field.textContent=value;
  if($('#label').textContent!==caption)$('#label').textContent=caption;
}
function tick(now){
  if(last)time=(time+Math.min(now-last,100))%12400;
  last=now;
  paint();
  raf=requestAnimationFrame(tick);
}
function sync(){
  cancelAnimationFrame(raf);
  last=0;
  pause.textContent=paused?'Воспроизвести':'Пауза';
  if(!paused&&visible&&!document.hidden)raf=requestAnimationFrame(tick);
}
pause.onclick=()=>{paused=!paused;sync()};
document.addEventListener('visibilitychange',sync);
motion.onchange=()=>{paused=motion.matches;sync()};
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(demo.parentElement);
paint();
sync();

// Hotspots measured in the paired 3412 × 1624 exports.
const highlights=[
  [[[2280,87,142],[3180,178,142]],[[432,433,105],[3045,750,105]],[[2246,823,120]]],
  [[[380,1472,616,128],[3037,1538,700,128]]]
];
document.querySelectorAll('.dashboard').forEach((view,index)=>{
  const buttons=[...view.nextElementSibling.querySelectorAll('button')];
  let selected=-1;
  function show(which){
    view.querySelectorAll('i').forEach(el=>el.remove());
    const holes=[];
    for(const [x,y,w,h=w] of highlights[index][which]||[]){
      const area=document.createElement('i');
      const px=x/34.12+'%',py=y/16.24+'%';
      Object.assign(area.style,{left:px,top:py,width:w/34.12+'%',height:h/16.24+'%',translate:'-50% -50%'});
      view.append(area);
      holes.push('radial-gradient(ellipse '+w/68.24+'% '+h/32.48+'% at '+px+' '+py+',transparent 98%,black 100%)');
    }
    view.style.setProperty('--holes',holes.join(','));
    // Only the app overview dims the background around its circular controls.
    view.classList.toggle('marked',which>=0 && index===0);
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===selected));
  }
  buttons.forEach((b,i)=>{
    b.onpointerenter=e=>{if(e.pointerType==='mouse')show(i)};
    b.onpointerleave=()=>show(selected);
    b.onclick=()=>{selected=i===selected?-1:i;show(selected)};
  });
  show(-1);
});
const steps=['Сохранить флоу','Добавить в коллекцию','Выбрать коллекцию','Создать коллекцию','Ввести название','Проверить сохранение','Вернуться к флоу'];
let step=0;
function displayStep(delta){
  step=(step+delta+steps.length)%steps.length;
  $('#flow-step').src='assets/sg/flow-0'+(step+1)+'.png';
  $('.steps span').textContent=(step+1)+' / 7 · '+steps[step];
}
$('.steps button').onclick=()=>displayStep(-1);
$('.steps button:last-child').onclick=()=>displayStep(1);
displayStep(0);
