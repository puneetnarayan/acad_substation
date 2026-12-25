/* Look and messages shared by index.html and cable-scheduling.html. */
(()=>{let t=null;try{t=localStorage.getItem("puneetCadTheme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
window.addEventListener("storage",e=>{if(e.key==="puneetCadTheme"&&e.newValue)document.documentElement.dataset.theme=e.newValue})})();
function toggleTheme(){const r=document.documentElement;r.dataset.theme=r.dataset.theme==="dark"?"light":"dark";try{localStorage.setItem("puneetCadTheme",r.dataset.theme)}catch(e){}}
// A message in the corner. Errors stay until they are closed.
function notify(message,bad=/fail|error|not |could|must|maximum|no /i.test(message)&&!/^(loaded|imported|published|created|generated|tags)/i.test(message)){
 let box=document.getElementById("toasts");if(!box){box=document.createElement("div");box.id="toasts";box.setAttribute("role","status");document.body.append(box)}
 const t=document.createElement("div"),text=document.createElement("div"),x=document.createElement("button");t.className="toast"+(bad?" bad":"");text.textContent=message;x.type="button";x.textContent="×";x.setAttribute("aria-label","Close message");x.onclick=()=>t.remove();t.append(text,x);box.append(t);
 while(box.children.length>4)box.firstChild.remove();if(!bad)setTimeout(()=>t.remove(),4000+String(message).length*45);
}
// ask(message) resolves to true or false. With input it resolves to the text, or null when cancelled.
function ask(message,{ok="Continue",danger=false,input=null}={}){
 return new Promise(resolve=>{
  const d=document.createElement("dialog");d.className="ask";d.innerHTML='<form method="dialog"><p id="askText"></p>'+(input?'<input name="v" type="password" autocomplete="off" aria-labelledby="askText">':"")+'<div class="toolbar"><button class="btn" value="no" formnovalidate>Cancel</button><button class="btn '+(danger?"danger":"primary")+'" value="yes"></button></div></form>';
  d.setAttribute("aria-labelledby","askText");d.querySelector("p").textContent=message;d.querySelector("[value=yes]").textContent=ok;
  // Enter in the text box must answer yes, although Cancel comes first.
  const v=d.querySelector("input");if(v)v.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();d.close("yes")}};
  d.onclose=()=>{const yes=d.returnValue==="yes";resolve(input?(yes?v.value:null):yes);d.remove()};document.body.append(d);d.showModal();(v||d.querySelector("[value=yes]")).focus();
 });
}
// A small form in a dialog. fields is HTML with named inputs. Resolves to {name: value}, or null when cancelled.
function askForm(title,fields,ok="Add"){
 return new Promise(resolve=>{
  const d=document.createElement("dialog");d.className="ask";d.innerHTML='<form method="dialog"><h2></h2><div class="askfields">'+fields+'</div><div class="toolbar"><button class="btn" type="button" data-no>Cancel</button><button class="btn primary" value="yes"></button></div></form>';
  d.querySelector("h2").textContent=title;d.querySelector("[value=yes]").textContent=ok;d.setAttribute("aria-label",title);d.querySelector("[data-no]").onclick=()=>d.close("no");
  d.onclose=()=>{resolve(d.returnValue==="yes"?Object.fromEntries(new FormData(d.querySelector("form"))):null);d.remove()};document.body.append(d);d.showModal();const f=d.querySelector("input,select");f.focus();f.select?.();
 });
}
// Rows and cells of text copied from Excel. Cells with line breaks or tabs come in quotes.
function readCells(text){
 const rows=[[]];let v="",q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'&&text[i+1]==='"'){v+='"';i++}else if(c==='"')q=false;else v+=c==="\n"?" ":c==="\r"?"":c}
  else if(c==='"'&&v===""&&/^"(?:[^"]|"")*"(?:[\t\r\n]|$)/.test(text.slice(i)))q=true;else if(c==="\t"){rows[rows.length-1].push(v);v=""}else if(c==="\n"){rows[rows.length-1].push(v);v="";rows.push([])}else if(c!=="\r")v+=c}
 rows[rows.length-1].push(v);return rows.filter(r=>r.some(c=>c.trim()!==""));
}
/* A list below a field or heading. fill(box, close) puts the content in. It closes on a click elsewhere, on Escape and when the page scrolls. */
let popClose=null;
function popup(anchor,fill,cls=""){
 popClose?.();const p=document.createElement("div"),a=anchor.getBoundingClientRect();p.className="pop "+cls;p.style.minWidth=Math.max(120,a.width)+"px";
 const out=e=>{if(!p.contains(e.target))close()},key=e=>{if(e.key==="Escape"){e.stopPropagation();close()}},close=()=>{p.remove();popClose=null;document.removeEventListener("pointerdown",out,true);document.removeEventListener("scroll",out,true);document.removeEventListener("keydown",key,true)};
 fill(p,close);document.body.append(p);const h=p.offsetHeight,w=p.offsetWidth;p.style.left=Math.max(4,Math.min(a.left,innerWidth-w-4))+"px";p.style.top=(a.bottom+h+4>innerHeight&&a.top-h>4?a.top-h:Math.min(a.bottom,innerHeight-h-4))+"px";
 document.addEventListener("pointerdown",out,true);document.addEventListener("scroll",out,true);document.addEventListener("keydown",key,true);popClose=close;return p;
}
/* Menu of a column heading: sort, and tick the values to show. values are texts; chosen is a Set, or null for all. */
function columnMenu(anchor,{dir,sort,values,chosen,filter,extra=[]}){
 popup(anchor,(p,close)=>{
  const add=(t,on,cls="")=>{const x=document.createElement("button");x.type="button";x.className="popitem "+cls;x.textContent=t;x.onclick=()=>{close();on()};p.append(x)};
  add("Sort ascending",()=>sort(1),dir===1?"on":"");add("Sort descending",()=>sort(-1),dir===-1?"on":"");if(dir)add("Original order",()=>sort(0));extra.forEach(([t,on])=>add(t,on));
  const list=[...new Set(values)].sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true})),box=document.createElement("div"),now=new Set(chosen||list);box.className="poplist";
  const mark=()=>{const c=[...box.querySelectorAll("input")];c[0].checked=now.size===list.length;c[0].indeterminate=now.size>0&&now.size<list.length;c.slice(1).forEach((e,i)=>e.checked=now.has(list[i]))};
  ["(All)",...list].forEach((t,i)=>{const l=document.createElement("label"),c=document.createElement("input");c.type="checkbox";c.onchange=()=>{if(!i){now.clear();if(c.checked)list.forEach(v=>now.add(v))}else c.checked?now.add(list[i-1]):now.delete(list[i-1]);mark();filter(now.size===list.length?null:new Set(now))};l.append(c,t===""?"(Blank)":String(t));box.append(l)});p.append(box);mark();
 },"colmenu");
}
