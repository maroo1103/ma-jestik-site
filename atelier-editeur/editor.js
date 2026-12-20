(() => {
const $=s=>document.querySelector(s),stage=$('#stage'),empty=$('#empty'),properties=$('#properties'),undo=$('#undo'),redo=$('#redo');
let selected=[],history=[],future=[],restoring=false,addType=null,gesture=null,suppressClick=false;
const page=()=>stage.querySelector('.demo-page');
const save=()=>{if(restoring)return;const h=stage.innerHTML;if(history.at(-1)!==h)history.push(h);if(history.length>60)history.shift();future=[];undo.disabled=history.length<2;redo.disabled=!future.length;try{localStorage.setItem('majestik-editor-draft-v2',h)}catch{}$('#save-state').textContent='Brouillon enregistré localement'};
const showEmpty=()=>{empty.hidden=false;properties.hidden=true};
const hex=v=>{const m=v.match(/\d+/g);return m&&m.length>=3?'#'+m.slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join(''):null};
function deselect(){stage.querySelectorAll('.selected').forEach(n=>{n.classList.remove('selected');n.querySelector(':scope > .resize-grip')?.remove()});selected=[]}
function select(el,additive=false){
 if(!additive)deselect();
 else if(selected.includes(el)){el.classList.remove('selected');el.querySelector(':scope > .resize-grip')?.remove();selected=selected.filter(n=>n!==el);if(!selected.length){showEmpty();return}refreshInspector();return}
 if(!selected.includes(el)){selected.push(el);el.classList.add('selected')}
 refreshInspector();
}
function refreshInspector(){
 empty.hidden=true;properties.hidden=false;
 const multi=selected.length>1, first=selected[0];
 $('#element-text').disabled=multi;$('#element-text').value=multi?selected.length+' éléments sélectionnés':first.innerText;
 const style=getComputedStyle(first);
 $('#element-color').value=hex(style.color)||'#f5f3ed';$('#element-bg').value=hex(style.backgroundColor)||'#142b3b';
 $('#element-width').value=Math.min(100,Math.max(10,Math.round(first.getBoundingClientRect().width/Math.max(1,first.parentElement.getBoundingClientRect().width)*100)));
 $('#element-size').value=parseFloat(style.fontSize)||16;$('#element-height').value=Math.max(20,Math.min(600,first.offsetHeight||150));$('#element-radius').value=parseFloat(style.borderRadius)||0;$('#element-padding').value=parseFloat(style.padding)||0;$('#element-align').value=style.textAlign||'left';
 $('#element-valign').value=style.display==='flex'?(style.justifyContent||'flex-start'):'flex-start';
 selected.forEach(el=>{if(selected.length===1&&!el.querySelector(':scope > .resize-grip')){const g=document.createElement('span');g.className='resize-grip';g.title='Redimensionner le cadre';g.addEventListener('pointerdown',startResize);el.append(g)}});
}
function target(e){return e.target.closest('[data-editable="true"],.added-element')}
stage.addEventListener('click',e=>{if(suppressClick){suppressClick=false;return}if(addType){const r=page().getBoundingClientRect();addAt(addType,e.clientX-r.left,e.clientY-r.top);return}const el=target(e);if(el&&!stage.classList.contains('preview')){e.preventDefault();e.stopPropagation();select(el,e.shiftKey)}else if(e.target===stage||e.target===page()){deselect();showEmpty()}});
stage.addEventListener('pointerdown',e=>{const el=target(e);if(!el||stage.classList.contains('preview')||addType||e.target.classList.contains('resize-grip'))return;if(e.button!==0)return;if(!selected.includes(el)){select(el,e.shiftKey);suppressClick=true}if(!selected.includes(el))return;e.preventDefault();gesture={kind:'move',items:selected.map(n=>({el:n,x:parseFloat(n.dataset.dx)||0,y:parseFloat(n.dataset.dy)||0})),x:e.clientX,y:e.clientY};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true})});
function startResize(e){e.stopPropagation();e.preventDefault();const el=selected[0];gesture={kind:'resize',el,x:e.clientX,y:e.clientY,w:el.offsetWidth,h:el.offsetHeight};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true})}
function move(e){if(!gesture)return;const g=gesture;let dx=e.clientX-g.x,dy=e.clientY-g.y;if(g.kind==='move'){if($('#snap-toggle').checked){dx=Math.round(dx/10)*10;dy=Math.round(dy/10)*10}g.items.forEach(o=>{o.el.dataset.dx=o.x+dx;o.el.dataset.dy=o.y+dy;o.el.style.transform='translate('+o.el.dataset.dx+'px,'+o.el.dataset.dy+'px)'})}else{g.el.style.width=Math.max(40,g.w+dx)+'px';g.el.style.height=Math.max(24,g.h+dy)+'px';g.el.style.minHeight='0';$('#element-width').value=Math.round(g.el.getBoundingClientRect().width/Math.max(1,g.el.parentElement.getBoundingClientRect().width)*100);$('#element-height').value=g.el.offsetHeight}}
function end(){if(gesture){gesture=null;window.removeEventListener('pointermove',move);save()}}
function addAt(type,x,y){const el=document.createElement(type==='text'?'p':type==='button'?'button':'div');el.className='added-element';el.dataset.editable='true';el.textContent=type==='text'?'Nouveau texte':type==='button'?'NOUVEAU BOUTON':'Nouveau bloc';el.style.cssText='position:absolute;left:'+x+'px;top:'+y+'px;z-index:5;display:block;margin:0;padding:18px;border:1px solid #efc078;background:#142b3b;color:#f5f3ed;border-radius:6px;min-width:100px;max-width:90%;font-size:16px;';if(type==='button')el.type='button';page().append(el);addType=null;stage.classList.remove('placing');$('#place-hint').hidden=true;select(el);save()}
function apply(fn){selected.forEach(fn);save()}
const set=(id,fn)=>$(id).addEventListener('input',e=>{if(selected.length)apply(el=>fn(el,e.target.value))});
set('#element-text',(el,v)=>{if(selected.length===1){const grip=el.querySelector(':scope > .resize-grip');el.textContent=v;if(grip)el.append(grip)}});
set('#element-color',(el,v)=>el.style.color=v);set('#element-bg',(el,v)=>el.style.background=v);set('#element-width',(el,v)=>el.style.width=v+'%');set('#element-size',(el,v)=>el.style.fontSize=v+'px');set('#element-height',(el,v)=>el.style.height=v+'px');set('#element-radius',(el,v)=>el.style.borderRadius=v+'px');set('#element-padding',(el,v)=>el.style.padding=v+'px');set('#element-align',(el,v)=>el.style.textAlign=v);
set('#element-valign',(el,v)=>{el.style.display='flex';el.style.flexDirection='column';el.style.justifyContent=v});
$('#page-bg').addEventListener('input',e=>{page().style.background=e.target.value;save()});

