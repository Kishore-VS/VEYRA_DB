/* ---------- app: shell, routing, right panel, refresh loop ---------- */
const ORDER=["overview","live","hr","spo2","ecg","gsr","gps","trends","checkin","reports","settings"],TABS=["overview","live","checkin","reports"];
const SHORT={overview:"Overview",live:"Live",checkin:"Check-in",reports:"Reports"};
let view=null,viewKey="";
function buildShell(){
  $("#nav").innerHTML=ORDER.map(k=>`<a href="#/${k}" data-nav="${k}" title="${VIEWS[k].title}">${icon(VIEWS[k].icon)}<span>${VIEWS[k].title}</span></a>`).join("");
  $("#tabs").innerHTML=TABS.map(k=>`<a href="#/${k}" data-nav="${k}">${icon(VIEWS[k].icon)}<span>${SHORT[k]}</span></a>`).join("")+`<button type="button" data-act="menu">${icon("menu")}<span>More</span></button>`;
  $$("[data-ic]").forEach(e=>e.insertAdjacentHTML("afterbegin",icon(e.dataset.ic)));
  try{if(localStorage.getItem("veyra:fold")==="1")document.body.classList.add("fold")}catch(e){}
  foldLabel();
}
function foldLabel(){const f=document.body.classList.contains("fold"),b=$("[data-act=fold]");b.setAttribute("aria-expanded",!f);b.setAttribute("aria-label",f?"Expand the menu":"Collapse the menu")}
function route(focus){
  const k=(location.hash.match(/^#\/(\w+)/)||[])[1],key=VIEWS[k]&&ORDER.includes(k)?k:"overview";
  if(key===viewKey)return;
  if(view)view.unmount();
  viewKey=key;view=VIEWS[key];
  const el=$("#view");el.innerHTML="";const box=document.createElement("div");box.className="page";el.appendChild(box);
  view.mount(box);setPoll(view.poll);
  $$("[data-nav]").forEach(a=>{if(a.dataset.nav===key)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  document.title=view.title+" · VEYRA Health";
  closeDrawers(false);refresh();scrollTo(0,0);
  if(focus){const h=$("h1",box);if(h)h.focus({preventScroll:true})}
}
function refresh(){
  const box=$("#view .page");if(!box)return;
  const c=connStatus(),demo=isDemo(),githubPages=isGitHubPages();
  document.body.dataset.conn=c;
  setHTML($("#devst"),`<span class="dot t-${c}"><i></i></span><span class="dtx"><b>${esc(deviceName())}</b><small>${c==="live"?"Connected":TAG[c]} · ${esc(deviceIp())}</small></span>`);
  setText($("#uname"),(S&&S.wearer)||"Set up profile");
  $("#demobar").hidden=!(demo||githubPages);setText($("#demobar"),githubPages
    ?"PUBLIC SITE: no wearable is connected. Join VEYRA-01 Wi-Fi and open http://192.168.4.1 for live readings."
    :demo?"DEMO DATA: this is a simulator or saved copy, not a wearer. Readings shown are not real measurements.":"");
  setHTML($("#topst"),tag(c,c==="live"?"Connected":""));
  view.update(box);updatePanel();
}
function updatePanel(){
  const p=$("#panel-body");if(!p)return;
  const c=connStatus(),a=S&&S.alert,lv=a?a.level:"";
  const vit=["hr","spo2","temp"].map(k=>{const q=metric(k);return`<li><span>${q.m.name}</span><b>${f1(q.v,q.m.dec)} <small>${q.m.unit}</small></b>${q.status==="live"?"":`<em>${TAG[q.status]}</em>`}</li>`}).join("");
  const last=S&&list(S.last20)[S.last20.length-1],ab=list(S&&S.abnormal20).slice().sort((x,y)=>y.t-x.t).slice(0,3),ck=checkinHistory()[0],ob=observations();
  setHTML(p,`<section><h3>Summary</h3>${a?`<p class="sum lv-${esc(lv)}"><i></i>${esc(LEVEL[lv]||lv)}</p><p class="mut">${esc(a.reasons&&a.reasons[0]||a.advice)}${list(a.reasons).length>1?` and ${a.reasons.length-1} more`:""}</p>${c==="live"?"":'<p class="mut">From the last data received, not current.</p>'}`:'<p class="mut">Available once the device is connected.</p>'}</section>
   <section><h3>Latest vital readings</h3><ul class="kv">${vit}</ul>${last?`<p class="mut">Last stored reading ${fmt(last.t)}</p>`:""}</section>
   <section><h3>Recent unusual readings</h3>${ab.length?`<ul class="ab">${ab.map(r=>`<li><span>${fmt(r.t)}</span>${scoreTag(r.score)}<p>${esc(r.why)}</p></li>`).join("")}</ul>`:`<p class="mut">${S?"None stored on the device.":"--"}</p>`}</section>
   <section><h3>Check-in</h3>${ck?`<p>${ck.t?"Last check-in "+fmt(ck.t):"Last check-in, time unknown"}</p><p class="mut">${esc([...ck.symptoms.map(k=>SYMPTOMS[k]||k),...ck.extra.map(k=>(EXTRA[k]||k).replace(" (describe in notes)",""))].join(", ")||"No symptoms ticked")}</p>`:`<p class="mut">${S?"No check-in yet.":"--"}</p>`}<a class="link" href="#/checkin">New check-in</a></section>
   <section><h3>Observations <small>derived from readings</small></h3>${ob.length?`<ul class="obs">${ob.map(o=>`<li>${esc(o)}</li>`).join("")}</ul>`:`<p class="mut">${c==="live"?"Nothing to report.":"Shown while live data is received."}</p>`}</section>
   <section><h3>Device</h3><p>${tag(c,c==="live"?"Connected":"")}</p><p class="mut">${esc(connText())}${Conn.lastOk?"<br>Last data "+clock(Conn.lastOk):""}</p></section>`);
}
let opener=null;
function openDrawer(cls){opener=document.activeElement;document.body.classList.add(cls);const d=$(cls==="menu"?"#side":"#panel");const f=$("a,button",d);if(f)f.focus()}
function closeDrawers(back){const was=document.body.classList.contains("menu")||document.body.classList.contains("panel-open");document.body.classList.remove("menu","panel-open");if(back&&was&&opener)opener.focus()}
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-act]");if(!t)return;
  const a=t.dataset.act;
  if(a==="retry")retryNow();
  else if(a==="pause")setPaused(!Conn.paused);
  else if(a==="menu")openDrawer("menu");
  else if(a==="summary")openDrawer("panel-open");
  else if(a==="close")closeDrawers(true);
  else if(a==="fold"){const f=document.body.classList.toggle("fold");foldLabel();try{localStorage.setItem("veyra:fold",f?"1":"0")}catch(x){}}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDrawers(true)});
$("#side").addEventListener("click",e=>{if(e.target.closest("a"))closeDrawers(false)});
$("#panel").addEventListener("click",e=>{if(e.target.closest("a"))closeDrawers(false)});
addEventListener("hashchange",()=>route(true));
buildShell();route(false);poll();setInterval(refresh,1000);
