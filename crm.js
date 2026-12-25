'use strict';
const $ = selector => document.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const money = n => n.toLocaleString('ru-RU') + ' ₽';
const bind = s => s.replace(/(^|[\s(«])((?:в|к|с|у|о|от|из|за|на|под|по|при|без|до|после|для|перед|через|про|во|со|об|над|из-за|и|а|но|да|или|я|не|№)) +/giu,'$1$2 ');
function typography(root){
  const tree = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(tree.nextNode()){
    const n=tree.currentNode;
    n.data=bind(n.data);
  }
}
typography(document.querySelector('main'));

const areas=[[205,131,733,100],[953,131,234,100],[829,246,359,125],[205,246,235,125]];
const highlight=$('.dashboard i');
let fixed=-1;
const questions=[...document.querySelectorAll('.questions button')];
function mark(i){
  highlight.hidden=i<0;
  if(i>=0){
    const [x,y,w,h]=areas[i];
    Object.assign(highlight.style,{left:x/12+'%',top:y/6.75+'%',width:w/12+'%',height:h/6.75+'%'});
  }
  questions.forEach((q,j)=>q.setAttribute('aria-pressed',j===fixed));
}
questions.forEach((q,i)=>{
  q.onmouseenter=q.onfocus=()=>mark(i);
  q.onmouseleave=q.onblur=()=>mark(fixed);
  q.onclick=()=>{fixed=fixed===i?-1:i;mark(fixed)};
});
mark(-1);
const mobile=matchMedia('(max-width:800px)');
function mobileTabs(source, label, items, onSelect){
  const box=document.createElement('div');
  box.className='mobile-tabs';
  const strip=document.createElement('div');
  strip.setAttribute('role','tablist');
  strip.setAttribute('aria-label',label);
  box.append(strip);
  const tabs=items.map(({title,text,content},i)=>{
    const tab=document.createElement('button'),panel=document.createElement('div');
    tab.id=(source===flow?'flow':'question')+'-tab-'+i;
    panel.id=tab.id+'-panel';
    tab.textContent=text;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-label',title);
    tab.setAttribute('aria-controls',panel.id);
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',tab.id);
    panel.append(...content);
    strip.append(tab);
    box.append(panel);
    tab.onclick=()=>select(i);
    tab.onkeydown=e=>{
      const n=items.length;
      const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
      if(next===undefined)return;
      e.preventDefault();
      tabs[next].tab.focus();
      select(next);
    };
    return {tab,panel};
  });
  function select(index){
    tabs.forEach(({tab,panel},i)=>{
      tab.tabIndex=i===index?0:-1;
      tab.setAttribute('aria-selected',i===index);
      panel.inert=i!==index;
    });
    onSelect?.(index);
  }
  source.after(box);
  select(0);
  return select;
}
const flow=$('.order-flow ol');
mobileTabs(flow,'Этапы заказа',[...flow.children].map((item,i)=>({
  title:item.firstElementChild.textContent,text:String(i+1).padStart(2,'0'),
  content:[...item.children].map(el=>el.cloneNode(true))
})));
let questionIndex=-1;
mobileTabs($('.questions'),'Вопросы владельца',[{text:'Все',title:'Весь дашборд',content:[]},...questions.map((q,i)=>({
  text:'0'+(i+1)+'?',title:q.firstChild.textContent,
  content:[q.firstChild.cloneNode(),q.lastElementChild.cloneNode(true)]
}))],i=>{
  questionIndex=i-1;
  if(mobile.matches)mark(questionIndex);
});
mobile.addEventListener('change',()=>mark(mobile.matches?questionIndex:fixed));
function setupHourlyChart(){
  const chart=$('.hour-chart'),line=$('.hour-line'),cursor=$('.hour-cursor');
  const marker=$('.hour-detail'),tip=$('.hour-tip');
  const [period,,,today,,average,rate]=tip.querySelectorAll('tspan');
  // Hour labels, the curve and the cursor share the same SVG coordinates.
  const means=[4,6,10,10,12,12,10,3,10,11,4,2,9,12,5,5,6];
  const counts=[3,6,11,14,15,14,13,8,7,9,10,9];
  const baseline=138;
  const labels=[...chart.querySelectorAll('[data-hour]')];
  const original=labels.map(tick=>Number(tick.getAttribute('x')));
  const hours=counts.map((_,i)=>i).slice(2,7);
  let ticks,points,stops;
  const series=values=>values.map((count,i)=>({
    hour:i+8,count,x:ticks[i],y:baseline-count*5.2
  }));
  function curve(points){
    let path='M'+points[0].x+' '+points[0].y;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=(b.x-a.x)/3;
      path+=' C'+(a.x+dx)+' '+a.y+' '+(b.x-dx)+' '+b.y+' '+b.x+' '+b.y;
    }
    return path;
  }
  const viewport=chart.parentElement;
  function layout(){
    ticks=mobile.matches?original.map((_,i)=>30+i*46):original;
    labels.forEach((tick,i)=>tick.setAttribute('x',ticks[i]));
    chart.setAttribute('viewBox',mobile.matches?'0 -264 796 456':'0 -264 1572 492');
    points=series(counts);
    line.setAttribute('d',curve(points));
    $('.hour-average').setAttribute('d',curve(series(means))+' V'+baseline+' H'+ticks[0]+' Z');
    stops=hours.map(i=>({...points[i],mean:means[i]}));
    current=null;
    sync();
  }
  function positionTip(){
    if(!current)return;
    const width=tip.width.baseVal.value;
    let left=current.x-width/2;
    if(mobile.matches){
      const scale=796/chart.clientWidth;
      const start=viewport.scrollLeft*scale,end=start+viewport.clientWidth*scale;
      if(current.x<start||current.x>end)left=-width;
      else left=Math.max(start+6,Math.min(left,end-width-6));
    }
    tip.setAttribute('x',left);
  }
  const ease=t=>t*t*(3-2*t);
  const fade=160,hold=2000,move=580,depart=fade+hold,step=depart+move;
  const run=step*hours.length,rest=800;
  let frame,start,visible=false,current;
  function show(stop){
    if(current===stop)return;
    current=stop;
    const {hour,count,mean,x,y}=stop;
    period.textContent=hour+':00–'+hour+':59';
    today.textContent=count;
    average.textContent=mean;
    rate.textContent='+'+Math.round((count-mean)*100/mean)+'%';
    marker.setAttribute('transform','translate('+x+' '+y+')');
    positionTip();
    tip.setAttribute('y',y-tip.height.baseVal.value-20);
  }
  function draw(now){
    start??=now;
    const time=(now-start)%(run+rest);
    frame=requestAnimationFrame(draw);
    if(time>=run){
      cursor.style.opacity=marker.style.opacity=tip.style.opacity=0;
      return;
    }
    const index=Math.floor(time/step),local=time%step;
    const stop=stops[index],next=points[stop.hour-8+1];
    show(stop);
    const t=ease(Math.max(0,(local-depart)/move));
    const x=stop.x+(next.x-stop.x)*t;
    const y=stop.y+(next.y-stop.y)*ease(t);
    cursor.setAttribute('transform','translate('+(x+2)+' '+(y+2)+')');
    cursor.style.opacity=Math.min(1,time/fade,(run-time)/fade);
    marker.style.opacity=tip.style.opacity=ease(Math.max(0,Math.min(1,local/fade,(depart+fade+90-local)/fade)));
  }
  function sync(){
    cancelAnimationFrame(frame);
    start=null;
    if(reduced.matches){
      show(stops[2]);
      marker.style.opacity=tip.style.opacity=1;
      cursor.style.opacity=0;
    }else if(visible)frame=requestAnimationFrame(draw);
  }
  reduced.addEventListener('change',sync);
  viewport.addEventListener('scroll',positionTip);
  new ResizeObserver(positionTip).observe(viewport);
  mobile.addEventListener('change',layout);
  layout();
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()},{threshold:.5}).observe(viewport);
}
setupHourlyChart();

