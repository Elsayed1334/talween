(function(){
var W=720;
var COLORS=['#e53935','#fb8c00','#fdd835','#43a047','#00acc1','#1e88e5','#8e24aa','#f06292','#6d4c41','#ffffff','#ffb300','#7cb342','#26c6da','#3949ab','#d81b60','#000000'];
var SIZES=[14,26,44];
/* ---------- مستويات الصعوبة ---------- */
var LEVELS=[['easy','سهل','خطوط كبيرة'],['mid','متوسط','الرسمة كاملة'],['hard','مفصّل','تفاصيل وإطار']];
var level='mid';
try{ level=localStorage.getItem('tw_level')||'mid'; }catch(e){}
if(level!=='easy'&&level!=='hard')level='mid';
var NS='http://www.w3.org/2000/svg';
/* ---------- الصوت ---------- */
var voiceOn=true;
try{ voiceOn=localStorage.getItem('tw_voice')!=='0'; }catch(e){}
var cat=CATS[0][0], cur=null, color=COLORS[0], tool='fill', brush=26;
var PAGE=24, shown=0, items=null, io=null, loading={};
var cv=document.getElementById('cv'), ctx=cv.getContext('2d',{willReadFrequently:true});
var undoStack=[], drawing=false, lastPt=null, dirty=false;

function el(i){return document.getElementById(i)}
function toast(m){var t=el('toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t)}t.textContent=m;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(function(){t.classList.remove('show')},2200)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function sw(){ return (cat==='detailed'||cat==='flowers')?4.4:6; }
function svgFor(d){ return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#fff"/><g fill="none" stroke="#111" stroke-width="'+sw()+'" stroke-linecap="round" stroke-linejoin="round">'+d.svg+'</g></svg>'; }
/* ---------- بناء الرسمة حسب المستوى ---------- */
function starPath(cx,cy,r){var d='';for(var i=0;i<10;i++){var a=-Math.PI/2+i*Math.PI/5;var rr=i%2?r*0.45:r;d+=(i?'L':'M')+(cx+Math.cos(a)*rr).toFixed(1)+' '+(cy+Math.sin(a)*rr).toFixed(1)+' ';}return '<path d="'+d+'Z"/>';}
function levelLabel(){ for(var i=0;i<LEVELS.length;i++){ if(LEVELS[i][0]===level) return LEVELS[i][1]; } return 'متوسط'; }
function renderLevels(){
  var box=el('levels'); if(!box) return;
  box.innerHTML='';
  LEVELS.forEach(function(L){
    var b=document.createElement('button');
    b.className='lv'+(L[0]===level?' active':'');
    b.innerHTML='<b>'+esc(L[1])+'</b><span>'+esc(L[2])+'</span>';
    b.onclick=function(){
      if(level===L[0]) return;
      if(cur&&dirty&&!confirm('لو غيّرت المستوى هتبدأ الرسمة من الأول. تكمّل؟')) return;
      level=L[0];
      try{ localStorage.setItem('tw_level',level); }catch(e){}
      renderLevels(); loadArt();
    };
    box.appendChild(b);
  });
}
var _mh=null;
function measureHost(){ if(!_mh){ _mh=document.createElement('div'); _mh.style.cssText='position:fixed;left:-9999px;top:0;width:400px;height:400px;visibility:hidden;pointer-events:none'; document.body.appendChild(_mh); } return _mh; }
function artSvg(d){
  var svg=document.createElementNS(NS,'svg');
  svg.setAttribute('xmlns',NS); svg.setAttribute('viewBox','0 0 400 400');
  var bg=document.createElementNS(NS,'rect');
  bg.setAttribute('width','400'); bg.setAttribute('height','400'); bg.setAttribute('fill','#fff');
  svg.appendChild(bg);
  var g=document.createElementNS(NS,'g');
  g.setAttribute('fill','none'); g.setAttribute('stroke','#111');
  g.setAttribute('stroke-linecap','round'); g.setAttribute('stroke-linejoin','round');
  g.setAttribute('stroke-width',String(sw()+(level==='easy'?2.4:0)));
  g.innerHTML=d.svg;
  svg.appendChild(g);
  if(level==='easy'&&g.children.length>2){
    var host=measureHost(); host.innerHTML=''; host.appendChild(svg);
    var kids=[].slice.call(g.children), sizes=[];
    kids.forEach(function(k){ var s=0; try{ var bb=k.getBBox(); s=Math.max(bb.width,bb.height); }catch(e){} sizes.push(s); });
    var mx=Math.max.apply(null,sizes.concat([1])), removed=0;
    kids.forEach(function(k,i){ if(sizes[i]<mx*0.34){ k.remove(); removed++; } });
    if(kids.length-removed<2){ host.removeChild(svg); svg.removeChild(g); g=document.createElementNS(NS,'g');
      g.setAttribute('fill','none'); g.setAttribute('stroke','#111'); g.setAttribute('stroke-linecap','round'); g.setAttribute('stroke-linejoin','round');
      g.setAttribute('stroke-width',String(sw()+2.4)); g.innerHTML=d.svg; svg.appendChild(g); }
    host.innerHTML='';
  }
  if(level==='hard'){
    g.setAttribute('transform','translate(28,28) scale(0.86)');
    var f=document.createElementNS(NS,'g');
    f.setAttribute('fill','none'); f.setAttribute('stroke','#111');
    f.setAttribute('stroke-linecap','round'); f.setAttribute('stroke-linejoin','round');
    f.setAttribute('stroke-width',String(Math.round(sw()*0.7*10)/10));
    f.innerHTML='<rect x="9" y="9" width="382" height="382" rx="20"/>'+
      '<rect x="24" y="24" width="352" height="352" rx="14" stroke-dasharray="12 9"/>'+
      '<circle cx="200" cy="17" r="6"/><circle cx="200" cy="383" r="6"/><circle cx="17" cy="200" r="6"/><circle cx="383" cy="200" r="6"/>'+
      starPath(34,34,12)+starPath(366,34,12)+starPath(34,366,12)+starPath(366,366,12);
    svg.appendChild(f);
  }
  return svg;
}
function artDataURL(d){
  try{ var s=new XMLSerializer().serializeToString(artSvg(d)); return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s); }
  catch(e){ return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgFor(d)); }
}

/* ---------- تحميل الأقسام عند الطلب ---------- */
function loadCat(id, cb){
  if(CATS_DATA[id]) return cb();
  if(loading[id]) return;
  loading[id]=true;
  var s=document.createElement('script');
  s.src='data/'+id+'.js?v=2';
  s.onload=function(){ cb(); };
  s.onerror=function(){ loading[id]=false; el('grid').innerHTML='<div class="hint-line">مش قادر أحمّل القسم. اتأكد من النت وجرّب تاني.</div>'; };
  document.head.appendChild(s);
}
function renderCats(){
  var c=el('cats'); c.innerHTML='';
  CATS.forEach(function(k){
    var b=document.createElement('button');
    b.className='cat'+(k[0]===cat?' active':'');
    b.innerHTML=esc(k[2]+' '+k[1])+'<span class="cnt">'+k[3]+'</span>';
    b.onclick=function(){ if(cat===k[0]) return; cat=k[0]; renderCats(); renderGrid(); };
    c.appendChild(b);
  });
}
/* ---------- الشبكة بتحميل تدريجي ---------- */
function renderGrid(){
  var g=el('grid'); g.innerHTML=''; shown=0; items=null;
  if(io){ io.disconnect(); io=null; }
  var more=el('moreBtn'); if(more){ more.remove(); }
  g.innerHTML='<div class="hint-line">بيحمّل الرسومات…</div>';
  loadCat(cat,function(){
    items=CATS_DATA[cat]||[];
    g.innerHTML='';
    if(!items.length){ g.innerHTML='<div class="hint-line">مفيش رسومات في القسم ده.</div>'; return; }
    addMore();
    if('IntersectionObserver' in window){
      var sent=document.createElement('div'); sent.className='sentinel'; g.parentNode.insertBefore(sent,g.nextSibling);
      io=new IntersectionObserver(function(es){ if(es[0].isIntersecting){ addMore(); } },{rootMargin:'400px'});
      io.observe(sent);
    }
  });
}
function addMore(){
  if(!items||shown>=items.length) return;
  var g=el('grid'), frag=document.createDocumentFragment();
  var end=Math.min(shown+PAGE,items.length);
  for(var i=shown;i<end;i++){
    var d=items[i];
    var b=document.createElement('button');
    b.className='dcard';
    b.innerHTML='<svg viewBox="0 0 400 400"><g fill="none" stroke="#111" stroke-width="'+sw()+'" stroke-linecap="round" stroke-linejoin="round">'+d.svg+'</g></svg><div class="nm">'+esc(d.name)+'</div>'+(d.en?'<div class="nen" dir="ltr">'+esc(d.en)+'</div>':'');
    b.onclick=(function(dd){ return function(){ openDrawing(dd) }; })(d);
    frag.appendChild(b);
  }
  g.appendChild(frag); shown=end;
}
/* ---------- شاشة الرسم ---------- */
function show(v){
  document.querySelectorAll('.view').forEach(function(x){x.classList.remove('active')});
  el('view-'+v).classList.add('active');
  document.body.classList.toggle('drawing', v==='draw');
  window.scrollTo({top:0,behavior:'smooth'});
}
function openDrawing(d){ cur=d; if(!d._c)d._c=cat; el('dname').textContent=d.name+(d.en?' · '+d.en:''); undoStack=[]; show('draw'); loadArt(); }
function loadArt(){
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,W);
  var img=new Image();
  img.onload=function(){ ctx.drawImage(img,0,0,W,W); undoStack=[]; dirty=false; pushUndo(); };
  img.src=artDataURL(cur);
}
function pushUndo(){ try{ undoStack.push(ctx.getImageData(0,0,W,W)); if(undoStack.length>8) undoStack.shift(); }catch(e){} }
function undo(){ if(undoStack.length<2) return; undoStack.pop(); ctx.putImageData(undoStack[undoStack.length-1],0,0); }
function clearAll(){
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,W);
  var img=new Image();
  img.onload=function(){ ctx.drawImage(img,0,0,W,W); dirty=false; pushUndo(); };
  img.src=artDataURL(cur);
}
/* ---------- أدوات التلوين ---------- */
function hexToRgb(h){ h=h.replace('#',''); return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)]; }
function floodFill(sx,sy,hex){
  var img=ctx.getImageData(0,0,W,W), d=img.data;
  sx=Math.round(sx); sy=Math.round(sy);
  if(sx<0||sy<0||sx>=W||sy>=W) return;
  var i0=(sy*W+sx)*4;
  var sr=d[i0],sg=d[i0+1],sb=d[i0+2];
  if(sr<90&&sg<90&&sb<90) return;
  var rgb=hexToRgb(hex), tol=52;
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
  if(touchedEdge&&count>W*W*0.25) return;
  ctx.putImageData(img,0,0);
}
function pos(e){ var r=cv.getBoundingClientRect(); return [(e.clientX-r.left)*(W/r.width),(e.clientY-r.top)*(W/r.height)]; }
cv.addEventListener('pointerdown',function(e){
  if(!cur) return;
  dirty=true;
  try{ cv.setPointerCapture(e.pointerId); }catch(err){}
  var p=pos(e);
  if(tool==='fill'){ pushUndo(); floodFill(p[0],p[1],color); return; }
  pushUndo(); drawing=true; lastPt=p; paint(p,p);
});
cv.addEventListener('pointermove',function(e){ if(!drawing) return; var p=pos(e); paint(lastPt,p); lastPt=p; });
cv.addEventListener('pointerup',function(){ drawing=false; lastPt=null; });
cv.addEventListener('pointercancel',function(){ drawing=false; lastPt=null; });
function paint(a,b){
  ctx.strokeStyle = tool==='erase' ? '#ffffff' : color;
  ctx.lineWidth = brush; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke();
  ctx.beginPath(); ctx.arc(b[0],b[1],brush/2,0,Math.PI*2); ctx.fillStyle=ctx.strokeStyle; ctx.fill();
}
/* ---------- الألوان والأدوات ---------- */
function renderPalette(){
  var p=el('palette'); p.innerHTML='';
  COLORS.forEach(function(c){
    var b=document.createElement('button');
    b.className='sw'+(c===color?' active':''); b.style.background=c;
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
function kidName(){try{return localStorage.getItem('tw_name')||'';}catch(e){return '';}}
function setKidName(v){try{localStorage.setItem('tw_name',v);}catch(e){}}
function starsTotal(){try{return parseInt(localStorage.getItem('tw_stars')||'0',10)||0;}catch(e){return 0;}}
function achievementsCount(){
  var n=0;
  try{ for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('tw_st_')===0){if((parseInt(localStorage.getItem(k)||'0',10)||0)>0)n++;}} }catch(e){}
  return n;
}
function paintHeaderStars(){
  var b=el('statStars'); if(b)b.textContent=starsTotal().toLocaleString('en-US');
  var c=el('statAch'); if(c)c.textContent=achievementsCount().toLocaleString('en-US');
}
function coverage(){
  var img=ctx.getImageData(0,0,W,W),d=img.data,total=0,colored=0;
  for(var i=0;i<d.length;i+=16){
    var r=d[i],g=d[i+1],b=d[i+2];
    total++;
    var white=(r>238&&g>238&&b>238);
    var dark=(r<110&&g<110&&b<110);
    if(!white&&!dark)colored++;
  }
  return total?colored/total:0;
}
function starsFor(c){ if(c>=0.10)return 3; if(c>=0.05)return 2; if(c>=0.02)return 1; return 0; }
function renderStars(n){
  var row=el('starRow');if(!row)return;
  var h='';
  for(var i=0;i<3;i++)h+='<i class="'+(i<n?'on':'')+'">⭐</i>';
  row.innerHTML=h;
}
function drawFooter(o,label){
  var nm=(kidName()||'').trim();
  o.fillStyle='#ffd54a'; o.fillRect(0,W,o.canvas.width,96);
  o.fillStyle='#1d3b5c';
  o.direction='rtl'; o.textAlign='right';
  var fs=38;
  if(nm){
    var nfs=34;
    o.font='bold '+nfs+'px Cairo, sans-serif';
    while(o.measureText(nm).width>o.canvas.width*0.5&&nfs>18){nfs-=2;o.font='bold '+nfs+'px Cairo, sans-serif';}
    var nameW=o.measureText(nm).width;
    o.fillText(nm, o.canvas.width-24, W+62);
    o.font='bold 24px Cairo, sans-serif'; o.fillStyle='#6b4e00';
    o.fillText(label||'ألواني', o.canvas.width-24-nameW-22, W+60);
  }else{
    o.font='bold 38px Cairo, sans-serif';
    o.fillText(label||'ألواني', o.canvas.width-24, W+60);
  }
  o.textAlign='left'; o.font='bold 22px Cairo, sans-serif'; o.fillStyle='#1d3b5c';
  o.fillText('elsayed1334.github.io/talween', 24, W+58);
}
var modalMode='art';

/* ---------- تصدير PDF للطباعة (١:١) ---------- */
function svgDataURL(d){
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgFor(d));
}
function svgToJPEG(d,size,cb){
  var img=new Image();
  img.onload=function(){
    var c=document.createElement('canvas'); c.width=size; c.height=size;
    var x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,size,size);
    x.drawImage(img,0,0,size,size);
    try{ cb(c.toDataURL('image/jpeg',.9), size, size); }catch(e){ cb(null); }
  };
  img.onerror=function(){ cb(null) };
  img.src=svgDataURL(d);
}
function canvasToJPEG(size){
  var c=document.createElement('canvas'); c.width=size; c.height=size;
  var x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,size,size);
  x.drawImage(cv,0,0,size,size);
  return c.toDataURL('image/jpeg',.92);
}
function downloadBytes(bytes,name,type){
  var blob=new Blob([bytes],{type:type||'application/pdf'});
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href) },8000);
  return blob.size;
}
function pdfFromDataURLs(items,name,cb){
  try{
    var pages=items.map(function(it){
      var b=PDF.bytesFromDataURL(it.jpeg);
      return {jpeg:b,w:it.w,h:it.h,title:it.title};
    });
    var bytes=PDF.build(pages);
    var size=downloadBytes(bytes,name);
    cb&&cb(size,pages.length);
  }catch(e){ cb&&cb(0,0,e.message) }
}
function exportCurrentPDF(){
  var name=(cur&&cur.name?cur.name:'rasm')+'.pdf';
  var jpeg=canvasToJPEG(1400);
  pdfFromDataURLs([{jpeg:jpeg,w:1400,h:1400,title:(cur&&cur.en)?cur.en:(cur?cur.name:'')}],'alwani-'+name,function(size,n){
    if(size) toast('نزل ملف PDF ('+Math.round(size/1024)+' كيلو)');
    else toast('مش قادر أعمل PDF');
  });
}
function loadAllCats(cb){
  var ids=CATS.map(function(k){return k[0]}), left=ids.length, failed=0;
  ids.forEach(function(id){
    loadCat(id,function(){ if(--left===0) cb(failed); });
  });
  /* لو قسم فشل تحميله loadCat بيوقف — بنعمل مؤقت أمان */
  setTimeout(function(){ if(left>0){ left=0; cb(1) } },12000);
}
function exportTeacherPack(){
  var btn=el('packBtn'); if(btn){ btn.disabled=true; btn.textContent='بجهّز ١٠٠ صفحة…' }
  loadAllCats(function(){
    var all=[];
    CATS.forEach(function(k){
      var arr=CATS_DATA[k[0]]||[];
      arr.forEach(function(d){ all.push(d) });
    });
    if(!all.length){ toast('مفيش رسومات محمّلة'); if(btn){btn.disabled=false;btn.textContent='📚 حزمة المعلم (١٠٠ صفحة)'} return }
    var pick=all.slice(0,100);
    var out=[], i=0;
    (function next(){
      if(i>=pick.length){
        pdfFromDataURLs(out,'alwani-teacher-pack.pdf',function(size,n){
          if(btn){ btn.disabled=false; btn.textContent='📚 حزمة المعلم (١٠٠ صفحة)' }
          toast(size?'حزمة '+n+' صفحة نزلت ('+Math.round(size/1024)+' كيلو)':'مش قادر أعمل الحزمة');
        });
        return;
      }
      var d=pick[i++];
      svgToJPEG(d,900,function(jpeg,w,h){
        if(jpeg) out.push({jpeg:jpeg,w:w,h:h,title:d.en||''});
        if(btn) btn.textContent='بجهّز… '+out.length+'/'+pick.length;
        setTimeout(next,10);
      });
    })();
  });
}