$('#grid-toggle').addEventListener('click',e=>{const on=stage.classList.toggle('grid-on');e.currentTarget.textContent='Grille : '+(on?'activée':'désactivée');e.currentTarget.setAttribute('aria-pressed',String(on))});
function shiftElement(el,dx,dy){const x=(parseFloat(el.dataset.dx)||0)+dx,y=(parseFloat(el.dataset.dy)||0)+dy;el.dataset.dx=x;el.dataset.dy=y;el.style.transform='translate('+x+'px,'+y+'px)'}
document.addEventListener('keydown',e=>{if(!selected.length||stage.classList.contains('preview')||e.target.matches('input,textarea,select,[contenteditable=true]'))return;const step=e.shiftKey?10:1;const moves={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};if(moves[e.key]){e.preventDefault();selected.forEach(el=>shiftElement(el,...moves[e.key]));save()}});
function bounds(){const rs=selected.map(el=>el.getBoundingClientRect());return {left:Math.min(...rs.map(r=>r.left)),right:Math.max(...rs.map(r=>r.right)),top:Math.min(...rs.map(r=>r.top)),bottom:Math.max(...rs.map(r=>r.bottom))}}
document.querySelectorAll('[data-align]').forEach(btn=>btn.addEventListener('click',()=>{if(!selected.length)return;const b=bounds(),parent=page().getBoundingClientRect(),mode=btn.dataset.align;selected.forEach(el=>{const r=el.getBoundingClientRect();let dx=0,dy=0;if(mode==='left')dx=(selected.length===1?parent.left:b.left)-r.left;if(mode==='center')dx=(selected.length===1?parent.left+parent.width/2:(b.left+b.right)/2)-(r.left+r.width/2);if(mode==='right')dx=(selected.length===1?parent.right:b.right)-r.right;if(mode==='top')dy=(selected.length===1?parent.top:b.top)-r.top;if(mode==='middle')dy=(selected.length===1?parent.top+parent.height/2:(b.top+b.bottom)/2)-(r.top+r.height/2);if(mode==='bottom')dy=(selected.length===1?parent.bottom:b.bottom)-r.bottom;shiftElement(el,dx,dy)});save()}));
$('#distribute').addEventListener('click',()=>{if(selected.length<3)return;const sorted=[...selected].sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left),rs=sorted.map(el=>el.getBoundingClientRect()),first=rs[0].left,last=rs.at(-1).right,total=rs.reduce((n,r)=>n+r.width,0),gap=(last-first-total)/(rs.length-1);let cursor=first;sorted.forEach(el=>{const r=el.getBoundingClientRect();shiftElement(el,cursor-r.left,0);cursor+=r.width+gap});save()});

document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>{addType=b.dataset.add;stage.classList.add('placing');$('#place-hint').hidden=false;$('#place-hint').textContent='Clique dans la page pour placer '+(addType==='text'?'le texte':addType==='button'?'le bouton':'le bloc')+'.'}));
$('#delete').addEventListener('click',()=>{const added=selected.filter(el=>el.classList.contains('added-element'));added.forEach(el=>el.remove());if(added.length){deselect();showEmpty();save()}});
undo.addEventListener('click',()=>{if(history.length<2)return;future.push(history.pop());restore(history.at(-1))});redo.addEventListener('click',()=>{if(!future.length)return;const h=future.pop();history.push(h);restore(h)});
function restore(h){restoring=true;stage.innerHTML=h;restoring=false;deselect();showEmpty();undo.disabled=history.length<2;redo.disabled=!future.length;try{localStorage.setItem('majestik-editor-draft-v2',h)}catch{}}
$('#preview').addEventListener('click',e=>{stage.classList.toggle('preview');e.currentTarget.textContent=stage.classList.contains('preview')?'Modifier':'Aperçu';if(stage.classList.contains('preview')){deselect();showEmpty()}});
try{const d=localStorage.getItem('majestik-editor-draft-v2');if(d)stage.innerHTML=d}catch{}history=[stage.innerHTML];undo.disabled=true;redo.disabled=true;
})();