const statuses=[
  ['Ошибка','#ffdbd4','#e44526','#661f11','#ffcabf'],
  ['Долго ожидает','#ffe6cd','#e57303','#663301','#ffd9b3'],
  ['Ожидает','#fff6cc','#e5bf00','#665500','#fff2b3'],
  ['В работе','#ccfdd7','#00c22a','#006115','#b3fbc2'],
  ['Готов','#f5f6f6','#6e7374','#3f4142','#e2e4e4']
];
const types=['Доставка','Самовывоз','Бронь','Чат'];
const icons=['van','shopping-bag','calendar-clock','messages-square'];
const tag=i=>{
  const [label,bg,fg,night,bright]=statuses[i];
  return '<span class="tag" style="--bg:'+bg+';--fg:'+fg+';--night:'+night+';--bright:'+bright+'">'+label+'</span>';
};
const items=[
  ['Маргарита',2,325],['Пепперони',4,300],['4 сыра',1,500],
  ['Ветчина и сыр',1,600],['Жульен',1,580],['Кола 0,5',4,80]
];
const address='г. Москва, ул. Прибрежная, д. 222, кв. 585';
function anna(updated=false,status=1){
  const lines=updated?items:[items[0],items[1],['Кола 0,5',2,90]];
  return {id:1042,name:'Анна Веселова',type:0,status,lines,
    total:lines.reduce((sum,[,qty,cost])=>sum+qty*cost,0),
    summary:lines.map(([title,n])=>title.replace(' 0,5','')+' ×'+n)};
}
const names=['Алексей','Лидия','Вероника','Пётр','Игорь','Мария','Андрей','Денис','Елена','Ирина','Василий','Алиса','Марк','Егор','Дарья','Роман','Никита'];
const surnames=['Волков','Смирнов','Новиков','Котов','Мельников','Ершов','Зайцев','Громов','Рыбаков','Орлов'];
const dishes=[['Цезарь',520],['Фокачча',290],['Сицилия',680],['Латте',230],['Паста',540],['Крем-суп',410],['Ризотто',600],['Лимонад',280],['Капрезе',450]];
const messages=['Можно столик у окна?','Есть ли у вас детское меню?','До скольких работает кухня?','Можно добавить приборы?','Вы доставляете за город?','Есть тесто без глютена?'];
function neighbor(i,status){
  const type=[0,1,3,2,0,1,0,2,3][i%9],quantity=i%3+1;
  const dish=(i*5+Math.floor(i/9))%9;
  const [a,cost]=dishes[dish], [b,unit]=dishes[(dish+2+i%6)%9];
  const title=names[i%17];
  const name=i===1?'Константин Константинопольский':title+' '+surnames[(i%17+Math.floor(i/17))%surnames.length]+(/[ая]$/.test(title)?'а':'');
  let summary=[a+' ×'+quantity,b+' ×2'],total=quantity*cost+unit*2;
  if(type===2)summary=[(18+i%5)+':'+(i%2?'30':'00'),['2 гостя','3 гостя','4 гостя','5 гостей'][i%4]];
  if(type===3)summary=[messages[Math.floor(i/3)%messages.length]];
  return {id:1041-i,name,type,status,total,summary};
}
const attentionQueue=[
  {id:1041,name:'Алексей В.',type:0,status:0,total:3520,summary:['Пепперони ×2','Сицилия ×3','Кола ×2']},
  {id:1025,name:'Константин Константинопольский',type:1,status:0,total:2834,summary:['Цезарь ×2','Круассан шок ×2','Латте ×1','Капучино ×1']},
  anna(),
  {id:1039,name:'Маришка Илюхина',type:3,status:1,summary:[]},
  {id:1015,name:'Петр О.',type:1,status:1,total:800,summary:['Пепперони ×1']},
  {id:1008,name:'Игорь',type:0,status:2,total:4305,summary:['Крем-суп гриб ×1','Сицилия ×1','Американо ×2','Рёбрышки ×2']},
  {id:1003,name:'Юлия Бред',type:0,status:2,total:3650,summary:['Пепперони ×2','Маргарита ×1','Цезарь с креветкой ×1']},
  {id:1000,name:'Андрей Андреевич',type:1,status:2,total:4022,summary:['Пепперони ×2','Сицилия ×3','Кола ×2']}
];
const groups=[attentionQueue.filter(x=>x.id!==1042),
  ...[20,120].map((n,g)=>Array.from({length:n},(_,i)=>({...neighbor([7,27][g]+i,g+3),id:999-20*g-i})))];