function saveImage(){
  var out=document.createElement('canvas');
  out.width=W; out.height=W+96;
  var o=out.getContext('2d');
  o.fillStyle='#fff'; o.fillRect(0,0,out.width,out.height);
  o.drawImage(cv,0,0);
  drawFooter(o,'ألواني');
  var cov=coverage(),st=starsFor(cov);
  if(cur){ var key='tw_st_'+cur.id; var prev=0;
    try{prev=parseInt(localStorage.getItem(key)||'0',10)||0;}catch(e){}
    if(st>prev){ try{
      localStorage.setItem(key,String(st));
      localStorage.setItem('tw_sn_'+cur.id,cur.name||'رسمة');
      localStorage.setItem('tw_sd_'+cur.id,String(Date.now()));
      localStorage.setItem('tw_stars',String(starsTotal()+(st-prev)));
    }catch(e){} }
  }
  paintHeaderStars();
  renderStars(st);
  el('kidName').value=kidName();
  modalMode='art';
  var url=out.toDataURL('image/png');
  el('savedImg').src=url;
  el('dlBtn').href=url;
  el('dlBtn').download='alwani-'+(cur?cur.id:'art')+'.png';
  el('saveModal').classList.add('show');
  el('saveModal').dataset.stars=String(st);
  addContestEntry(st);
  if(voiceOn){ setTimeout(function(){ speak(praiseText(st)); },400); }
}
function refreshArtImage(){
  var out=document.createElement('canvas');
  out.width=W; out.height=W+96;
  var o=out.getContext('2d');
  o.fillStyle='#fff'; o.fillRect(0,0,out.width,out.height);
  o.drawImage(cv,0,0);
  drawFooter(o,'ألواني');
  var url=out.toDataURL('image/png');
  el('savedImg').src=url; el('dlBtn').href=url;
  el('dlBtn').download='alwani-'+(cur?cur.id:'art')+'.png';
}
function makeCertificate(){
  var nm=(el('kidName').value||kidName()||'بطل الألوان').trim();
  setKidName(nm); paintHeaderStars();
  var st=starsTotal();
  var c=document.createElement('canvas'); c.width=1000; c.height=720;
  var g=c.getContext('2d');
  var bg=g.createLinearGradient(0,0,1000,720); bg.addColorStop(0,'#eaf6ff'); bg.addColorStop(1,'#fff6d9');
  g.fillStyle=bg; g.fillRect(0,0,1000,720);
  g.strokeStyle='#ffd54a'; g.lineWidth=18; g.strokeRect(22,22,956,676);
  g.strokeStyle='#5ec2ff'; g.lineWidth=6; g.strokeRect(48,48,904,624);
  g.direction='rtl'; g.textAlign='center'; g.fillStyle='#ff6f3c';
  g.font='bold 62px Cairo, sans-serif'; g.fillText('شهادة بطل الألوان',500,150);
  g.fillStyle='#1d3b5c';
  var nfs=46; g.font='bold '+nfs+'px Cairo, sans-serif';
  while(g.measureText(nm).width>840&&nfs>20){nfs-=2;g.font='bold '+nfs+'px Cairo, sans-serif';}
  g.fillText(nm,500,250);
  g.font='bold 32px Cairo, sans-serif'; g.fillStyle='#5b7ea6';
  g.fillText('لوّن رسمة حلوة في تطبيق ألواني',500,320);
  var earned=parseInt(el('saveModal').dataset.stars||'0',10)||0;
  var row=''; for(var i=0;i<earned;i++)row+='⭐ ';
  if(!row)row='⭐';
  g.font='64px Cairo, sans-serif'; g.fillStyle='#ffb300';
  g.fillText(row.trim(),500,430);
  g.fillStyle='#1d3b5c'; g.font='bold 40px Cairo, sans-serif';
  g.fillText('نجومك في الرسمة دي: '+earned,500,505);
  g.fillStyle='#5b7ea6'; g.font='bold 32px Cairo, sans-serif';
  g.fillText('مجموع نجومك كله: '+st,500,560);
  var d=new Date(),ds=d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate();
  g.fillStyle='#5b7ea6'; g.font='bold 28px Cairo, sans-serif'; g.fillText(ds,500,600);
  g.font='bold 24px Cairo, sans-serif'; g.fillText('ألواني — elsayed1334.github.io/talween',500,660);
  var url=c.toDataURL('image/png');
  modalMode='cert';
  el('savedImg').src=url;
  el('dlBtn').href=url; el('dlBtn').download='alwani-certificate.png';
  renderStars(earned);
}
function shareWhatsApp(){
  var img=el('savedImg');
  var nm=(el('kidName').value||'').trim(); if(nm)setKidName(nm);
  var text='شوف رسمتي في تطبيق ألواني 🎨 https://elsayed1334.github.io/talween/';
  function fallback(){
    el('dlBtn').click();
    window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank');
  }
  try{
    if(navigator.canShare && img.src.indexOf('data:image')===0){
      img.src && fetch(img.src).then(function(r){return r.blob();}).then(function(b){
        var f=new File([b],'alwani.png',{type:'image/png'});
        if(navigator.canShare({files:[f]})){ navigator.share({files:[f],text:text}).catch(fallback); }
        else fallback();
      }).catch(fallback);
      return;
    }
  }catch(e){}
  fallback();
}
/* ---------- تابات وعدّاد ---------- */
function renderBoard(){
  var box=el('boardList'); if(!box)return;
  var rows=[],i,st,k;
  try{
    for(i=0;i<localStorage.length;i++){
      k=localStorage.key(i);
      if(!k||k.indexOf('tw_st_')!==0)continue;
      var id=k.slice(6);
      var s2=parseInt(localStorage.getItem(k)||'0',10)||0;
      if(!s2)continue;
      rows.push({id:id,stars:s2,name:localStorage.getItem('tw_sn_'+id)||'رسمة',at:parseInt(localStorage.getItem('tw_sd_'+id)||'0',10)||0});
    }
  }catch(e){}
  rows.sort(function(a,b){return (b.stars-a.stars)||(b.at-a.at);});
  rows=rows.slice(0,20);
  if(!rows.length){ box.innerHTML='<div class="hint-line">لسه مفيش نجوم. لوّن رسمة واحفظها وهيظهر اسمها هنا.</div>'; return; }
  var h='';
  rows.forEach(function(r,idx){
    var stars=''; for(var j=0;j<r.stars;j++)stars+='⭐';
    h+='<div class="brow'+(idx===0?' gold':'')+'"><div class="rk">'+(idx+1)+'</div><div class="bn">'+esc(r.name)+'</div><div class="bs">'+stars+'</div></div>';
  });
  box.innerHTML=h;
}
/* ---------- لوحة المتصدرين (كل الأطفال) — Firestore REST على مشروع itqan-ifrs ---------- */
/* قراءة وكتابة مجهولة الهوية: مفيش تسجيل دخول، مفيش إيميل ولا موبايل ولا صورة.
   اللي بيتحفظ: اسم الطفل اللي هو كتبه + نجوم الأسبوع + مفتاح الأسبوع + وقت + معرّف جهاز عشوائي. */
