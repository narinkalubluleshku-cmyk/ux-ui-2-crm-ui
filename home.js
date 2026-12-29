const stage = document.querySelector('main');
const intro = document.querySelector('.intro');
const bar = document.querySelector('aside');
const gallery = document.querySelector('.gallery');
const caption = document.querySelector('.caption');
const caseLink = document.querySelector('.case-link');
const output = document.querySelector('output');
const cards = [...gallery.querySelectorAll('img')];
const laptop = matchMedia("(min-width:960px) and (width < 1920px) and (aspect-ratio > 5/4)");
const compact = matchMedia('(max-aspect-ratio: 5/4), (max-width: 959px)');
let start, scale, bottom, distance, center, offsets, active = -1, timer;

// Tie feedback to the actual press, even when a touch opens another app.
let pressedControl;
function releaseControl() {
  pressedControl?.classList.remove('is-pressed');
  pressedControl = null;
}
function pressControl(target) {
  releaseControl();
  pressedControl = target.closest('a, button');
  pressedControl?.classList.add('is-pressed');
}
document.addEventListener('pointerdown', event => {
  document.documentElement.classList.toggle('touch-input', event.pointerType !== 'mouse');
  if (event.isPrimary && event.button === 0) pressControl(event.target);
  else releaseControl();
}, true);
document.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse') document.documentElement.classList.remove('touch-input');
  if (!pressedControl) return;
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  if (!pressedControl.contains(hit)) releaseControl();
}, true);
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') pressControl(event.target);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'touchend',
  'touchcancel', 'keyup', 'focusout', 'visibilitychange', 'contextmenu', 'scroll']) {
  document.addEventListener(type, releaseControl, { capture:true, passive:true });
}
for (const type of ['blur', 'pagehide', 'pageshow']) addEventListener(type, releaseControl);

document.querySelectorAll('nav a').forEach((link, i) => {
  const icon = link.cloneNode(false);
  icon.classList.remove('filled-button');
  icon.setAttribute('aria-label', link.textContent);
  const glyph = document.querySelector('#contact-icons').content.children[i];
  icon.append(glyph.cloneNode(true));
  bar.append(icon);
  if (i !== 1) return;
  for (const target of [icon, link]) {
    target.onclick = async event => {
      event.preventDefault();
      const email = link.href.slice(7);
      try {
        await navigator.clipboard.writeText(email);
        output.value = 'Почта скопирована';
      } catch {
        output.value = email;
      }
      clearTimeout(timer);
      timer = setTimeout(() => output.value = '', 2500);
    };
  }
});
const avatar = bar.firstElementChild;
const contacts = [...bar.children].slice(1);
let fadeStart, fadeEnd, dx, dy, ratio;
avatar.onclick = event => {
  event.preventDefault();
  if (!wall.hidden) {
    finale.hidden = true;
    showWall(false);
  }
  scrollTo(0, 0);
  syncScroll();
  document.querySelector('nav a').focus({preventScroll:true});
};

// Keep native wrapping and justification. Only move the ink of each line's
// first word, without changing its layout width or the size of the hit area.
const description = intro.querySelector('p');
const words = [];
const walker = document.createTreeWalker(description, NodeFilter.SHOW_TEXT);
const nodes = [];
while (walker.nextNode()) nodes.push(walker.currentNode);
for (const node of nodes) {
  const fragment = document.createDocumentFragment();
  for (const token of node.data.split(/( +)/)) {
    if (!token || token.startsWith(' ')) {
      fragment.append(token);
      continue;
    }
    const word = document.createElement('span');
    word.textContent = token;
    fragment.append(word);
    words.push(word);
  }
  node.replaceWith(fragment);
}

const ink = document.createElement('canvas').getContext('2d');
function alignInk(block, parts) {
  const style = getComputedStyle(block);
  const em = parseFloat(style.fontSize);
  ink.font = style.fontWeight + ' 256px ' + style.fontFamily;
  let previousTop;
  const shifts = parts.map(part => {
    const top = part.offsetTop;
    const first = top !== previousTop;
    previousTop = top;
    if (!first) return 0;
    return ink.measureText(part.textContent[0]).actualBoundingBoxLeft * em / 256;
  });
  parts.forEach((part, i) => part.style.setProperty('--ink-offset', shifts[i] + 'px'));
}