function escapeText(value){
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function summaryChip(value){
  const [label,quantity]=escapeText(value).split(/\s+(?=×\d+$)/u);
  return '<span class="chip"><span class="chip-content"><span class="chip-text">'+label+'</span>'+
    (quantity?'<span class="chip-text">'+quantity+'</span>':'')+'</span></span>';
}
function card(data,selected=false,summary=true,button=false){
  const {name,type,status,id,total}=data;
  const el=document.createElement(button?'button':'div');
  el.className='card'+(selected?' selected':'');
  el.dataset.id=id;
  el.classList.toggle('overdue',status===1);
  if(button)el.setAttribute('aria-pressed',selected);
  let chips=data.summary;
  if(!button&&chips.length>3) chips=[...chips.slice(0,3),'+ ещё '+(chips.length-3)];
  el.innerHTML='<div><strong>'+name+'</strong>'+tag(status)+'</div><div><span><img src="assets/crm/'+icons[type]+'.svg" alt=""> '+types[type]+(type===3?'':' № '+id)+'</span>'+(type<2?money(total):'')+'</div>'+
    (summary&&chips.length?'<div class="chips">'+chips.map(summaryChip).join('')+'</div>':'');
  typography(el);
  return el;
}
function details(order){
  return '<b>Адрес доставки</b><div class="address"><img src="assets/crm/Icon16MapPin.svg" alt=""> '+address+'</div><b>Детали заказа</b>'+
  order.lines.map(([name,n,cost])=>'<div class="item"><span>'+n+' × '+name+'</span>'+money(n*cost)+'</div>').join('')+
  '<div class="item"><span>Доставка</span>Бесплатно</div><div class="item total">Итого <b>'+money(order.total)+'</b></div>';
}
const story=[
  ['Хочу 2 маргариты, 4 пепперони, 2 колы с доставкой на основной адрес','18:52'],
  ['Оформляю заказ № 1042. Уточните, пожалуйста, доставить по адресу '+address+'?','AI-ассистент · 18:53'],
  ['Да, адрес верный. А добавьте ещё 3 пиццы, нас будет больше. Только я не знаю, что выбрать, чтобы дети ели и взрослые.','18:54'],
  ['Для ответа на вопрос передаю заказ оператору','AI-ассистент · 18:54'],
  ['Здравствуйте, Анна! Предлагаю «4 сыра», «Ветчину и сыр» и «Жульен».','Оператор · 19:01'],
  ['Супер, добавьте их. И колы надо 4, а не 2.','19:02']
];
function bubble([text,time]){
  return '<div class="msg '+(time.includes('·')?'':'guest')+'">'+bind(text)+'<em>'+time+'</em></div>';
}
const stages=['Требует внимания','В работе','Завершённые'];
const colors=['#e44526','#00c22a','#181919'];
function tabMarkup(active){
  const counts=groups.map((g,i)=>g.length+Number(i===active));
  return counts.map((n,i)=>'<span style="--dot:'+colors[i]+'" aria-label="'+stages[i]+' '+n+'" '+(i===active?'aria-current="true"':'')+'>'+(i===active?stages[i]+' ':'')+'('+n+')</span>').join('');
}
const operatorControls='<div class="action back">Вернуть диалог</div><div tabindex="-1" class="strip active">Вы ведёте, AI-ассистент приостановлен · Ждёт ответа 6 минут</div>';
const cancelOrder='<div class="action cancel">Отменить заказ</div>';
const operatorCheckout='<button class="action send">Оформить заказ в&nbsp;iiko</button>'+
  '<div class="action share">Добавить в&nbsp;чат детали заказа</div>'+cancelOrder;
const kindField=$('#kind');
const state=$('#state'),summary=$('#summary'),statusField=$('#status');
const tagNames=['Red','Orange','Yellow','Green','Neutral'];
const cardTokens=[
  [['BG/Selectable card/Default/Default','#ffffff'],['Text & Icon/Primary/Defаult','#181919'],
   ['BG/Tag/Neutral','#f5f6f6'],['Text & Icon/Secondary/Default','#6e7374']],
  [['BG/Selectable card/Selected/Default','#2f3132'],['Text & Icon/Inverse/Pr/Default','#fafbfb'],
   ['BG/Tag/Neutral on black','#3f4142'],['Text & Icon/On black/Brand','#b3eefb']]
];
const cardHoverTokens=[
  ['BG/Selectable card/Default/Hover','#e6f9fe'],
  ['BG/Selectable card/Selected/Hover','#4e5253']
];
function describeCard(data,sample,hovered=false){
  const selected=sample.classList.contains('selected');
  const [surface,ink,chip,chipInk]=cardTokens[Number(selected)];
  const [status,bg,fg,night,bright]=statuses[data.status];
  const hue=tagNames[data.status];
  const label=selected?'On black/'+hue:(hue==='Neutral'?'Secondary':hue)+'/Default';
  const colors=[
    ['Фон карточки',...(hovered?cardHoverTokens[Number(selected)]:surface)],['Текст и иконки',...ink],
    ['Фон статуса','BG/Tag/'+hue+(selected?' on black':''),selected?night:bg],
    ['Текст статуса','Text & Icon/'+label,selected?bright:fg]
  ];
  const text=[
    ['Имя гостя','Body M','Medium','16 / 24',data.name],
    [data.type<2?'Тип, номер и сумма':data.type===2?'Тип и номер':'Тип заявки','Body S','Regular','16 / 24',sample.children[1].firstElementChild.textContent.trim()],
    ['Статус','Caption 2 M','Medium','12 / 12',status]
  ];
  if(summary.checked){
    colors.push(['Фон деталей',...chip],['Текст деталей',...chipInk]);
    text.push(['Детали заявки','Body 2 S','Regular','14 / 16',data.summary[0]]);
  }
  $('#type-spec').innerHTML=text.map(([role,style,weight,size,value],i)=>
    '<div class="kit-row"><div>'+role+'<small>'+style+' · '+weight+' · '+size+' px</small></div>'+
    '<span class="sample-text type-'+i+'">'+escapeText(value)+'</span></div>').join('');
  $('#color-spec').innerHTML=colors.map(([role,name,hex])=>
    '<div class="kit-row"><i aria-hidden="true" style="background:'+hex+'"></i><div>'+role+
    '<small>'+name.replaceAll('&','&amp;')+'</small></div><code>'+hex.toUpperCase()+'</code></div>').join('');
}
const summaries=[anna().summary,anna().summary,['19:30','4 гостя'],['Можно добавить ещё три пиццы?']];
const editor=$('#summary-editor'),form=$('#summary-form'),field=$('#summary-value');
const addItem=$('#add-summary'),list=$('#summary-list'),submit=form.querySelector('[type=submit]');
let editing=-1;
function closeEditor(){
  form.hidden=true;
  addItem.setAttribute('aria-expanded','false');
  editing=-1;
  field.value='';
}
function editItem(index){
  editing=index;
  field.value=index<0?'':summaries[kindField.value][index];
  submit.textContent=index<0?'Добавить':'Сохранить';
  submit.disabled=!field.value.trim();
  form.hidden=false;
  addItem.setAttribute('aria-expanded','true');
  field.focus();
  field.select();
}
function renderSummary(){
  closeEditor();
  editor.hidden=!summary.checked;
  const values=summaries[kindField.value];
  list.replaceChildren(...values.map((value,index)=>{
    const item=document.createElement('div'),edit=document.createElement('button');
    edit.textContent=value;
    edit.title='Изменить пункт';
    edit.setAttribute('aria-label','Изменить '+value);
    edit.onclick=()=>editItem(index);
    item.append(edit);
    if(values.length>1){
      const remove=document.createElement('button');
      remove.textContent='×';
      remove.setAttribute('aria-label','Удалить '+value);
      remove.onclick=()=>{
        values.splice(index,1);
        renderSummary();
        configure();
        list.children[Math.min(index,values.length-1)].firstChild.focus({preventScroll:true});
      };
      item.append(remove);
    }
    return item;
  }));
}
addItem.onclick=()=>editItem(-1);
field.oninput=()=>{submit.disabled=!field.value.trim()};
$('#cancel-summary').onclick=()=>{closeEditor();addItem.focus()};
form.onkeydown=e=>{if(e.key==='Escape')$('#cancel-summary').click()};
form.onsubmit=e=>{
  e.preventDefault();
  const value=bind(field.value.trim());
  if(!value)return;
  const values=summaries[kindField.value];
  if(editing<0)values.push(value);
  else values[editing]=value;
  renderSummary();
  configure();
  addItem.focus({preventScroll:true});
};
function configure(){
  const kind=+kindField.value;
  const data={...anna(),type:kind,status:+statusField.value};
  data.summary=summaries[kind];
  const sample=card(data,state.value==='Selected',summary.checked,true);
  function updateSurface(){
    sample.style.setProperty('--card-hover',cardHoverTokens[state.selectedIndex][1]);
    describeCard(data,sample,matchMedia('(hover:hover) and (pointer:fine)').matches&&sample.matches(':hover'));
  }
  sample.onmouseenter=sample.onmouseleave=updateSurface;
  sample.onclick=()=>{
    state.selectedIndex=1-state.selectedIndex;
    sample.classList.toggle('selected',state.selectedIndex===1);
    sample.setAttribute('aria-pressed',state.selectedIndex===1);
    updateSurface();
  };
  $('#example').replaceChildren(sample);
  updateSurface();
}
types.forEach((label,i)=>kindField.add(new Option(label,i)));
statuses.forEach(([label],i)=>statusField.add(new Option(label,i)));
statusField.value='1';
for(const el of [state,statusField])el.onchange=configure;
for(const el of [kindField,summary])el.onchange=()=>{renderSummary();configure()};
renderSummary();
configure();

function setupTour(){
  const tour=$('.tour'), trigger=$('.open-queue'), pause=$('#pauseTour');
  const frameBox=tour.parentElement;
  new ResizeObserver(([entry])=>{
    tour.style.transform='scale('+entry.contentRect.width/1920+')';
  }).observe(frameBox);
  const scene=$('#tour-screen').content.firstElementChild.cloneNode(true);
  typography(scene);
  scene.removeAttribute('id');
  scene.inert=true;
  scene.setAttribute('aria-hidden','true');
  scene.querySelectorAll('[id]').forEach(node=>{
    node.classList.add('tour-'+node.id);
    node.removeAttribute('id');
  });
  const focusCard=document.createElement('div');
  focusCard.className='attention-zoom';
  focusCard.setAttribute('aria-hidden','true');
  tour.prepend(focusCard);
  tour.append(scene);
  const find=s=>scene.querySelector(s);
  const localControls=find('.tour-controls'),localCheckout=find('.tour-checkout');
  const history=find('.tour-history');
  const idleControls='<button class="action tour-take"><img src="assets/crm/take.svg" alt="">Взять диалог</button><div class="strip">Клиент ожидает ответа оператора 6 минут</div>';
  const idleCheckout='<div class="locked"><img src="assets/crm/warning.svg" alt=""><span>Для&nbsp;управления нажмите кнопку «Взять&nbsp;диалог» в&nbsp;чате</span></div>';
  const dots=document.createElement('div');
  dots.className='dots';
  dots.innerHTML='<svg viewBox="0 0 30 10" aria-hidden="true"><circle cx="5" cy="5" r="3"/><circle cx="15" cy="5" r="3"/><circle cx="25" cy="5" r="3"/></svg>';
  const draft=document.createElement('span');
  draft.className='draft';
  draft.dataset.placeholder=find('.input').firstChild.textContent;
  find('.input').firstChild.replaceWith(draft);
  const answer=story[4][0];
  const updatedOrder=anna(true,3);
  const total=money(updatedOrder.total);
  const messages=[...story,
    ['Заказ № 1042\n'+updatedOrder.lines.map(([name,qty])=>name+' ×'+qty).join(', ')+
      '\nИтого '+total+'. Всё верно?','Оператор · 19:03'],
    ['Да, всё верно. Спасибо!','19:04']];
  let queueState='',messageCount=0,targetSelector='.tour-take';
  function renderOrder(stage,updated){
    const active=stage!==0,done=stage===2;
    const order=anna(updated,[1,3,4][stage]);
    find('.details').innerHTML=details(order);
    find('.tour-badge').textContent=active?'7':'8';
    find('.tour-tabs').innerHTML=tabMarkup(stage);
    const list=active?[order,...groups[stage]]:attentionQueue;
    let pulseIndex=0;
    find('.tour-rows').replaceChildren(...list.map(data=>{
      const row=card(data,data.id===1042);
      if(data.status===1)row.style.setProperty('--pulse-index',pulseIndex++);
      return row;
    }));
    localControls.innerHTML=done?'<div class="order-success"><img src="assets/crm/order-check.svg" alt="">Заказ № 1042 оформлен <span>·</span> '+total+'</div>':active?operatorControls:idleControls;
    localCheckout.innerHTML=done?cancelOrder:active?operatorCheckout:idleCheckout;
    draft.textContent='';
  }
  let lifted;
  function locate(){
    const target=find(targetSelector)||find('.submit-icon');
    const rect=target.getBoundingClientRect(),box=tour.getBoundingClientRect();
    const ratio=tour.offsetWidth/box.width;
    if(lifted){
      const row=find('.tour-rows .selected').getBoundingClientRect();
      Object.assign(lifted.style,{left:(row.left-box.left)*ratio+'px',top:(row.top-box.top)*ratio+'px',width:row.width*ratio+'px'});
    }
    if(find('.tour-take')||targetSelector!=='.submit-icon'){
      const origin=targetSelector==='.share'?find('.submit-icon'):targetSelector==='.send'?find('.share'):target;
      const from=origin.getBoundingClientRect();
      tour.style.setProperty('--from-x',(from.left-box.left+from.width*.6)*ratio+'px');
      tour.style.setProperty('--from-y',(from.top-box.top+from.height*.5)*ratio+'px');
    }
    for(const [key,value] of Object.entries({x:rect.left-box.left,y:rect.top-box.top,w:rect.width,h:rect.height})){
      tour.style.setProperty('--take-'+key,value*ratio+'px');
    }
  }
  new ResizeObserver(locate).observe(tour);
  document.fonts.ready.then(locate);
  let paused=reduced.matches,visible=false,index=0,elapsed=0,last=0,frame;
  const phases=[
    ['start',850],['attention',1600],['aim',340],['hover',350],['press',200],
    ['waiting',350],['pulse',1000],
    ['move',380],['over',330],['down',180],['taken',1050],['typing',4000],
    ['sendAim',320],['sendHover',300],['sendPress',200],['sent',950],['replying',1400],
    ['requested',1800],['updated',1600],['shareAim',420],['shareHover',350],['sharePress',200],
    ['shared',2000],['confirming',1300],['confirmed',1300],
    ['orderAim',340],['orderHover',350],['orderPress',200],['sending',550],['complete',3200]
  ];
  const at=name=>phases.findIndex(([key])=>key===name);
  const flowSteps=document.querySelectorAll('.order-flow li');
  function show(next){
    index=next;
    elapsed=0;
    const phase=phases[index][0],open=index>=at('waiting'),active=index>=at('taken'),sent=index>=at('sent');
    const done=phase==='complete',updated=index>=at('updated'),shared=index>=at('shared');
    const currentStep=index>=at('orderAim')?4:index>=at('requested')?3:active?2:open?1:0;
    flowSteps.forEach((item,i)=>{
      if(!mobile.matches&&i===currentStep)item.setAttribute('aria-current','step');
      else item.removeAttribute('aria-current');
    });
    tour.className='tour crm '+phase;
    tour.classList.toggle('open',open);
    tour.classList.toggle('composing',index>=at('typing')&&!sent);
    tour.classList.toggle('guest-typing',phase==='replying'||phase==='confirming');
    tour.classList.toggle('stopped',paused||!visible||document.hidden);
    const stage=done?2:active?1:0;
    const key=stage+'-'+updated;
    if(queueState!==key){
      renderOrder(stage,updated);
      queueState=key;
    }
    const count=index>=at('confirmed')?8:shared?7:currentStep>=3?6:sent?5:4;
    if(messageCount!==count){
      history.innerHTML='<div class="date">Сегодня, 18:52</div>'+messages.slice(0,count).map(bubble).join('');
      history.append(dots);
      messageCount=count;
    }
    targetSelector=done?'.submit-icon':shared?'.send':sent?'.share':active?'.submit-icon':'.tour-take';
    lifted?.remove();
    lifted=null;
    if(phase==='taken'){
      lifted=find('.tour-rows .selected').cloneNode(true);
      lifted.classList.add('lifted');
      lifted.setAttribute('aria-hidden','true');
      tour.append(lifted);
    }
    if(sent&&!done){
      draft.textContent='';
      find('.strip').textContent='Вы ведёте, AI-ассистент приостановлен';
      if(phase==='sending')find('.send').textContent='Отправляем…';
    }else if(!sent&&index>=at('typing')&&(phase!=='typing'||paused||reduced.matches)){
      draft.textContent=answer;
    }
    if(open){
      find('.tour-log').scrollTop=find('.tour-log').scrollHeight;
      locate();
    }
    trigger.setAttribute('aria-expanded',open);
    trigger.setAttribute('aria-label',done?'Вернуться на дашборд':shared?'Оформить заказ в iiko':sent?'Добавить в чат детали заказа':active?'Отправить сообщение Анне':open?'Взять диалог с Анной':'3 заявки ждут оператора. Открыть самый долгий диалог');
    $('#sceneLabel').textContent=done?'Заказ № 1042 оформлен · '+total:
      phase==='sending'?'Отправляем заказ в iiko':index>=at('confirmed')?'Анна подтвердила заказ':
      tour.classList.contains('guest-typing')?'Анна печатает ответ':shared?'Детали заказа отправлены Анне':
      updated?'Оператор обновил заказ · '+total:phase==='requested'?'Анна уточняет количество напитков':
      sent?'Сообщение отправлено':phase==='taken'?'Анна Веселова · '+stages[1]:active?'Оператор печатает ответ':open?'Анна Веселова · Ждёт ответа 6 минут':'Три гостя ждут оператора';
  }
  function tick(now){
    elapsed+=last?Math.min(100,now-last):0;
    last=now;
    if(elapsed>=phases[index][1])show((index+1)%phases.length);
    if(phases[index][0]==='typing'&&!reduced.matches){
      const count=Math.min(answer.length,Math.max(0,Math.floor((elapsed-400)/48)));
      if(count!==draft.textContent.length)draft.textContent=answer.slice(0,count);
    }
    frame=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(frame);
    last=0;
    const running=visible&&!paused&&!document.hidden;
    tour.classList.toggle('stopped',!running);
    pause.textContent=paused?'Воспроизвести':'Пауза';
    if(running)frame=requestAnimationFrame(tick);
  }
  trigger.onclick=()=>{
    const instant=paused||reduced.matches;
    if(index>=at('complete'))show(0);
    else if(index>=at('confirmed'))show(at(instant?'complete':'orderPress'));
    else if(index>=at('shared'))show(at('confirmed'));
    else if(index>=at('updated'))show(at(instant?'shared':'sharePress'));
    else if(index>=at('sent'))show(at('updated'));
    else if(index===at('taken'))show(at('typing'));
    else if(index>=at('typing'))show(at(instant?'requested':'sendPress'));
    else if(index>=at('waiting'))show(at(instant?'typing':'down'));
    else show(at(instant?'waiting':'press'));
  };
  pause.onclick=()=>{paused=!paused;schedule()};
  reduced.addEventListener('change',()=>{paused=reduced.matches;show(0);schedule()});
  document.addEventListener('visibilitychange',schedule);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(!visible&&!paused)show(0);
    else schedule();
  },{threshold:0.35}).observe(tour);
  show(0);
  schedule();
}
setupTour();

