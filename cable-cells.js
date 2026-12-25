/* Excel-style cells for the cable tables: arrow keys, selecting, copy, cut, paste, clear and fill down. cableTools() calls it each time a
   table is drawn. The place is kept as row numbers, so the selection goes on after a change. Grey cells can be copied, never changed. */
let cableSel=null,cableTyping=false,cableDrag=null;
function cableCells({sheet,keys,rows,table,trs,idKey,label,plural,locked,keep,done,paste}){
 const wrap=table.parentNode,body=table.tBodies[0],id=activeEcrStorageKey+'|'+sheet;
 if(!cableSel||cableSel.id!==id||cableSel.n!==rows.length||!keys.includes(cableSel.k)||!keys.includes(cableSel.k2)){const top=cableSel?.id===id&&cableSel;cableSel={id,n:rows.length,i:-1,k:keys[0],i2:-1,k2:keys[0],on:false,x:top?top.x:0,y:top?top.y:0};}
 const sel=cableSel,td=(i,k)=>trs[i]?.cells[keys.indexOf(k)+1],can=c=>!!c?.dataset.editField,shown=()=>[...body.rows].filter(t=>!t.hidden).map(t=>trs.indexOf(t));
 const area=()=>{const order=shown(),r=order.indexOf(sel.i),r9=order.includes(sel.i2)?order.indexOf(sel.i2):r,c=keys.indexOf(sel.k),c9=keys.indexOf(sel.k2);return r<0?null:{order,r,c,r9,c9,r1:Math.min(r,r9),r2:Math.max(r,r9),c1:Math.min(c,c9),c2:Math.max(c,c9)};};
 const many=s=>s.r1!==s.r2||s.c1!==s.c2,each=(s,fn)=>{for(let r=s.r1;r<=s.r2;r++)for(let c=s.c1;c<=s.c2;c++)fn(s.order[r],keys[c],r,c);},text=(i,k)=>String(rows[i][k]??'');
 const paint=()=>{
  table.querySelectorAll('.insel,.infill').forEach(e=>e.classList.remove('insel','infill'));table.querySelectorAll('.fillh').forEach(e=>e.remove());const s=sel.on&&area();if(!s)return;
  if(many(s))each(s,(i,k)=>td(i,k).classList.add('insel'));if(cableDrag?.to>s.r2)each({...s,r1:s.r2+1,r2:cableDrag.to},(i,k)=>td(i,k).classList.add('infill'));
  if(!cableTyping){const h=document.createElement('i');h.className='fillh';h.contentEditable='false';h.title='Drag down to repeat the value';td(s.order[s.r2],keys[s.c2]).append(h);}
 };
 const select=c=>getSelection().selectAllChildren(c);
 const go=(i,k,extend)=>{const c=td(i,k);if(extend){sel.i2=i;sel.k2=k;paint();c.scrollIntoView({block:'nearest',inline:'nearest'});return;}if(!can(c))return;Object.assign(sel,{i,k,i2:i,k2:k,on:true});cableTyping=false;c.focus({preventScroll:true});c.scrollIntoView({block:'nearest',inline:'nearest'});select(c);paint();};
 /* Writes many cells as one step. */
 const write=(edits,said)=>{const ok=edits.filter(([i,k])=>!locked(rows[i],k)),left=edits.length-ok.length,now=ok.filter(([i,k,v])=>text(i,k)!==v);
  if(!now.length){if(left)notify('The grey cells come from the layout and were not changed.',true);return;}keep();now.forEach(([i,k,v])=>rows[i][k]=v);done(plural(now.length,'cell')+' '+said+'.'+(left?' '+plural(left,'grey cell')+' left as '+(left===1?'it was':'they were')+'.':''));};
 const clear=()=>{const s=area(),e=[];if(s){each(s,(i,k)=>e.push([i,k,'']));write(e,'cleared');}};
 const counts=k=>sheet!=='Route_Segments'&&(k===idKey||['Tag','Service'].includes(k));
 const fill=to=>{const s=area();if(!s||to<=s.r2)return;const n=s.r2-s.r1+1,e=[];each({...s,r1:s.r2+1,r2:to},(i,k,r)=>{const v=text(s.order[s.r1+(r-s.r1)%n],k),m=n===1&&counts(k)&&v.match(/^(.*?)(\d+)$/);e.push([i,k,m?m[1]+String(+m[2]+r-s.r2).padStart(m[2].length,'0'):v]);});Object.assign(sel,{i:s.order[s.r1],k:keys[s.c1],i2:s.order[to],k2:keys[s.c2]});write(e,'filled');};
 const copy=s=>{const out=[];for(let r=s.r1;r<=s.r2;r++)out.push(keys.slice(s.c1,s.c2+1).map(k=>{const v=text(s.order[r],k);return /[\t\n"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join('\t'));return out.join('\n');};
 const at=e=>{const c=e.closest?.('tbody td');return c&&table.contains(c)&&!c.classList.contains('num')?{i:trs.indexOf(c.parentNode),k:keys[c.cellIndex-1],c}:null;};
 table.addEventListener('mousedown',e=>{
  if(e.button)return;if(e.target.matches('.fillh')){e.preventDefault();cableDrag={fill:true,to:-1};return;}const p=at(e.target);if(!p)return;
  if(e.shiftKey&&sel.on){e.preventDefault();cableTyping=false;go(p.i,p.k,true);return;}if(!can(p.c))return;
  if(sel.on&&p.i===sel.i&&p.k===sel.k&&p.c===document.activeElement){Object.assign(sel,{i2:p.i,k2:p.k});cableTyping=true;paint();return;}
  e.preventDefault();cableDrag={fill:false};go(p.i,p.k);},true);
 table.addEventListener('focusin',e=>{const p=at(e.target);sel.on=!!p;if(p&&(p.i!==sel.i||p.k!==sel.k)){Object.assign(sel,{i:p.i,k:p.k,i2:p.i,k2:p.k});cableTyping=false;select(p.c);}sel.was=p?p.c.innerText:'';paint();});
 table.addEventListener('focusout',e=>{if(e.relatedTarget&&!table.contains(e.relatedTarget)){sel.on=false;paint();}});
 table.addEventListener('input',e=>{if(e.target.dataset.editField&&!cableTyping){cableTyping=true;Object.assign(sel,{i2:sel.i,k2:sel.k});paint();}});
 table.addEventListener('keydown',e=>{
  const f=e.target;if(!f.dataset.editField||e.altKey||e.isComposing)return;const s=area();if(!s)return;const k=e.key,mod=e.ctrlKey||e.metaKey,x=e.shiftKey,run=fn=>{e.preventDefault();e.stopImmediatePropagation();fn();},maxR=s.order.length-1,maxC=keys.length-1;
  const move=(dr,dc)=>run(()=>{let r=x?s.r9:s.r,c=x?s.c9:s.c,hit=null;const okay=()=>r>=0&&c>=0&&r<=maxR&&c<=maxC;for(r+=dr,c+=dc;okay();r+=dr,c+=dc)if(x||can(td(s.order[r],keys[c]))){hit=[r,c];if(!mod)break;}if(hit)go(s.order[hit[0]],keys[hit[1]],x);});
  if(k==='Escape'){run(()=>{if(cableTyping){f.innerText=sel.was;f.dispatchEvent(new Event('input',{bubbles:true}));cableTyping=false;select(f);}Object.assign(sel,{i2:sel.i,k2:sel.k});paint();});return;}
  if(k==='ArrowUp'||k==='ArrowDown'){move(k==='ArrowUp'?-1:1,0);return;}if(cableTyping)return;
  if(k==='ArrowLeft'||k==='ArrowRight')move(0,k==='ArrowLeft'?-1:1);
  else if(k==='Home'||k==='End')run(()=>{const c=keys.map((q,n)=>n).filter(n=>x||can(td(sel.i,keys[n]))),r=mod?(k==='Home'?0:maxR):x?s.r9:s.r;go(s.order[r],keys[k==='Home'?c[0]:c[c.length-1]],x);});
  else if(k==='F2')run(()=>{cableTyping=true;Object.assign(sel,{i2:sel.i,k2:sel.k});paint();getSelection().collapse(f,f.childNodes.length);});
  else if(k==='Delete'||k==='Backspace')run(clear);
  else if(mod&&k.toLowerCase()==='d')run(()=>{const e=[];each({...s,r1:s.r1+1},(i,q)=>e.push([i,q,text(s.order[s.r1],q)]));if(e.length)write(e,'filled');});
  else if(mod&&k.toLowerCase()==='a')run(()=>{go(s.order[maxR],keys[maxC],true);sel.i=s.order.find(i=>can(td(i,keys[0])))??sel.i;if(can(td(sel.i,keys[0])))sel.k=keys[0];const c=td(sel.i,sel.k);c.focus({preventScroll:true});sel.i2=s.order[maxR];sel.k2=keys[maxC];paint();});
  else if(mod&&k.toLowerCase()==='z')run(()=>document.getElementById(x?'cableRedo':'cableUndo').click());else if(mod&&k.toLowerCase()==='y')run(()=>document.getElementById('cableRedo').click());},true);
 const mine=e=>e.target.dataset?.editField&&!cableTyping&&area();
 table.addEventListener('copy',e=>{const s=mine(e);if(s){e.preventDefault();e.clipboardData.setData('text/plain',copy(s));}});
 table.addEventListener('cut',e=>{const s=mine(e);if(s){e.preventDefault();e.clipboardData.setData('text/plain',copy(s));clear();}});
 // One value fills the selection. A block starts at its first cell.
 table.addEventListener('paste',e=>{const s=mine(e);if(!s||!many(s))return;const cells=readCells(e.clipboardData.getData('text'));e.preventDefault();e.stopImmediatePropagation();if(!cells.length)return;
  if(cells.length===1&&cells[0].length===1){const l=[];each(s,(i,k)=>l.push([i,k,cells[0][0].trim()]));write(l,'pasted');}else paste(cells,s.order[s.r1],keys[s.c1]);},true);
 cableCells.move=e=>{const box=wrap.getBoundingClientRect();if(e.clientY>box.bottom-40)wrap.scrollTop+=14;else if(e.clientY<box.top+60)wrap.scrollTop-=14;const p=at(document.elementFromPoint(e.clientX,e.clientY)||body),s=area();if(!p||!s)return;e.preventDefault();if(cableDrag.fill)cableDrag.to=Math.max(s.r2,s.order.indexOf(p.i));else{sel.i2=p.i;sel.k2=p.k;}paint();};
 cableCells.drop=()=>{const d=cableDrag;cableDrag=null;if(d.fill)fill(d.to);paint();};
 wrap.addEventListener('scroll',()=>{sel.x=wrap.scrollLeft;sel.y=wrap.scrollTop;});
 return()=>{wrap.scrollLeft=sel.x;wrap.scrollTop=sel.y;const {i,k,i2,k2}=sel;if(sel.on&&document.hasFocus()&&can(td(i,k))&&!trs[i].hidden&&(!document.activeElement||document.activeElement===document.body)){go(i,k);sel.i2=i2;sel.k2=k2;paint();}};
}
document.addEventListener('mousemove',e=>{if(!cableDrag)return;if(e.buttons&1)cableCells.move(e);else cableCells.drop();});
document.addEventListener('mouseup',()=>{if(cableDrag)cableCells.drop();});