function measure() {
  if (!wall.hidden) layoutWall();
  const previous = stops && [0, ...stops, stops.at(-1) + exitDistance()];
  const oldWidth = center * 2;
  center = stage.clientWidth / 2;
  const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 32;
  const gutter = Math.max(0, center - 960);
  start = compact.matches ? center * 2 : laptop.matches ? center * 1.104 : gutter + 1060 * unit;
  scale = compact.matches ? .75 : (intro.offsetHeight - intro.querySelector('p').offsetTop) / gallery.offsetHeight;
  bottom = compact.matches ? 0 : (intro.offsetHeight - gallery.offsetHeight) / 2;
  heights = cards.map(card => parseFloat(getComputedStyle(card).height));
  caseLink.style.setProperty('--mockup-height', heights[active===1?1:0] + 'px');
  stageHeight = stage.clientHeight;
  const canvasWidth = Math.round(center * 2 * density());
  const canvasHeight = Math.round(stageHeight * density());
  if (flow.width !== canvasWidth) flow.width = canvasWidth;
  if (flow.height !== canvasHeight) flow.height = canvasHeight;
  scale = Math.min(1, scale);
  gap = parseFloat(getComputedStyle(gallery).columnGap);
  widths = cards.map(card => card.offsetWidth);
  offsets = cards.map(card => card.offsetLeft);
  distance = Math.round(start - center + widths[0] * scale / 2);
  stops = [distance];
  for (let i = 1; i < cards.length; i++) {
    const stride = gap + (widths[i-1] + widths[i]) * (1 + scale) / 4;
    stops.push(Math.round(stops[i-1] + stride));
  }
  document.body.style.height = stage.clientHeight + stops.at(-1) + exitDistance() + 'px';
  intro.style.transform = avatar.style.transform = "none";
  const title = intro.querySelector("h1");
  alignInk(title, [title]);
  alignInk(description, words);
  for (const link of intro.querySelectorAll('nav a:not(:last-child)')) alignInk(link, [link]);
  if (!finale.hidden) alignInk(finale, [...finale.querySelectorAll('span')]);
  const name = title.getBoundingClientRect();
  const target = avatar.firstElementChild.getBoundingClientRect();
  reader.style.setProperty('--avatar-top', target.top + 'px');
  const text = intro.querySelector("p").getBoundingClientRect();
  fadeStart = text.left - stage.getBoundingClientRect().left - gutter;
  fadeEnd = fadeStart + text.width / 2;
  const bounds = stage.getBoundingClientRect();
  if (compact.matches) caption.style.setProperty("--intro-top", (text.top + parseFloat(getComputedStyle(description).paddingTop) - bounds.top) + "px");
  iconPoints = contacts.map(link => {
    const rect = link.getBoundingClientRect();
    return { x:rect.left + rect.width / 2 - bounds.left, y:rect.top + rect.height / 2 - bounds.top };
  });
  // The trimmed heading spans the cap height down to the baseline.
  const pixel = window.devicePixelRatio || 1;
  const metrics = document.createElement("canvas").getContext("2d");
  const style = getComputedStyle(title);
  metrics.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
  const cap = metrics.measureText("М").actualBoundingBoxAscent || name.height;
  const capHeight = Math.round(cap * pixel) / pixel;
  // Keep the top edge and extend the portrait 2px below the baseline.
  const diameter = capHeight + 2;
  dx = name.right + parseFloat(style.columnGap) - target.left;
  dy = Math.round(name.bottom * pixel) / pixel - capHeight - target.top;
  if (compact.matches) {
    dx += (diameter - target.width) / 2;
    dy += (diameter - target.height) / 2;
  }
  ratio = diameter / target.width;
  if (previous && oldWidth !== center * 2 && (compact.matches || oldWidth < 960)) {
    const i = previous.findLastIndex(y => y <= visualScroll);
    const positions = [0, ...stops, stops.at(-1) + exitDistance()];
    const fraction = (visualScroll - previous[i]) / (previous[i+1] - previous[i] || 1);
    scrollTo(0, positions[i] + fraction * (positions[i+1] - positions[i] || 0));
    syncScroll();
    return;
  }
  render();
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let marquee;
function burst(event) {
  const link = event.target.closest('a');
  if (!link || reducedMotion.matches || event.button !== 0) return;
  const rect = link.getBoundingClientRect();
  const origin = document.createElement('div');
  origin.className = 'burst';
  origin.setAttribute('aria-hidden', 'true');
  origin.style.left = (event.detail ? event.clientX : rect.left + rect.width / 2) + 'px';
  origin.style.top = (event.detail ? event.clientY : rect.top + rect.height / 2) + 'px';
  document.body.append(origin);

  const random = (low, high) => low + Math.random() * (high - low);
  const flights = [];
  for (let i = 0; i < 22; i++) {
    const piece = document.createElement('i');
    piece.className = i % 4 === 0 ? 'spark' : 'foil';
    piece.style.color = i % 3 ? 'var(--gold)' : 'var(--silver)';
    origin.append(piece);
    const angle = (i + random(-.35, .35)) * Math.PI * 2 / 22;
    const speed = random(52, 126);
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed * .74 - 56;
    const spin = random(-460, 460);
    const size = random(.65, 1.25);
    const frames = Array.from({length:25}, (_, j) => {
      const t = j / 24;
      const travel = 1 - (1 - t) ** 4;
      const x = dx * travel;
      const y = dy * travel + 118 * t * t;
      const glint = Math.abs(Math.cos(i + t * 11));
      const scale = size * Math.min(1, t * 14, (1 - t) * 4);
      const flip = i % 4 ? .2 + .8 * glint : 1;
      return {
        transform:'translate(' + x + 'px,' + y + 'px) rotate(' + spin * t + 'deg) scale(' + scale * flip + ',' + scale + ')',
        opacity:(.55 + .45 * glint) * Math.min(1, (1 - t) * 3)
      };
    });
    flights.push(piece.animate(frames, { duration:random(680, 1050), fill:'both' }).finished);
  }
  Promise.allSettled(flights).then(() => origin.remove());
}

// Capture before the avatar returns to the top or a link opens another tab.
document.addEventListener('click', burst, true);

function fitCaption() {
  marquee?.cancel();
  caption.scrollLeft = 0;
  const line = caption.firstElementChild;
  const light = caption.querySelector('.caption-light');
  if (light) {
    light.firstChild.getAnimations().forEach(animation => animation.cancel());
    light.firstChild.style.transform = '';
  }
  if (!line || reducedMotion.matches) return;
  const overflow = line.offsetWidth - caption.clientWidth;
  if (overflow <= 0) return;

  const pause = 1600;
  const fade = 300;
  const duration = Math.max(1000, overflow / 32 * 1000) + 2 * (pause + fade);
  const end = 'translateX(' + -overflow + 'px)';
  const frames = [
    { transform:'none', opacity:0 },
    { transform:'none', opacity:1, offset:fade / duration },
    { transform:'none', opacity:1, offset:(fade + pause) / duration },
    { transform:end, opacity:1, offset:1 - (fade + pause) / duration },
    { transform:end, opacity:1, offset:1 - fade / duration },
    { transform:end, opacity:0 }
  ];
  const timing = { duration, iterations:Infinity };
  marquee = line.animate(frames, timing);
  light.firstChild.animate(frames, timing);
}
reducedMotion.addEventListener('change', fitCaption);
new ResizeObserver(fitCaption).observe(caption);

let widths, stops, gap, heights, stageHeight;
const flow = document.createElement('canvas');
flow.className = 'flow';
flow.setAttribute('aria-hidden', 'true');
gallery.after(flow);
const brush = flow.getContext('2d');
// Limit the moving canvas to a 4K pixel budget on high-density monitors.
const density = () => Math.min(compact.matches ? 3 : 2, window.devicePixelRatio,
  8192 / (2 * center), Math.sqrt(3840 * 2160 / (2 * center * stageHeight)));
reducedMotion.addEventListener('change', syncScroll);
cards.forEach(card => card.addEventListener('load', () => {
  samples.delete(card);
  render();
}));

function smooth(value) {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}

// Sample each image once, avoiding pixel reads from the animated canvas on scroll.
let iconPoints;
const samples = new WeakMap();
function lightAt(card, u, v) {
  if (!card.naturalWidth || v < 0 || v >= 1) return false;
  if (!samples.has(card)) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 54;
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(card, 0, 0, 96, 54);
    try {
      samples.set(card, context.getImageData(0, 0, 96, 54).data);
    } catch {
      samples.set(card, null);
    }
  }
  const pixels = samples.get(card);
  if (!pixels) return false;
  const i = 4 * (Math.floor(v * 54) * 96 + Math.floor(u * 96));
  return .213 * pixels[i] + .715 * pixels[i+1] + .072 * pixels[i+2] > 145;
}

