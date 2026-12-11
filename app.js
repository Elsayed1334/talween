(function(){
var W=720;
var COLORS=['#e53935','#fb8c00','#fdd835','#43a047','#00acc1','#1e88e5','#8e24aa','#f06292','#6d4c41','#ffffff','#ffb300','#7cb342','#26c6da','#3949ab','#d81b60','#000000'];
var SIZES=[14,26,44];
var cat='animals', cur=null, color=COLORS[0], tool='fill', brush=26;
var cv=document.getElementById('cv'), ctx=cv.getContext('2d',{willReadFrequently:true});
var undoStack=[], drawing=false, lastPt=null;

function el(i){return document.getElementById(i)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function svgFor(d){ return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#fff"/><g fill="none" stroke="#111" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">'+d.svg+'</g></svg>'; }

/* ---------- قائمة الرسومات ---------- */
function renderCats(){
  var c=el('cats'); c.innerHTML='';
  CATS.forEach(function(k){
    var b=document.createElement('button');
    b.className='cat'+(k[0]===cat?' active':'');
    b.textContent=k[2]+' '+k[1];
    b.onclick=function(){ cat=k[0]; renderCats(); renderGrid(); };
    c.appendChild(b);
  });
}
function renderGrid(){
  var g=el('grid'); g.innerHTML='';
  DRAWINGS.filter(function(d){return d.cat===cat}).forEach(function(d){
    var b=document.createElement('button');
    b.className='dcard';
    b.innerHTML='<svg viewBox="0 0 400 400"><g fill="none" stroke="#111" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">'+d.svg+'</g></svg><div class="nm">'+esc(d.name)+'</div>';
    b.onclick=function(){ openDrawing(d) };
    g.appendChild(b);
  });
}

/* ---------- شاشة الرسم ---------- */
function show(v){
  document.querySelectorAll('.view').forEach(function(x){x.classList.remove('active')});
  el('view-'+v).classList.add('active');
  document.body.classList.toggle('drawing', v==='draw');
  window.scrollTo({top:0,behavior:'smooth'});
}
function openDrawing(d){
  cur=d; el('dname').textContent=d.name;
  undoStack=[];
  show('draw');
  loadArt();
}
function loadArt(){
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,W);
  var img=new Image();
  img.onload=function(){
    ctx.drawImage(img,0,0,W,W);
    undoStack=[]; pushUndo();
  };
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgFor(cur));
}
function pushUndo(){
  try{ undoStack.push(ctx.getImageData(0,0,W,W)); if(undoStack.length>8) undoStack.shift(); }catch(e){}
}
function undo(){
  if(undoStack.length<2) return;
  undoStack.pop();
  ctx.putImageData(undoStack[undoStack.length-1],0,0);
}
function clearAll(){
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,W);
  var img=new Image();
  img.onload=function(){ ctx.drawImage(img,0,0,W,W); pushUndo(); };
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgFor(cur));
}

/* ---------- أدوات التلوين ---------- */
function hexToRgb(h){
  h=h.replace('#','');
  return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)];
}
function floodFill(sx,sy,hex){
  var img=ctx.getImageData(0,0,W,W), d=img.data;
  sx=Math.round(sx); sy=Math.round(sy);
  if(sx<0||sy<0||sx>=W||sy>=W) return;
  var i0=(sy*W+sx)*4;
  var sr=d[i0],sg=d[i0+1],sb=d[i0+2];
  if(sr<90&&sg<90&&sb<90) return;              // على الخط
  var rgb=hexToRgb(hex);
  var tol=52;
  if(Math.abs(sr-rgb[0])<8&&Math.abs(sg-rgb[1])<8&&Math.abs(sb-rgb[2])<8) return;
  var stack=[[sx,sy]], guard=0, count=0, touchedEdge=false;
  var seen=new Uint8Array(W*W);
  while(stack.length&&guard<3000000){
    guard++;
    var p=stack.pop(), x=p[0], y=p[1];
    if(x<0||y<0||x>=W||y>=W) continue;
    var idx=y*W+x;
    if(seen[idx]) continue;
    seen[idx]=1;
    var i=idx*4;
    if(Math.abs(d[i]-sr)>tol||Math.abs(d[i+1]-sg)>tol||Math.abs(d[i+2]-sb)>tol) continue;
    d[i]=rgb[0]; d[i+1]=rgb[1]; d[i+2]=rgb[2]; d[i+3]=255;
    count++;
    if(x===0||y===0||x===W-1||y===W-1) touchedEdge=true;
    stack.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);
  }
  if(touchedEdge&&count>W*W*0.25) return;   // الخلفية الخارجية: منلونهاش
  ctx.putImageData(img,0,0);
}
function pos(e){
  var r=cv.getBoundingClientRect();
  var x=(e.clientX-r.left)*(W/r.width);
  var y=(e.clientY-r.top)*(W/r.height);
  return [x,y];
}
cv.addEventListener('pointerdown',function(e){
  if(!cur) return;
  try{ cv.setPointerCapture(e.pointerId); }catch(err){}
  var p=pos(e);
  if(tool==='fill'){ pushUndo(); floodFill(p[0],p[1],color); return; }
  pushUndo(); drawing=true; lastPt=p;
  paint(p,p);
});
cv.addEventListener('pointermove',function(e){
  if(!drawing) return;
  var p=pos(e);
  paint(lastPt,p);
  lastPt=p;
});
cv.addEventListener('pointerup',function(){ drawing=false; lastPt=null; });
cv.addEventListener('pointercancel',function(){ drawing=false; lastPt=null; });
function paint(a,b){
  ctx.strokeStyle = tool==='erase' ? '#ffffff' : color;
  ctx.lineWidth = brush;
  ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke();
  ctx.beginPath(); ctx.arc(b[0],b[1],brush/2,0,Math.PI*2); ctx.fillStyle=ctx.strokeStyle; ctx.fill();
}