var LB={proj:'itqan-ifrs',key:'AIzaSyDMgFwNHLBght8iAeSMFAnEQ4Eq0Hxz5u0',coll:'talween_scores'};
var LB_BASE='https://firestore.googleapis.com/v1/projects/'+LB.proj+'/databases/(default)/documents';
function deviceId(){
  var d=''; try{ d=localStorage.getItem('tw_dev')||''; }catch(e){}
  if(!d){ d='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,8); try{ localStorage.setItem('tw_dev',d); }catch(e){} }
  return d;
}
function cleanName(v){
  v=String(v==null?'':v).replace(/[\u0000-\u001f\u007f<>]/g,' ').replace(/\s+/g,' ').trim();
  return v.slice(0,18);
}
function lbWeek(){ var w=weekStart(new Date()); return ''+w.getFullYear()+('0'+(w.getMonth()+1)).slice(-2)+('0'+w.getDate()).slice(-2); }
function lbHash(s){ var h=2166136261; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36); }
function lbDocId(nm,wk){ return 'w'+wk+'_'+lbHash(nm); }
function lbUrl(id){ return LB_BASE+'/'+LB.coll+'/'+encodeURIComponent(id)+'?key='+LB.key; }
function lbPush(){
  var nm=cleanName(kidName()), st=weekStars();
  if(!nm||st<=0) return;
  if(navigator.onLine===false) return;
  var wk=lbWeek(), url=lbUrl(lbDocId(nm,wk));
  fetch(url).then(function(r){
    if(r.status===404) return {missing:true};
    if(!r.ok) throw new Error('read '+r.status);
    return r.json();
  }).then(function(j){
    var prev=0;
    if(j&&j.fields&&j.fields.stars&&j.fields.stars.integerValue) prev=parseInt(j.fields.stars.integerValue,10)||0;
    var val=Math.max(prev,st);
    var body={fields:{
      name:{stringValue:nm},
      week:{stringValue:wk},
      stars:{integerValue:String(val)},
      updated:{integerValue:String(Date.now())},
      device:{stringValue:deviceId()}
    }};
    return fetch(url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  }).then(function(r){ if(r&&!r.ok) throw new Error('write '+r.status); }).catch(function(){});
}
function lbCacheRead(){ try{ var o=JSON.parse(localStorage.getItem('tw_lb_cache')||'null'); return (o&&o.wk===lbWeek())?o:null; }catch(e){ return null; } }
function lbCacheWrite(rows){ try{ localStorage.setItem('tw_lb_cache',JSON.stringify({wk:lbWeek(),at:Date.now(),rows:rows})); }catch(e){} }
function lbPull(cb){
  var wk=lbWeek(), done=false;
  function fin(err,rows){ if(done)return; done=true; cb(err,rows); }
  setTimeout(function(){ fin(new Error('timeout')); },10000);
  var q={structuredQuery:{from:[{collectionId:LB.coll}],
    where:{fieldFilter:{field:{fieldPath:'week'},op:'EQUAL',value:{stringValue:wk}}},limit:300}};
  fetch(LB_BASE+':runQuery?key='+LB.key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(q)})
    .then(function(r){ if(!r.ok) throw new Error('http '+r.status); return r.json(); })
    .then(function(list){
      var out=[];
      (list||[]).forEach(function(it){
        var f=it&&it.document&&it.document.fields; if(!f) return;
        var st=(f.stars&&f.stars.integerValue)?parseInt(f.stars.integerValue,10)||0:0;
        if(st<1) return;
        out.push({name:cleanName((f.name&&f.name.stringValue)||'بطل الألوان')||'بطل الألوان',stars:st,
          updated:(f.updated&&f.updated.integerValue)?parseInt(f.updated.integerValue,10)||0:0});
      });
      out.sort(function(a,b){ return (b.stars-a.stars)||(a.updated-b.updated); });
      out=out.slice(0,10);
      lbCacheWrite(out); fin(null,out);
    })
    .catch(function(e){ fin(e||new Error('net')); });
}
function timeAgo(t){ var m=Math.round((Date.now()-(t||0))/60000); if(m<1)return 'دلوقتي'; if(m<60)return 'قبل '+m+' دقيقة'; var hh=Math.round(m/60); if(hh<24)return 'قبل '+hh+' ساعة'; return 'قبل '+Math.round(hh/24)+' يوم'; }
function lbPaint(rows){
  var bx=el('lbList'); if(!bx) return;
  var me=cleanName(kidName()), h='';
  rows.forEach(function(r,idx){
    var isMe=!!(me&&r.name===me);
    var cls='rk'+(idx===0?' rk1':idx===1?' rk2':idx===2?' rk3':'');
    h+='<div class="brow'+(idx===0?' gold':'')+(isMe?' me':'')+'"><div class="'+cls+'">'+(idx+1)+'</div><div class="bn">'+esc(r.name)+(isMe?'<span class="bn2">ده انت</span>':'')+'</div><div class="bs">'+r.stars+' ⭐</div></div>';
  });
  bx.innerHTML=h;
}
function lbSync(){
  var bx=el('lbList'), ss=el('lbStatus');
  if(bx&&!bx.dataset.filled) bx.innerHTML='<div class="hint-line">بجيب نتائج كل الأطفال…</div>';
  if(ss) ss.textContent='بنوصل بالسيرفر…';
  lbPush();
  lbPull(function(err,rows){
    var bx=el('lbList'), ss=el('lbStatus'); if(!bx) return;
    bx.dataset.filled='1';
    if(err){
      var c=lbCacheRead();
      if(c&&c.rows&&c.rows.length){ lbPaint(c.rows); if(ss) ss.textContent='مفيش نت دلوقتي — دي آخر نتائج محفوظة ('+timeAgo(c.at)+')'; }
      else { bx.innerHTML='<div class="hint-line">لوحة كل الأطفال مش متاحة دلوقتي (مفيش نت). نجومك على الجهاز موجودة تحت.</div>'; if(ss) ss.textContent='مفيش اتصال بالسيرفر'; }
      return;
    }
    if(ss) ss.textContent='متحدّث '+timeAgo(Date.now())+' — التصفير كل يوم اثنين';
    if(!rows.length){ bx.innerHTML='<div class="hint-line">لسه محدش سجّل نجوم الأسبوع ده. لوّن رسمة واحفظها وهتلاقي اسمك هنا.</div>'; return; }
    lbPaint(rows);
  });
}
/* ---------- مسابقة الأسبوع ---------- */
var THEME_POOL=[['ramadan',0],['farm',0],['animals',3],['flowers',2],['birds',1],['cars',0],['mosques',0],['fruits',0],['nature',2],['detailed',0],['shapes',0],['ramadan',5],['farm',8],['animals',10],['flowers',6],['birds',5]];
function weekStart(d){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate());var k=(x.getDay()+6)%7;x.setDate(x.getDate()-k);return x;}
function weekKey(d){var w=weekStart(d);return w.getFullYear()+'-'+('0'+(w.getMonth()+1)).slice(-2)+'-'+('0'+w.getDate()).slice(-2);}
function weekIndex(d){return Math.floor(weekStart(d).getTime()/604800000);}
function weekEnd(d){var w=weekStart(d);w.setDate(w.getDate()+7);return w;}
function readContest(){try{var a=JSON.parse(localStorage.getItem('tw_contest')||'[]');return Array.isArray(a)?a:[];}catch(e){return [];}}
function saveContest(a){try{localStorage.setItem('tw_contest',JSON.stringify(a.slice(-300)));}catch(e){}}
function addContestEntry(st){
  if(!cur||!st) return;
  var now=Date.now(), wk=weekKey(new Date(now)), all=readContest(), idx=-1, i;
  for(i=all.length-1;i>=0;i--){ if(all[i].i===cur.id&&all[i].wk===wk){ idx=i; break; } }
  var e={i:cur.id,n:cur.name,c:cur._c||cat,wk:wk,s:st,t:now,nm:(kidName()||'').slice(0,18)};
  if(idx>=0){ if(all[idx].s>=st) return; all[idx]=e; } else all.push(e);
  saveContest(all);
  lbPush();
}
function contestRows(){
  var wk=weekKey(new Date());
  var all=readContest().filter(function(e){return e.wk===wk;});
  all.sort(function(a,b){return (b.s-a.s)||(a.t-b.t);});
  return all;
}
function weekStars(){var r=contestRows(),n=0;r.forEach(function(e){n+=e.s});return n;}
function shareScore(){
  var rows=contestRows(), me=0;
  rows.forEach(function(r){ me+=r.s; });
  var txt='أنا في مسابقة ألواني 🎨 جمعت '+me+' نجمة الأسبوع ده'+(rows.length?' في '+rows.length+' رسمة':'')+'! جرّب تلعب معايا: https://elsayed1334.github.io/talween/';
  if(navigator.share){ navigator.share({title:'مسابقة ألواني',text:txt}).catch(function(){}); return; }
  window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank');
}
function renderContest(){
  var box=el('contestBody'); if(!box) return;
  var now=new Date(), end=weekEnd(now);
  var left=Math.max(0,Math.ceil((end.getTime()-now.getTime())/86400000));
  var rows=contestRows();
  var t=THEME_POOL[((weekIndex(now)%THEME_POOL.length)+THEME_POOL.length)%THEME_POOL.length];
  var h='';
  h+='<div class="card"><div class="mtitle">مسابقة الأسبوع 🏆</div>'+
     '<p class="mhint">كل أسبوع رسمة مميزة، واللي يجمع نجوم أكتر يطلع أول لوحة المتصدرين. الأسبوع بيبدأ من جديد كل يوم اثنين.</p>'+
     '<div class="wrow"><span>باقي '+left+' يوم</span><span>نجومك الأسبوع ده: <b>'+weekStars()+'</b></span></div>'+
     '<div class="theme" id="themeBox"><div class="thint">بجهّز رسمة الأسبوع…</div></div>'+
     '<button class="btn" id="shareScore">📣 شارك نتيجتك</button></div>';
  h+='<div class="card" style="margin-top:12px"><div class="mtitle">لوحة المتصدرين — كل الأطفال</div>'+
     '<p class="mhint">أعلى ١٠ أطفال الأسبوع ده، والنجوم بتتصفّر كل يوم اثنين. اللي بيظهر اسم الطفل اللي هو كتبه بس — مفيش إيميل ولا موبايل ولا صورة.</p>'+
     '<div class="lbstatus" id="lbStatus">بنوصل بالسيرفر…</div>'+
     '<div class="board" id="lbList"><div class="hint-line">بجيب النتائج…</div></div>'+
     '<div class="lbname">اسمك الحالي: <b id="lbMe">'+(esc(cleanName(kidName()))||'لسه مش مكتوب')+'</b> <button class="lnk" id="lbRename">غيّره</button></div>'+
     '</div>';
  h+='<div class="card" style="margin-top:12px"><div class="mtitle">نجومك على الجهاز</div><p class="mhint">احتياطي بيشتغل من غير نت — نجومك المحفوظة على الجهاز ده.</p>';
  if(!rows.length){
    h+='<div class="hint-line">لسه مفيش نجوم محفوظة على الجهاز. لوّن رسمة واحفظها.</div>';
  }else{
    h+='<div class="board">';
    rows.slice(0,10).forEach(function(r,idx){
      var medal=idx===0?'🥇':idx===1?'🥈':idx===2?'🥉':String(idx+1);
      h+='<div class="brow'+(idx===0?' gold':'')+'"><div class="rk">'+medal+'</div><div class="bn">'+esc(r.nm||'بطل الألوان')+'<span class="bn2">'+esc(r.n||'رسمة')+'</span></div><div class="bs">'+r.s+' ⭐</div></div>';
    });
    h+='</div>';
  }
  h+='</div>';
  box.innerHTML=h;
  var sb=el('shareScore'); if(sb) sb.onclick=shareScore;
  var rb=el('lbRename'); if(rb) rb.onclick=openNameModal;
  lbSync();
  loadCat(t[0],function(){
    var arr=CATS_DATA[t[0]]||[], d=arr.length?arr[t[1]%arr.length]:null;
    var tb=el('themeBox'); if(!tb) return;
    if(!d){ tb.innerHTML='<div class="hint-line">مش قادر أحمّل رسمة الأسبوع دلوقتي.</div>'; return; }
    d._c=t[0];
    tb.innerHTML='<div class="thcard"><svg viewBox="0 0 400 400"><g fill="none" stroke="#111" stroke-width="'+sw()+'" stroke-linecap="round" stroke-linejoin="round">'+d.svg+'</g></svg>'+
      '<div class="thn">رسمة الأسبوع: '+esc(d.name)+'</div></div>'+
      '<button class="btn" id="themeGo">🎨 لوّن رسمة الأسبوع</button>';
    var go=el('themeGo'); if(go) go.onclick=function(){ openDrawing(d); };
  });
}
/* ---------- الصوت ---------- */
function setVoice(v){ voiceOn=v; try{ localStorage.setItem('tw_voice',v?'1':'0'); }catch(e){} paintMute(); }
function paintMute(){ var b=el('muteBtn'); if(b){ b.textContent=voiceOn?'🔊':'🔇'; b.title=voiceOn?'الصوت شغال':'الصوت مقفول'; } }
function arVoice(){
  if(!window.speechSynthesis||!speechSynthesis.getVoices) return null;
  var vs=speechSynthesis.getVoices()||[];
  for(var i=0;i<vs.length;i++){ if(/^ar/i.test(vs[i].lang||'')) return vs[i]; }
  return null;
}
function speak(txt){
  if(!txt) return false;
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){ toast('جهازك مش بيدعم الصوت'); return false; }
  try{
    speechSynthesis.cancel();
    var u=new SpeechSynthesisUtterance(txt);
    var v=arVoice();
    if(v){ u.voice=v; u.lang=v.lang; } else u.lang='ar-SA';
    u.rate=0.95; u.pitch=1.15;
    speechSynthesis.speak(u);
    return true;
  }catch(e){ return false; }
}
function starsWord(n){ if(n>=3)return 'تلات نجوم'; if(n===2)return 'نجمتين'; if(n===1)return 'نجمة واحدة'; return ''; }
function praiseText(st){
  var nm=(kidName()||'').trim();
  var dname=cur?cur.name:'الرسمة';
  var w=starsWord(st);
  var s='برافو'+(nm?' يا '+nm:'')+'! لوّنت '+dname;
  if(w) s+=' وخدت '+w; else s+='، كمّل التلوين وهتاخد نجوم';
  return s;
}
function sayPraise(){
  var st=parseInt(el('saveModal').dataset.stars||'0',10)||0;
  if(!speak(praiseText(st))) toast('مفيش صوت عربي على الجهاز');
}
/* ---------- اسم الطفل (أول مرة) ---------- */
function openNameModal(){
  var m=el('nameModal'); if(!m) return;
  var f=el('firstNm'); if(f) f.value=kidName();
  m.classList.add('show');
  setTimeout(function(){ try{ if(f) f.focus(); }catch(e){} },150);
}
function closeNameModal(){ var m=el('nameModal'); if(m) m.classList.remove('show'); }
function saveFirstName(){
  var f=el('firstNm'), v=cleanName(f?f.value:'');
  if(!v){ if(f) f.focus(); return; }
  setKidName(v);
  closeNameModal();
  if(el('kidName')) el('kidName').value=v;
  paintHeaderStars(); renderBoard();
  if(el('lbMe')) el('lbMe').textContent=v;
  lbPush();
  if(document.getElementById('view-contest').classList.contains('active')) renderContest();
  toast('أهلاً يا '+v);
}
document.querySelectorAll('.tab').forEach(function(t){
  t.onclick=function(){
    document.querySelectorAll('.tab').forEach(function(x){x.classList.remove('active')});
    t.classList.add('active');
    var v=t.dataset.v;
    if(v==='board')renderBoard();
    if(v==='contest')renderContest();
    show(v);
    try{ history.replaceState(null,'','#'+v); }catch(e){}
  };
});
el('backBtn').onclick=function(){ show('list'); };
el('undoBtn').onclick=undo;
el('clearBtn').onclick=clearAll;
el('saveBtn').onclick=saveImage;
el('closeSave').onclick=function(){ el('saveModal').classList.remove('show'); };
el('waBtn').onclick=shareWhatsApp;
el('certBtn').onclick=makeCertificate;
var _sb=el('sayBtn'); if(_sb) _sb.onclick=sayPraise;
var _mb=el('muteBtn'); if(_mb) _mb.onclick=function(){ setVoice(!voiceOn); if(voiceOn) speak('الصوت شغال'); };
el('kidName').oninput=function(){
  setKidName(this.value);
  if(!el('saveModal').classList.contains('show'))return;
  if(modalMode==='cert')makeCertificate(); else refreshArtImage();
};
el('shareBtn').onclick=function(){
  var u=location.href,b=this;
  if(navigator.share){ navigator.share({title:'ألواني',url:u}).catch(function(){}); }
  else if(navigator.clipboard){ navigator.clipboard.writeText(u); b.textContent='اتنسخ اللينك ✓'; setTimeout(function(){b.textContent='مشاركة التطبيق'},1800); }
};
document.querySelectorAll('.cp').forEach(function(b){
  b.onclick=function(){
    if(navigator.clipboard){ navigator.clipboard.writeText(b.dataset.v); b.textContent='تم ✓'; setTimeout(function(){b.textContent='نسخ'},1500); }
  };
});