function flowFocus(u, phase, entering) {
  const softness = .24;
  const inward = entering ? u : 1 - u;
  return smooth(((1 + 2 * softness) * phase - inward) / (2 * softness));
}

// Sweep a soft expansion front from the inward edge to the outward edge.
// The same curve runs in reverse on exit, mirrored around the viewport center.
function drawFlow(card, fullHeight, left, width, phase, entering, ratio) {
  const x0 = Math.round(left * ratio);
  const span = Math.round(width * ratio);
  const end = Math.min(flow.width, x0 + span);
  const base = (stageHeight + fullHeight) / 2;
  const sourceStep = card.naturalWidth / span;
  // The straight portions share one transform. Slice only the curved band.
  const front = 1.48 * phase;
  const bandStart = Math.floor(x0 + span * (entering ? front - .48 : 1 - front));
  const bandEnd = Math.ceil(x0 + span * (entering ? front : 1.48 - front));
  for (let x = Math.max(0, x0); x < end;) {
    const stop = x < bandStart ? Math.min(end, bandStart) : x >= bandEnd ? end : x + 1;
    const run = stop - x;
    const u = (x - x0 + .5) / span;
    const focus = flowFocus(u, phase, entering);
    const height = fullHeight * (scale + (1 - scale) * focus);
    const y = base + bottom * (1 - focus) - height;
    brush.drawImage(card, (x - x0) * sourceStep, 0, run * sourceStep, card.naturalHeight,
      x, y * ratio, run, height * ratio);
    x = stop;
  }
}

const finale = document.querySelector('.finale');
const wall = document.querySelector('.photo-wall');
const board = wall.querySelector('.photo-board');