/* ---------- شريط الألوان والأدوات ---------- */
function renderPalette(){
  var p=el('palette'); p.innerHTML='';
  COLORS.forEach(function(c){
    var b=document.createElement('button');
    b.className='sw'+(c===color?' active':'');
    b.style.background=c;
    b.onclick=function(){ color=c; renderPalette(); };
    p.appendChild(b);
  });
}
function renderSizes(){
  var s=el('sizes'); s.innerHTML='';
  SIZES.forEach(function(v){
    var b=document.createElement('button');
    b.className='sz'+(v===brush?' active':'');
    b.innerHTML='<i style="width:'+Math.round(v/1.6)+'px;height:'+Math.round(v/1.6)+'px"></i>';
    b.onclick=function(){ brush=v; renderSizes(); };
    s.appendChild(b);
  });
}
document.querySelectorAll('.tool').forEach(function(t){
  t.onclick=function(){
    tool=t.dataset.tool;
    document.querySelectorAll('.tool').forEach(function(x){x.classList.remove('active')});
    t.classList.add('active');
  };
});

/* ---------- الحفظ ---------- */
function saveImage(){
  var out=document.createElement('canvas');
  out.width=W; out.height=W+96;
  var o=out.getContext('2d');
  o.fillStyle='#fff'; o.fillRect(0,0,out.width,out.height);
  o.drawImage(cv,0,0);
  o.fillStyle='#ffcf5c'; o.fillRect(0,W,out.width,96);
  o.fillStyle='#1b2b4b';
  o.font='bold 38px Cairo, sans-serif'; o.direction='rtl'; o.textAlign='right';
  o.fillText('تلوين الأطفال', out.width-24, W+60);
  o.textAlign='left'; o.font='bold 26px Cairo, sans-serif';
  o.fillText('elsayed1334.github.io/talween', 24, W+58);
  var url=out.toDataURL('image/png');
  el('savedImg').src=url;
  el('dlBtn').href=url;
  el('dlBtn').download='talween-'+(cur?cur.id:'art')+'.png';
  el('saveModal').classList.add('show');
}

/* ---------- التابات والعدّاد ---------- */
document.querySelectorAll('.tab').forEach(function(t){
  t.onclick=function(){
    document.querySelectorAll('.tab').forEach(function(x){x.classList.remove('active')});
    t.classList.add('active');
    show(t.dataset.v==='support'?'support':'list');
  };
});
el('backBtn').onclick=function(){ show('list'); };
el('undoBtn').onclick=undo;
el('clearBtn').onclick=clearAll;
el('saveBtn').onclick=saveImage;
el('closeSave').onclick=function(){ el('saveModal').classList.remove('show'); };
el('shareBtn').onclick=function(){
  var u=location.href,b=this;
  if(navigator.share){ navigator.share({title:'تلوين الأطفال',url:u}).catch(function(){}); }
  else if(navigator.clipboard){ navigator.clipboard.writeText(u); b.textContent='اتنسخ اللينك ✓'; setTimeout(function(){b.textContent='مشاركة التطبيق'},1800); }
};
document.querySelectorAll('.cp').forEach(function(b){
  b.onclick=function(){
    if(navigator.clipboard){ navigator.clipboard.writeText(b.dataset.v); b.textContent='تم ✓'; setTimeout(function(){b.textContent='نسخ'},1500); }
  };
});
try{
  var vk='tw_visits', vn=parseInt(localStorage.getItem(vk)||'0',10)+1;
  localStorage.setItem(vk,String(vn));
  el('statVisits').textContent=vn.toLocaleString('en-US');
}catch(e){}

renderCats(); renderGrid(); renderPalette(); renderSizes();
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(function(){}); }
})();
