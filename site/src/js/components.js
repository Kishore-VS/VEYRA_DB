/* ---------- shared components ---------- */
function vitalCard(k,href){
  const m=METRICS[k];
  return `<article class="vital" data-k="${k}" style="--c:${m.color}"><header><h3>${href?`<a href="${href}">${m.name}</a>`:m.name}</h3><span data-tag></span></header>
   <p class="val"><b data-num>--</b> <span>${m.unit}</span></p><div class="spark" data-spark></div><footer><span data-note></span><span class="src">${m.part}</span></footer></article>`;
}
function updateVitals(root){
  $$(".vital",root).forEach(el=>{
    const k=el.dataset.k,q=metric(k);
    setHTML($("[data-tag]",el),tag(q.status));
    const num=$("[data-num]",el),had=isNum(num._v);tween(num,q.v,q.m.dec);
    if(!had&&isNum(q.v)&&q.status==="live"){el.classList.remove("arrive");void el.offsetWidth;el.classList.add("arrive")}
    el.dataset.s=q.status;
    setText($("[data-note]",el),q.v===null&&q.last&&q.status!=="connecting"?`${q.note}. Last ${f1(q.last.v,q.m.dec)} at ${clock(q.last.at)}`:q.note);
    sparkline($("[data-spark]",el),streams[k],q.m.color,180000);
  });
}
function card(title,body,{sub="",right="",cls=""}={}){return `<section class="card ${cls}"><header class="ch"><div><h2>${title}</h2>${sub?`<p>${sub}</p>`:""}</div>${right}</header>${body}</section>`}
function alertBanner(){
  if(!S)return"";
  const a=S.alert||{level:"NONE",reasons:[],advice:""},lv=(S.live||{}).level,cs=connStatus();
  const old=cs!=="live"?`<p class="asof">From data received ${clock(Conn.lastOk)}. Not current.</p>`:"";
  const livePart=lv==="AMBER"||lv==="RED"?`<p class="lvl">Live alarm on the device: <b>${lv}</b>${lv==="RED"?" (SOS, fall, or pulse up with oxygen down)":" (a live reading has broken a device rule for 3 checks in a row)"}</p>`:"";
  return `<section class="alert lv-${esc(a.level)}" role="status"><div><h2>${esc(LEVEL[a.level]||a.level)}</h2>${list(a.reasons).length?`<ul>${a.reasons.map(r=>`<li>${esc(r)}</li>`).join("")}</ul>`:""}<p>${esc(a.advice)}</p>${livePart}${old}</div><small>Device warning rules (prototype, not a diagnosis)</small></section>`;
}
function scoreTag(s){return `<span class="sc ${s>=5?"s5":s>=3?"s3":s>=1?"s1":"s0"}">${esc(s)}</span>`}
function readingTable(rows,empty){
  if(!rows.length)return `<p class="empty">${empty}</p>`;
  return `<div class="scroll" tabindex="0" role="region" aria-label="Readings table"><table><thead><tr><th>Date</th><th class="n">Pulse<small>bpm</small></th><th class="n">SpO₂<small>%</small></th><th class="n">Skin<small>°C</small></th><th class="n">Rise<small>°C</small></th><th class="n">Score</th><th>Device notes</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${fmt(r.t)}</td><td class="n">${f1(r.hr,0)}</td><td class="n">${f1(r.spo2,0)}</td><td class="n">${f1(r.temp,1)}</td><td class="n">${signed(r.rise,1)}</td><td class="n">${scoreTag(r.score)}</td><td class="why">${esc(r.why||"")}</td></tr>`).join("")}</tbody></table></div>`;
}
function checkinItem(c){
  const sy=c.symptoms.map(k=>SYMPTOMS[k]||k),ex=c.extra.map(k=>(EXTRA[k]||k).replace(" (describe in notes)",""));
  return `<li><div class="cih"><b>${fmt(c.t)}</b><span>${c.days} day${c.days===1?"":"s"}</span></div>
   ${sy.length?`<p>${sy.map(esc).join("<br>")}</p>`:`<p class="mut">No listed symptom ticked</p>`}
   ${ex.length?`<p>${ex.map(esc).join(", ")}</p>`:""}${c.notes?`<p class="note">${esc(c.notes)}</p>`:""}
   <p class="where">${c.onDevice?"On the device":"No longer on the device, kept in this browser"}${c.onDevice&&c.local?" · extra details in this browser":""}</p></li>`;
}
// Facts worked out from sensor values. No judgement beyond the device's own documented rules.
function observations(){
  if(!S)return[];
  const out=[],B=S.baseline||{},d=(k,b,u,dec)=>{const q=metric(k);if(q.status==="live"&&isNum(b)&&isNum(q.v)){const x=q.v-b;out.push(Math.abs(x)<Math.pow(10,-dec)/2?`${METRICS[k].name} equals the learned normal (${f1(b,dec)}${k==="spo2"?" %":" "+u})`:`${METRICS[k].name} is ${f1(Math.abs(x),dec)} ${u} ${x>0?"above":"below"} the learned normal (${f1(b,dec)}${k==="spo2"?" %":" "+u})`)}};
  d("hr",B.hr,"bpm",0);d("spo2",B.spo2,"point(s)",0);d("temp",B.temp,"°C",1);
  if(!B.ready)out.push("The device is still learning this wearer's normal values");
  SENSOR_LIST.slice(0,5).forEach(([k,n])=>{const s=sensorState(k);if(s&&!s.ok)out.push(k==="ecg_leads_connected"?"ECG electrodes are off":n+" is not detected")});
  return out;
}
function freezeButton(el,st){$("[data-freeze]",el).onclick=e=>{const on=!st.frozenAt;st.frozenAt=on?st.end():0;e.target.setAttribute("aria-pressed",on);e.target.textContent=on?"Resume":"Freeze"}}
function segmented(name,opts,val){return `<div class="seg" role="group" aria-label="${name}">${opts.map(([v,l])=>`<button type="button" data-${name}="${v}" aria-pressed="${String(v)===String(val)}">${l}</button>`).join("")}</div>`}
function pickSeg(root,name,cb){$$(`[data-${name}]`,root).forEach(b=>b.onclick=()=>{$$(`[data-${name}]`,root).forEach(x=>x.setAttribute("aria-pressed",String(x===b)));cb(b.dataset[name])})}
const DEV_RULES={temp:b=>isNum(b.temp)?[{v:b.temp+1,label:"device fever rule: normal +1 °C"}]:[],spo2:()=>[{v:92,label:"device low-oxygen rule: 92 %"}],hr:()=>[{v:120,label:"device high-pulse rule: 120 bpm"}]};
function storedTrend(host,k,height){
  const m=METRICS[k],B=(S&&S.baseline)||{};
  trendChart(host,{points:list(S&&S.last20).map(r=>({t:r.t,v:r[k],note:r.why})),name:m.name,color:m.color,unit:m.unit,dec:m.dec,minSpan:k==="temp"?1:6,max:k==="spo2"?100:0,baseline:B[k],rules:DEV_RULES[k](B),height,gap:S?S.interval_min*60*2.5:0,empty:S?"":"Waiting for the device's stored readings."});
}