const slate = board.querySelector('.chalkboard');
const chalk = slate.querySelector('.chalk');
const undoChalk = slate.querySelector('.undo');
const paper = slate.querySelector('canvas');
const pen = paper.getContext('2d');
const chalkKey = 'portfolio-chalk-v1';
let strokes = [], corrections = 3, drawingPointer = null;
function setDrawing(active) {
  if (slate.classList.contains('drawing') === active) return;
  if (!active) finishStroke();
  slate.classList.toggle('drawing', active);
  chalk.setAttribute('aria-pressed', String(active));
  chalk.lastElementChild.textContent = active ? 'Положить мелок' : 'Взять мелок';
  undoChalk.hidden = !active;
  if (active) layoutWall();
}
function updateChalk() {
  undoChalk.disabled = !corrections || !strokes.length;
  undoChalk.firstElementChild.textContent = corrections;
}
function saveChalk() {
  updateChalk();
  if (location.protocol === 'file:') return;
  try { localStorage.setItem(chalkKey, JSON.stringify({strokes,corrections})); }
  catch { /* Drawing still works when storage is disabled. */ }
}
// Stamp grains at a fixed distance so slow strokes and fast swipes have the same texture.
function chalkLine([x,y], [u,v]) {
  const count = Math.max(1, Math.ceil(Math.hypot(u-x,v-y)/2));
  pen.fillStyle = '#ffc1d3';
  for (let i=1; i<=count; i++) {
    const a=x+(u-x)*i/count, b=y+(v-y)*i/count;
    pen.globalAlpha=.46;
    pen.beginPath();
    pen.arc(a,b,3.8,0,Math.PI*2);
    pen.fill();
    for(let j=0;j<20;j++){
      pen.globalAlpha=Math.random()*.8;
      pen.fillRect(a+Math.random()*12-6,b+Math.random()*12-6,1.6,1.6);
    }
  }
}
// Keep the original 1200 × 840 drawing centered as the board expands.
function resizePaper(width) {
  width = Math.ceil(width);
  if (paper.width === width) return;
  paper.width = width;
  redrawChalk();
}
function redrawChalk() {
  pen.resetTransform();
  pen.clearRect(0,0,paper.width,paper.height);
  let radius = 600;
  for(const path of strokes) for(const [x] of path) radius = Math.max(radius,Math.abs(x-600));
  const scale = Math.min(1,paper.width/(2*radius));
  pen.translate(paper.width/2,420);
  pen.scale(scale,scale);
  pen.translate(-600,-420);
  for(const path of strokes) path.forEach((point,i)=>chalkLine(path[i-1] || point,point));
}
function drawPoint(e) {
  const r=paper.getBoundingClientRect();
  const pos=pen.getTransform().inverse().transformPoint({
    x:(e.clientX-r.left)*paper.width/r.width, y:(e.clientY-r.top)*paper.height/r.height
  });
  const point=[Math.round(pos.x),Math.round(pos.y)];
  const path=strokes.at(-1), prev=path.at(-1);
  if(prev && prev[0]===point[0] && prev[1]===point[1]) return;
  chalkLine(prev || point,point);
  path.push(point);
}
function finishStroke() {
  if(drawingPointer===null) return;
  drawingPointer=null;
  saveChalk();
}
chalk.onclick=()=>setDrawing(!slate.classList.contains('drawing'));
// A touch drag can suppress the next synthetic click on mobile.
undoChalk.onpointerup=e=>{
  if(e.pointerType==='touch' && e.isPrimary && undoChalk.contains(document.elementFromPoint(e.clientX,e.clientY))) undoStroke();
};
undoChalk.onclick=e=>{
  if(e.pointerType!=='touch' && !e.sourceCapabilities?.firesTouchEvents) undoStroke();
};
function undoStroke(){
  if(!corrections || !strokes.length || drawingPointer!==null) return;
  strokes.pop();
  corrections--;
  redrawChalk();
  saveChalk();
}
paper.onpointerdown=e=>{
  if(!slate.classList.contains('drawing') || !e.isPrimary || e.button!==0) return;
  paper.setPointerCapture(e.pointerId);
  drawingPointer=e.pointerId;
  strokes.push([]);
  drawPoint(e);
};
paper.onpointermove=e=>{
  if(e.pointerId===drawingPointer) drawPoint(e);
};
paper.onlostpointercapture=finishStroke;
if (!slate.hidden) try {
  if (location.protocol === 'file:') localStorage.removeItem(chalkKey);
  const saved=JSON.parse(localStorage.getItem(chalkKey));
  if(saved) {
    strokes=saved.strokes;
    corrections=saved.corrections;
    redrawChalk();
  }
} catch { strokes=[]; corrections=3; }
updateChalk();

const photos = [...board.querySelectorAll('img')];
const aboutPhoto = board.querySelector('.about-photo');
const reader = document.querySelector('.about-reader');
function readAbout() {
  if (reader.open || finale.getAnimations().some(a => a.playState !== 'finished')) return;
  if (compact.matches) reader.showModal();
  else reader.show();
  reader.scrollTop = 0;
}
compact.addEventListener('change', () => reader.close());
aboutPhoto.onkeydown = event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    event.stopPropagation();
    readAbout();
  }
};
let pan = null;
let wallReveal = null;
let lastEntryWheel = -Infinity;
async function openAfterPhotos(reveal) {
  if (!reveal) return;
  try {
    await Promise.all([reveal.finished, ...finale.getAnimations().map(a => a.finished)]);
  } catch {
    return; // Left the wall before its fade finished.
  }
  const visible = photos.filter(photo => {
    const r = photo.getBoundingClientRect();
    return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
  });
  await Promise.allSettled(visible.map(photo => photo.decode()));
  await Promise.allSettled(visible.flatMap(photo => photo.getAnimations().map(a => a.finished)));
  if (compact.matches && !reducedMotion.matches) {
    // Let the fully opaque wall paint before opening the modal.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }
  if (!wall.hidden && wallReveal === reveal) readAbout();
}
let photoScale = 1;
let focusX = 348, focusY = 226;

function loadPhotos() {
  if (photos[0].hasAttribute('src')) return;
  // Load the center first, keeping the opening screen independent of the wall.
  for (const photo of [...board.querySelectorAll(".streets img"), ...photos]) {
    if (photo.hasAttribute('src')) continue;
    photo.onload = () => photo.classList.add('ready');
    photo.src = photo.dataset.src;
  }
}

function layoutWall() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const portrait = h > w;
  photoScale = portrait ? Math.max(w / 180, h / 380) : Math.max(w / 460, h / 244);
  const halfW = w / (2 * photoScale), halfH = h / (2 * photoScale);
  const pad = 12;
  focusX = Math.max(halfW - pad, Math.min(board.offsetWidth - halfW + pad, focusX));
  let bottomPad = pad;
  if (!slate.hidden) {
    const height = Math.min(200, 1.64 * halfH);
    slate.style.height = height + 'px';
    resizePaper(1200 * slate.offsetWidth / 200);
    if (slate.classList.contains('drawing')) focusY = slate.offsetTop + height / 2;
    bottomPad = Math.max(pad, halfH - height / 2);
    slate.style.setProperty("--view-center", focusX + "px");
    slate.style.setProperty("--view-width", 2 * halfW + "px");
  }
  focusY = Math.max(halfH - pad, Math.min(board.offsetHeight - halfH + bottomPad, focusY));
  board.style.transform = `translate(${w/2 - focusX*photoScale}px, ${h/2 - focusY*photoScale}px) scale(${photoScale})`;
}