var _fns=el('firstNmSave'); if(_fns) _fns.onclick=saveFirstName;
var _fnk=el('firstNmSkip'); if(_fnk) _fnk.onclick=function(){ closeNameModal(); };
var _fni=el('firstNm'); if(_fni) _fni.onkeydown=function(ev){ if(ev.key==='Enter'){ ev.preventDefault(); saveFirstName(); } };
var _nmc=el('nameModal'); if(_nmc) _nmc.onclick=function(ev){ if(ev.target===_nmc) closeNameModal(); };
window.addEventListener('online',function(){ lbPush(); });
renderCats(); renderGrid(); renderPalette(); renderSizes(); paintHeaderStars(); renderBoard(); renderLevels(); paintMute();
if(!cleanName(kidName())) setTimeout(openNameModal,700);
(function(){
  var h=(location.hash||'').replace('#','');
  if(h==='contest'||h==='board'||h==='support'||h==='list'){
    var b=document.querySelector('.tab[data-v="'+h+'"]'); if(b) b.click();
  }
})();
if(window.speechSynthesis&&speechSynthesis.addEventListener){ speechSynthesis.addEventListener('voiceschanged',function(){}); }
var _pb=el('packBtn'); if(_pb) _pb.onclick=exportTeacherPack;
var _db=el('pdfBtn'); if(_db) _db.onclick=exportCurrentPDF;
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(function(){}); }
})();