function setupViewer(){
  const viewer=$('.viewer'),content=$('.zoom-content'),enlarged=content.querySelector('img');
  const [minus,reset,plus,closeButton]=viewer.querySelectorAll('button');
  const frame=$('.tour-frame'),slot=document.createElement('div');
  slot.className='tour-frame';
  const fingers=new Map();
  let zoom=1,panX=0,panY=0,lastTap=0,live=false;
  function open(image){
    live=!image;
    enlarged.hidden=live;
    if(live){
      frame.replaceWith(slot);
      frame.inert=true;
      content.append(frame);
    }else{
      enlarged.src=image.src;
      enlarged.alt=image.alt;
    }
    lastTap=0;
    viewer.showModal();
    fitWork();
  }
  viewer.onclose=()=>{
    fingers.clear();
    if(live){
      slot.replaceWith(frame);
      frame.inert=false;
      live=false;
    }
  };
  viewer.onwheel=e=>{
    e.preventDefault();
    zoomAt(zoom*Math.exp(-e.deltaY*.002),e.clientX-innerWidth/2,e.clientY-innerHeight/2);
  };
  for(const image of document.querySelectorAll('.dashboard img,.case-screen')){
    image.tabIndex=0;
    image.setAttribute('role','button');
    image.setAttribute('aria-label','Увеличить макет. '+image.alt);
    image.onclick=()=>open(image);
    image.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();open(image)}
    };
  }
  $('.prototype-link').onclick=()=>open($('#prototype'));
  $('#expandTour').onclick=()=>open();
  frame.onclick=e=>{if(!e.target.closest('button'))open()};
  function fitWork() {
    zoom = 1;
    panX = panY = 0;
    paintWork();
  }
  function paintWork() {
    const w = viewer.clientWidth, h = viewer.clientHeight;
    const aspect = live ? 16/9 : enlarged.naturalWidth / enlarged.naturalHeight || 1;
    const limit = (v, size) => Math.sign(v) * Math.min(Math.abs(v), Math.max(0, size / 2));
    panX = limit(panX, Math.min(w, h * aspect) * zoom - w);
    panY = limit(panY, Math.min(h, w / aspect) * zoom - h);
    content.style.transform = 'translate(' + panX + 'px,' + panY + 'px) scale(' + zoom + ')';
    reset.textContent = Math.round(zoom * 100) + '%';
  }
  function zoomAt(value, x = 0, y = 0) {
    const level = Math.min(10, Math.max(1, value));
    panX = x + (panX - x) * level / zoom;
    panY = y + (panY - y) * level / zoom;
    zoom = level;
    paintWork();
  }
  minus.onclick = () => zoomAt(zoom / 1.6);
  plus.onclick = () => zoomAt(zoom * 1.6);
  reset.onclick = fitWork;
  closeButton.onclick = () => viewer.close();

  addEventListener('resize', () => { if (viewer.open) paintWork(); });

  function gesture() {
    const [a, b = a] = fingers.values();
    return { x:(a.x + b.x - viewer.clientWidth) / 2,
      y:(a.y + b.y - viewer.clientHeight) / 2,
      span:Math.hypot(a.x - b.x, a.y - b.y) };
  }
  viewer.onpointerdown = e => {
    if (e.target.closest('.tools') || fingers.size >= 2) return;
    viewer.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x:e.clientX, y:e.clientY, moved:false });
    if (fingers.size === 2) for (const point of fingers.values()) point.moved = true;
  };
  viewer.onpointermove = e => {
    const point = fingers.get(e.pointerId);
    if (!point) return;
    const before = gesture();
    if (Math.hypot(point.x - e.clientX, point.y - e.clientY) > 1) point.moved = true;
    point.x = e.clientX;
    point.y = e.clientY;
    const after = gesture();
    panX += after.x - before.x;
    panY += after.y - before.y;
    zoomAt(before.span ? zoom * after.span / before.span : zoom, after.x, after.y);
  };
  viewer.onpointercancel = e => fingers.delete(e.pointerId);
  viewer.onpointerup = e => {
    const point = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (!point || point.moved) return;
    if (e.timeStamp - lastTap < 320 && lastTap) {
      zoomAt(zoom > 1 ? 1 : 3, e.clientX - viewer.clientWidth / 2, e.clientY - viewer.clientHeight / 2);
      lastTap = 0;
    } else lastTap = e.timeStamp;
  };
}
setupViewer();