function showWall(visible) {
  if (visible === !wall.hidden) return;
  wall.hidden = !visible;
  if (!visible) { reader.close(); setDrawing(false); }
  stage.classList.toggle('with-photos', visible);
  pan = null;
  lastEntryWheel = -Infinity;
  if (visible) {
    loadPhotos();
    const portrait = stage.clientHeight > stage.clientWidth;
    const skyline = board.querySelector('.skyline');
    focusX = skyline.children[1].offsetLeft + (portrait ? 296 : 348);
    focusY = skyline.offsetTop + (portrait ? 194 : 226);
    layoutWall();
    wallReveal = wall.getAnimations().find(animation => animation.animationName === 'photos-in');
    openAfterPhotos(wallReveal);
  }
}

function revealingPhotos() {
  return wallReveal?.playState === 'running' || wallReveal?.pending;
}

function panWall(x, y) {
  setDrawing(false);
  focusX += x / photoScale;
  focusY += y / photoScale;
  layoutWall();
}

wall.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || revealingPhotos()) return;
  if (event.target.closest('.chalk-tools, .drawing canvas')) return;
  setDrawing(false);
  wall.setPointerCapture(event.pointerId);
  pan = { id:event.pointerId, x:event.clientX, y:event.clientY, tap:aboutPhoto.contains(event.target) };
});
wall.addEventListener('pointermove', event => {
  if (pan?.id !== event.pointerId) return;
  if (pan.tap && Math.hypot(pan.x - event.clientX, pan.y - event.clientY) < 7) return;
  pan.tap = false;
  panWall(pan.x - event.clientX, pan.y - event.clientY);
  pan.x = event.clientX;
  pan.y = event.clientY;
});
wall.addEventListener('pointerup', event => {
  if (pan?.id === event.pointerId && pan.tap) readAbout();
});
wall.addEventListener('lostpointercapture', () => { pan = null; });

let wordIndex = 0;
for (const node of [...finale.childNodes]) {
  if (node.nodeType !== Node.TEXT_NODE) continue;
  const line = document.createDocumentFragment();
  for (const word of node.textContent.split(' ')) {
    if (line.childNodes.length) line.append(' ');
    const span = document.createElement('span');
    span.style.setProperty('--order', wordIndex++);
    span.textContent = word;
    line.append(span);
  }
  node.replaceWith(line);
}

stage.style.setProperty('--last-word', wordIndex - 1);

function exitDistance() {
  return Math.ceil(center + widths.at(-1) * scale / 2 + gap);
}

