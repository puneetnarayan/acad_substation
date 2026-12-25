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
