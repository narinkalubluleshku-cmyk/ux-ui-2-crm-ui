function setupViewer(){
  const viewer=$('.viewer'),content=$('.zoom-content'),enlarged=content.querySelector('img');
  const viewportArea = viewer.querySelector('.viewer-stage');
  const [minus,reset,plus,closeButton]=viewer.querySelectorAll('button');
  const frame=$('.tour-frame'),slot=document.createElement('div');
  slot.className='tour-frame';
  const fingers=new Map();
  let zoom=1,panX=0,panY=0,lastTap=0,live=false;
  let diagram;
  function open(image){
    live=!image;
    diagram=image?.matches('svg') ? image.cloneNode(true) : null;
    enlarged.hidden=live || !!diagram;
    if(diagram){
      diagram.removeAttribute('tabindex');
      diagram.setAttribute('role','img');
      content.append(diagram);
    }else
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
    diagram?.remove();
    diagram=null;
    fingers.clear();
    if(live){
      slot.replaceWith(frame);
      frame.inert=false;
      live=false;
    }
  };
  viewer.onwheel=e=>{
    e.preventDefault();
    zoomAt(zoom*Math.exp(-e.deltaY*.002),e.clientX-viewportArea.clientWidth/2,e.clientY-viewportArea.clientHeight/2);
  };
  for(const image of document.querySelectorAll('.dashboard img,.case-screen')){
    image.tabIndex=0;
    image.setAttribute('role','button');
    image.setAttribute('aria-label','Увеличить макет. '+(image.alt || image.getAttribute('aria-label')));
    image.onclick=()=>open(image);
    image.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();open(image)}
    };
  }
  $('.prototype-link')?.addEventListener('click',()=>open($('#prototype')));
  $('#expandTour').onclick=()=>open();
  frame.onclick=e=>{if(!e.target.closest('button'))open()};
  function fitWork() {
    zoom = 1;
    panX = panY = 0;
    paintWork();
  }
  function paintWork() {
    const w = viewportArea.clientWidth, h = viewportArea.clientHeight;
    const bounds=diagram?.viewBox.baseVal;
    const aspect = bounds ? bounds.width/bounds.height : live ? frame.clientWidth/frame.clientHeight : enlarged.naturalWidth / enlarged.naturalHeight || 1;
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
    return { x:(a.x + b.x - viewportArea.clientWidth) / 2,
      y:(a.y + b.y - viewportArea.clientHeight) / 2,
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
      zoomAt(zoom > 1 ? 1 : 3, e.clientX - viewportArea.clientWidth / 2, e.clientY - viewportArea.clientHeight / 2);
      lastTap = 0;
    } else lastTap = e.timeStamp;
  };
}
setupViewer();