function positionCards() {
  const end = stops.at(-1) + exitDistance();
  const scroll = Math.max(0, Math.min(visualScroll, end));
  const current = stops.findLastIndex(stop => stop <= scroll);
  const from = current < 0 ? 0 : stops[current];
  const exiting = current === cards.length - 1;
  const to = exiting ? end : stops[current + 1];
  const t = to ? (scroll - from) / (to - from) : 0;
  const eased = t * t * (3 - 2 * t);
  const sizes = cards.map((_, i) => {
    const focus = i === current ? 1 - eased : i === current + 1 ? eased : 0;
    return scale + (1 - scale) * focus;
  });

  // Once inside, scrolling only pans the wall. The avatar exits it.
  if (!wall.hidden) return -1;
  const lastRight = exiting ? center + widths[current] * sizes[current] / 2 - (scroll - from) : Infinity;
  if (lastRight <= 150) {
    if (finale.hidden) {
      finale.hidden = false;
      showWall(true);
      contacts.forEach(link => link.classList.remove('on-light'));
      alignInk(finale, [...finale.querySelectorAll('span')]);
    }
    return -1;
  }


  // Interpolate between neighboring centers while keeping the visible gap fixed.
  let left;
  if (current < 0) {
    left = start + (center - start - widths[0] * scale / 2) * t - widths[0] * (sizes[0] - scale) / 2;
  } else {
    const half = widths[current] * sizes[current] / 2;
    const nextHalf = !exiting ? widths[current + 1] * sizes[current + 1] / 2 : 0;
    left = center - half - t * (exiting ? exitDistance() : half + gap + nextHalf);
    for (let i = 0; i < current; i++) left -= widths[i] * sizes[i] + gap;
  }

  const ratio = density();
  // Keep the same surface at mobile snap points, including the last frame.
  const bending = brush && !reducedMotion.matches &&
    (compact.matches ? scroll > 0 && scroll < end : t > 0 && t < 1);
  flow.hidden = !bending;
  if (bending) brush.clearRect(0, 0, flow.width, flow.height);
  const light = contacts.map(() => false);
  let next = -1;
  cards.forEach((card, i) => {
    const focus = i === current ? 1 - eased : i === current + 1 ? eased : 0;
    if (left <= center) next = i;
    card.style.transform = `translate(${left - offsets[i]}px, ${bottom * (1 - focus)}px) scale(${sizes[i]})`;
    const moving = bending && card.naturalWidth && (compact.matches || i === current || i === current + 1);
    const entering = i === current + 1;
    const phase = entering ? t : i === current ? 1 - t : 0;
    card.style.opacity = moving ? '0' : '';
    if (moving) {
      drawFlow(card, heights[i], left, widths[i] * sizes[i], phase, entering, ratio);
    }
    const width = widths[i] * sizes[i];
    iconPoints.forEach(({x, y}, index) => {
      const u = (x - left) / width;
      if (u < 0 || u >= 1) return;
      const local = moving ? flowFocus(u, phase, entering) : focus;
      const fullHeight = heights[i];
      const height = fullHeight * (scale + (1 - scale) * local);
      const base = (stageHeight + fullHeight) / 2 + bottom * (1 - local);
      light[index] = lightAt(card, u, 1 + (y - base) / height);
    });
    left += width + gap;
  });
  contacts.forEach((link, i) => link.classList.toggle("on-light", light[i]));
  if (current >= cards.length - 3) loadPhotos();
  return exiting && t > .5 ? -1 : next;
}

let captionTimer, exitUntil = 0;
const background = document.querySelector('.background');
// The texture is mirrored by the parent. Move each masked region independently.
function animatePatch(name, rangeX, rangeY, seconds) {
  const patch = document.createElement('div');
  patch.className = 'patch ' + name;
  const texture = document.createElement('div');
  patch.append(texture);
  background.append(patch);
  let motion;
  const between = (min, max) => min + Math.random() * (max - min);
  function wander() {
    motion?.cancel();
    patch.hidden = reducedMotion.matches;
    if (patch.hidden) return;
    const points = [{ transform:'translate(0%, 0%) scale(1)', easing:'ease-in-out' }];
    for (let i = 0; i < 12; i++) {
      const x = between(-rangeX, rangeX);
      const y = between(-rangeY, rangeY);
      const zoom = 1 + .021 * Math.max(Math.abs(x), Math.abs(y));
      points.push({ easing:'ease-in-out', transform:`translate(${x}%, ${y}%) scale(${zoom})` });
    }
    motion = texture.animate(points, {
      duration:seconds * 12000, iterations:Infinity, direction:'alternate',
      easing:'linear'
    });
  }
  reducedMotion.addEventListener('change', wander);
  wander();
}
animatePatch('warm', 5, 10, 9);
animatePatch('cool', 5, 5, 13);

let drift = 0, targetDrift = 0, frameId = 0, lastTime = 0;

function moveBackground(now) {
  const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
  lastTime = now;
  const delta = targetDrift - drift;
  // Ease into the target and cap the speed even after a jump to the last slide.
  const step = Math.min(Math.abs(delta) * (1 - Math.exp(-dt / 1.35)), dt / 10);
  drift += Math.sign(delta) * step;
  if (Math.abs(delta) < .0005) drift = targetDrift;
  background.style.setProperty('--drift', -7 * drift + 'vw');
  background.style.setProperty('--zoom', 1 + .035 * drift);
  frameId = drift === targetDrift ? 0 : requestAnimationFrame(moveBackground);
}

function followScroll() {
  if (reducedMotion.matches) {
    cancelAnimationFrame(frameId);
    frameId = drift = targetDrift = 0;
    background.removeAttribute('style');
    return;
  }
  targetDrift = Math.min(1, Math.max(0, scrollY / (stops.at(-1) + exitDistance())));
  if (!frameId) {
    lastTime = performance.now();
    frameId = requestAnimationFrame(moveBackground);
  }
}

function render() {
  if (!wall.hidden) visualScroll = intermediate = boundedScroll();
  followScroll();
  intro.style.transform = 'translateX(' + -visualScroll + 'px)';
  const fade = Math.max(0, Math.min(1, (visualScroll - fadeStart) / (fadeEnd - fadeStart)));
  intro.style.opacity = 1 - fade;
  intro.inert = fade === 1;
  const remaining = Math.max(0, 1 - visualScroll / fadeEnd);
  avatar.style.transform = `translate(${dx * remaining}px, ${dy * remaining}px) scale(${1 + (ratio - 1) * remaining})`;
  const reveal = Math.max(0, fade * 2 - 1);
  bar.style.setProperty("--icons", reveal);
  for (const link of contacts) link.inert = reveal === 0;
  const next = positionCards();
  pager.hidden = next < 0;
  stage.classList.toggle('at-start', visualScroll === 0);
  if (next >= 0 && next !== active) expand.firstElementChild.textContent = next + 1;
  if (next === active) return;
  active = next;
  caseLink.inert = active !== 0 && active !== 1;
  if (!caseLink.inert) {
    caseLink.href = active === 1 ? './screen-gallery.html' : './crm.html';
    caseLink.style.setProperty('--mockup-height', heights[active] + 'px');
  }
  clearTimeout(captionTimer);
  if (reducedMotion.matches) {
    replaceCaption();
    return;
  }
  // Fade once and wait for the latest selection during a fast scroll.
  const leaving = caption.hasChildNodes() && !caption.classList.contains('leaving');
  caption.classList.add('leaving');
  if (leaving) exitUntil = performance.now() + 250;
  captionTimer = setTimeout(replaceCaption, Math.max(150, exitUntil - performance.now()));
}

function replaceCaption() {
  caption.classList.remove('leaving');
  marquee?.cancel();
  caption.replaceChildren();
  if (active < 0) return;
  const line = document.createElement('div');
  line.className = 'caption-line';
  for (const part of cards[active].alt.split(' | ')) {
    const span = document.createElement('span');
    span.textContent = part;
    if (part.startsWith('MVP')) span.innerHTML = '<em>MVP CRM </em>0 → 1';
    if (active === 1 && part.includes('%')) {
      span.replaceChildren();
      for (const [i, metric] of part.split(' · ').entries()) {
        const [value, ...label] = metric.split(' ');
        const muted = document.createElement('em');
        muted.textContent = label.join(' ');
        span.append(i ? ' · ' : '', value + ' ', muted);
      }
    }
    line.append(span);
  }
  const light = document.createElement('div');
  light.className = 'caption-light';
  light.setAttribute('aria-hidden', 'true');
  light.append(line.cloneNode(true));
  caption.append(line, light);
  caption.onscroll = () => {
    light.style.translate = caption.scrollLeft + 'px 0';
    light.firstChild.style.transform = 'translateX(' + -caption.scrollLeft + 'px)';
  };
  fitCaption();

}
addEventListener('wheel', event => {
  if (reader.open && (compact.matches || reader.contains(event.target))) return;
  if (!wall.hidden && !event.ctrlKey) {
    event.preventDefault();
    // Discard the tail of the scroll that brought the gallery to the wall.
    if (revealingPhotos() || event.timeStamp - lastEntryWheel < 160) {
      lastEntryWheel = event.timeStamp;
      return;
    }
    const multiplier = event.deltaMode === 1 ? 16 : 1;
    panWall(event.deltaX * multiplier, event.deltaY * multiplier);
    return;
  }
  if (compact.matches && !viewer.open && !event.ctrlKey && scrollY === 0 && (event.deltaX || event.deltaY)) {
    event.preventDefault();
    goToWork(0);
    return;
  }
  if (!viewer.open && !event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
    event.preventDefault();
    scrollBy(0, event.deltaX);
  }
}, {passive:false});
addEventListener('keydown', event => {
  if (reader.open && !compact.matches && event.key === 'Escape') {
    reader.close();
    return;
  }
  if (viewer.open || reader.open) return;
  if (!wall.hidden) {
    if (event.key === 'Escape' && slate.classList.contains('drawing')) return setDrawing(false);

    const step = {ArrowRight:[80,0],ArrowLeft:[-80,0],ArrowUp:[0,-80],ArrowDown:[0,80]}[event.key];
    if (step) {
      event.preventDefault();
      if (!revealingPhotos()) panWall(...step);
    }
    return;
  }
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
    scrollBy(0, (event.key === 'ArrowRight' ? 1 : -1) * center / 3);
});
// Filter wheel steps using elapsed time so every layer follows the same position.
function boundedScroll() {
  if (!wall.hidden) return stops.at(-1) + exitDistance();
  return Math.max(0, Math.min(scrollY, stops.at(-1) + exitDistance()));
}
let visualScroll = Math.max(0, scrollY), intermediate = visualScroll, scrollFrame = 0, scrollTime = 0;
function syncScroll() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  visualScroll = intermediate = boundedScroll();
  render();
}

function advanceScroll(now) {
  const dt = Math.min(20, Math.max(0, now - scrollTime));
  scrollTime = now;
  const target = boundedScroll();
  const amount = 1 - Math.exp(-dt / 52);
  intermediate += (target - intermediate) * amount;
  visualScroll += (intermediate - visualScroll) * amount;
  if (Math.abs(target - visualScroll) + Math.abs(target - intermediate) < .25) {
    syncScroll();
    return;
  }
  render();
  scrollFrame = requestAnimationFrame(advanceScroll);
}

addEventListener('scroll', () => {
  if (reducedMotion.matches || Math.abs(scrollY - visualScroll) > stage.clientWidth)
    return syncScroll();
  if (scrollFrame || scrollY === visualScroll) return;
  scrollTime = performance.now();
  scrollFrame = requestAnimationFrame(advanceScroll);
}, {passive:true});
const pager = document.querySelector('.pager');
const [prev, expand, nextButton] = pager.children;
expand.querySelector('.total').textContent = '/ ' + cards.length;
const viewer = document.querySelector('.viewer');
const enlarged = viewer.querySelector('img');
const viewportArea = viewer.querySelector('.viewer-stage');
const [minus, reset, plus, closeButton] = viewer.querySelectorAll('button');

function goToWork(index) {
  scrollTo(0, index < 0 ? 0 : stops[index] ?? stops.at(-1) + exitDistance());
}
prev.onclick = () => goToWork(active - 1);
nextButton.onclick = () => goToWork(active + 1);
expand.onclick = () => showWork(active);
cards.forEach((card, index) => {
  card.draggable = false;
  card.addEventListener('click', () => {
    // Compact layouts handle taps on pointerup to distinguish them from swipes.
    if (!compact.matches) showWork(index);
  });
});

// Vertical gestures stay native. A horizontal drag follows the finger.
let swipe, settleTimer, touching = false;
function settleGallery() {
  clearTimeout(settleTimer);
  if (!wall.hidden || !compact.matches || touching || viewer.open || swipe?.drag) return;
  settleTimer = setTimeout(() => {
    if (wall.hidden && !touching && !viewer.open && compact.matches) goToWork(nearestSlide(scrollY));
  }, 165);
}
stage.addEventListener('touchstart', () => {
  touching = true;
  clearTimeout(settleTimer);
}, { passive:true });
function endTouch(event) {
  touching = event.touches.length > 0;
  settleGallery();
}
stage.addEventListener('touchend', endTouch, { passive:true });
stage.addEventListener('touchcancel', endTouch, { passive:true });
addEventListener('scroll', settleGallery, { passive:true });
stage.addEventListener('pointerdown', e => {
  if (!wall.hidden || !compact.matches || !e.isPrimary || (scrollY > 0 && e.target.closest('button,a'))) {
    swipe = null;
    return;
  }
  swipe = { x:e.clientX, y:e.clientY, start:scrollY, index:nearestSlide(scrollY) };
});
function nearestSlide(position) {
  const points = [0, ...stops, stops.at(-1) + exitDistance()];
  return points.reduce((best, y, i) =>
    Math.abs(position - y) < Math.abs(position - points[best]) ? i : best, 0) - 1;
}
stage.addEventListener('pointermove', e => {
  if (!swipe) return;
  const dx = swipe.x - e.clientX;
  if (swipe.start === 0) {
    // At the opening screen any swipe direction leads to the first work.
    const travel = Math.hypot(dx, swipe.y - e.clientY);
    if (!swipe.drag && travel > 10) {
      swipe.drag = true;
      stage.setPointerCapture(e.pointerId);
    }
    if (swipe.drag) {
      scrollTo(0, Math.min(distance, travel));
      syncScroll();
    }
    return;
  }
  if (!swipe.drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - swipe.y)) {
    swipe.drag = true;
    stage.setPointerCapture(e.pointerId);
  }
  if (swipe.drag) {
    scrollTo(0, swipe.start + dx);
    syncScroll();
  }
});
stage.addEventListener('pointercancel', () => { swipe = null; });
stage.addEventListener('pointerup', e => {
  if (!swipe) return;
  const { x, y, drag, index, start:origin } = swipe;
  swipe = null;
  const dx = x - e.clientX;
  if (drag) {
    if (origin === 0) return goToWork(0);
    goToWork(Math.abs(dx) > Math.min(60, center * .24) ? index + Math.sign(dx) : index);
  } else if (Math.hypot(dx, y - e.clientY) < 9) {
    const hit = cards.findIndex(card => {
      const r = card.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    if (hit >= 0) showWork(hit);
  }
});

const fingers = new Map();
let zoom = 1, panX = 0, panY = 0, lastTap = 0;
function showWork(index) {
  const card = cards[index];
  if (!card || viewer.open) return;
  clearTimeout(settleTimer);
  if (compact.matches) {
    goToWork(index);
    syncScroll();
  }
  viewer.toggleAttribute('data-dark', card.hasAttribute('data-dark'));
  enlarged.alt = card.alt;
  enlarged.src = card.currentSrc || card.src;
  viewer.showModal();
  lastTap = 0;
  fitWork();
}
function fitWork() {
  zoom = 1;
  panX = panY = 0;
  paintWork();
}
function paintWork() {
  const w = viewportArea.clientWidth, h = viewportArea.clientHeight;
  const aspect = enlarged.naturalWidth / enlarged.naturalHeight || 1;
  const limit = (v, size) => Math.sign(v) * Math.min(Math.abs(v), Math.max(0, size / 2));
  panX = limit(panX, Math.min(w, h * aspect) * zoom - w);
  panY = limit(panY, Math.min(h, w / aspect) * zoom - h);
  enlarged.style.transform = 'translate(' + panX + 'px,' + panY + 'px) scale(' + zoom + ')';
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
viewer.onclose = () => fingers.clear();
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

addEventListener('resize', measure);
document.fonts.ready.then(() => { measure(); fitCaption(); });
measure();

// Only wait for assets visible on the opening screen.
async function revealHome() {
  const gradient = new Image();
  gradient.src = './assets/home/gradient.webp';
  const ready = [gradient.decode(), avatar.firstElementChild.decode(), document.fonts.ready];
  if (!compact.matches) ready.push(cards[0].decode());
  await Promise.allSettled(ready);
  clearTimeout(window.loadingTimeout);
  document.documentElement.classList.remove('loading');
}
revealHome();
