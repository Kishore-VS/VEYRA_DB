/* ---------- views: trends, check-in, reports ---------- */
VIEWS.trends={title:"Health Trends",icon:"trends",poll:5000,range:"dev",
  mount(el){
    el.innerHTML=`<div class="hero"><div><h1 tabindex="-1">Health trends</h1><p data-src></p></div></div>
     <div class="toolbar">${segmented("range",[["dev","Device: last 20"],["3600","Browser: 1 h"],["21600","6 h"],["86400","24 h"],["604800","7 days"]],this.range)}</div>
     ${["hr","spo2","temp"].map(k=>card(METRICS[k].name,`<div data-t="${k}"></div>`,{sub:METRICS[k].unit+" · "+METRICS[k].part})).join("")}
     <div data-dev>${card("Last 20 readings",`<div data-last></div>`,{sub:"Stored on the device, newest first"})}</div>
     ${card("Most unusual readings",`<div data-ab></div>`,{sub:"Kept by the device since first use. Score 0 = normal for this wearer, 10 = very unusual."})}
     ${card("How the device scores readings",`<p>These are the prototype rules in the firmware, not clinical limits.</p><div class="scroll"><table><thead><tr><th>Sign</th><th>Rule</th></tr></thead><tbody><tr><td>Fever sign</td><td>Skin temperature 1.0 °C or more above the wearer's own normal</td></tr><tr><td>Warm</td><td>0.5 °C or more above own normal</td></tr><tr><td>Low oxygen</td><td>SpO₂ below 92 %, or 4 points or more below own normal</td></tr><tr><td>High pulse</td><td>Above 120 bpm, or 30 % or more above own normal</td></tr><tr><td>Possible allergic reaction</td><td>Pulse up 20 % or more together with SpO₂ down 3 points or more</td></tr></tbody></table></div>`)}`;
    pickSeg(el,"range",v=>{this.range=v;this.update(el)});
  },
  update(el){
    const dev=this.range==="dev";$("[data-dev]",el).hidden=!dev;
    setText($("[data-src]",el),dev?`Readings stored on the device, one every ${S?S.interval_min:"--"} min. Dashed lines are the wearer's normal and the device's rules.`:"One-minute averages of live readings recorded while this page was open in this browser.");
    const rows=dev?[]:Store.log().filter(r=>r.t>Date.now()/1000-this.range);
    $$("[data-t]",el).forEach(h=>{const k=h.dataset.t,m=METRICS[k];
      if(dev)storedTrend(h,k,220);
      else trendChart(h,{points:rows.filter(r=>isNum(r[k])).map(r=>({t:r.t,v:r[k]})),name:m.name,color:m.color,unit:m.unit,dec:m.dec,minSpan:k==="temp"?1:6,max:k==="spo2"?100:0,baseline:S&&S.baseline&&S.baseline[k],height:220,gap:180,empty:"Nothing recorded in this period. Keep this page open while the device is connected."})});
    setHTML($("[data-last]",el),S?readingTable([...list(S.last20)].reverse(),"No readings stored yet."):'<p class="empty">Waiting for the device.</p>');
    setHTML($("[data-ab]",el),S?readingTable(list(S.abnormal20),"No unusual readings so far."):'<p class="empty">Waiting for the device.</p>');
  },
  unmount(){}
};

const Draft={ready:false,sym:new Set(),extra:new Set(),days:"0",notes:""};
VIEWS.checkin={title:"Check-in / Symptoms",icon:"checkin",poll:5000,
  mount(el){
    const chips=(map,set)=>Object.entries(map).map(([k,v])=>`<label class="chip"><input type="checkbox" data-${set}="${k}"><span>${esc(v)}</span></label>`).join("");
    el.innerHTML=`<div class="hero"><div><h1 tabindex="-1">How are you feeling?</h1><p>The device cannot feel symptoms. Only your answers record them.</p></div></div>
     <div class="two wide">${card("New check-in",`<form data-form novalidate>
       <fieldset><legend>Symptoms saved on the device</legend><p class="hint">Used by the device's warning rules. Starts from your last check-in, so untick what has gone.</p><div class="chips">${chips(SYMPTOMS,"sym")}</div></fieldset>
       <fieldset><legend>Other symptoms</legend><p class="hint">The device has no room for these. They stay in this browser and in reports made here, and do not affect warnings.</p><div class="chips">${chips(EXTRA,"extra")}</div></fieldset>
       <div class="fields"><label>Duration in days<input type="number" data-days min="0" max="365" step="1" inputmode="numeric"></label><p class="hint">Date and time are stamped by the device when you save.</p></div>
       <label class="full">Notes (optional, kept in this browser)<textarea data-notes rows="3" maxlength="500"></textarea></label>
       <p class="row"><button class="btn" type="submit" data-save>Save check-in</button><button class="btn ghost" type="button" data-clear>Clear form</button></p><p class="msg" role="status" data-msg></p></form>`)}
     ${card("Previous check-ins",`<ul class="cis" data-hist></ul>`,{sub:"The device keeps the newest 5"})}</div>`;
    const f=$("[data-form]",el),msg=$("[data-msg]",el),btn=$("[data-save]",el);
    const paint=()=>{$$("[data-sym]",f).forEach(i=>i.checked=Draft.sym.has(i.dataset.sym));$$("[data-extra]",f).forEach(i=>i.checked=Draft.extra.has(i.dataset.extra));$("[data-days]",f).value=Draft.days;$("[data-notes]",f).value=Draft.notes};
    this.paint=paint;paint();
    f.oninput=e=>{const t=e.target,d=t.dataset;if(d.sym||d.extra){const s=d.sym?Draft.sym:Draft.extra,k=d.sym||d.extra;t.checked?s.add(k):s.delete(k)}Draft.days=$("[data-days]",f).value;Draft.notes=$("[data-notes]",f).value;Draft.ready=true};
    $("[data-clear]",f).onclick=()=>{Draft.sym.clear();Draft.extra.clear();Draft.days="0";Draft.notes="";Draft.ready=true;paint();msg.className="msg";setText(msg,"")};
    f.onsubmit=async e=>{
      e.preventDefault();const days=Number(Draft.days||0),say=(c,t)=>{msg.className="msg "+c;setText(msg,t)};
      if(!Number.isInteger(days)||days<0||days>365){say("err","Days must be a whole number from 0 to 365.");$("[data-days]",f).focus();return}
      if(Draft.extra.has("other")&&!Draft.notes.trim()){say("err","Describe the other symptom in the notes.");$("[data-notes]",f).focus();return}
      const sym=[...Draft.sym],extra=[...Draft.extra],notes=Draft.notes.trim();
      btn.disabled=true;say("","Saving…");
      try{
        const d=await api("/api/checkin",{symptoms:sym,days});ingest(d,false);
        const c=d.checkins[0]||{},at=Math.floor(Date.now()/1000);let kept=true;
        if(extra.length||notes||c.t)kept=Store.addNote({t:c.t||0,at,symptoms:sym,extra,days,notes});
        Draft.extra.clear();Draft.notes="";paint();
        say(kept?"ok":"err",kept?`Saved on the device ${c.t?fmt(c.t):"(device clock not set)"}.`:"Saved on the device, but this browser could not keep the extra symptoms and notes.");
      }catch(x){say("err",x.kind==="timeout"?"The device did not confirm. Check the list of previous check-ins before saving again.":"Not saved. "+x.message+". Saving works only on the device's Wi-Fi.")}
      btn.disabled=false;refresh();
    };
  },
  update(el){
    if(S&&!Draft.ready){const c=list(S.checkins)[0];if(c){list(c.symptoms).forEach(k=>Draft.sym.add(k));Draft.days=String(c.days||0)}Draft.ready=true;this.paint()}
    const h=checkinHistory();setHTML($("[data-hist]",el),h.length?h.map(checkinItem).join(""):`<li class="empty">${S?"No check-ins yet.":"Waiting for the device."}</li>`);
  },
  unmount(){}
};

VIEWS.reports={title:"Medical Reports",icon:"reports",poll:5000,
  mount(el){
    el.innerHTML=`<div class="hero"><div><h1 tabindex="-1">Report for your doctor</h1><p>A PDF with your readings, unusual readings and check-ins. Nothing is sent anywhere: you choose who gets the file.</p></div></div>
     <section class="card get"><div><h2>Download the report</h2><p data-ready></p></div><button class="btn big" type="button" data-pdf>${icon("down")}Download PDF</button><p class="msg" role="status" data-msg></p></section>
     <h2 class="prev">What the report will contain</h2>
     <div data-alert></div>
     ${card("Latest readings",`<div class="scroll"><table><thead><tr><th>Measurement</th><th class="n">Value</th><th>Status</th><th>Source</th></tr></thead><tbody data-latest></tbody></table></div>`)}
     <div class="two">${card("Symptom check-ins",`<ul class="cis" data-ck></ul>`,{sub:"Reported by the wearer"})}${card("Device and sensors",`<ul class="sens" data-sens></ul>`)}</div>
     ${card("Last 20 readings",`<div data-last></div>`)}${card("Most unusual readings",`<div data-ab></div>`)}
     <p class="fine">The PDF also carries the stored readings as data with a SHA-256 check so a doctor's software can read them. Measurements are unvalidated and the report makes no diagnosis.</p>`;
    $("[data-pdf]",el).onclick=e=>downloadReport(e.currentTarget,$("[data-msg]",el));
  },
  update(el){
    const b=$("[data-pdf]",el),m=$("[data-msg]",el);if(!/Getting/.test(m.textContent))b.disabled=!S;
    setText($("[data-ready]",el),!S?"Connect to the device first. A report needs at least one reply from it.":connStatus()==="live"?`Ready. ${list(S.last20).length} stored readings, ${list(S.abnormal20).length} unusual, ${list(S.checkins).length} check-ins${isDemo()?". DEMO data: the PDF is marked as such":""}.`:`The device is not live. The report will use the data received ${clock(Conn.lastOk)} and say so.`);
    setHTML($("[data-alert]",el),alertBanner());
    setHTML($("[data-latest]",el),["hr","spo2","temp","ecg","gsr"].map(k=>{const q=metric(k),o=q.v!==null?q.v:q.last&&q.last.v;return`<tr><td>${q.m.name}</td><td class="n">${f1(o,q.m.dec)} ${q.m.unit}</td><td>${tag(q.status)}<div class="why">${esc(q.v===null&&q.last?"Last valid "+clock(q.last.at):q.note)}</div></td><td>${q.m.part}</td></tr>`}).join(""));
    const h=checkinHistory();setHTML($("[data-ck]",el),h.length?h.slice(0,10).map(checkinItem).join(""):'<li class="empty">None recorded.</li>');
    setHTML($("[data-sens]",el),sensorList());
    setHTML($("[data-last]",el),readingTable([...list(S&&S.last20)].reverse(),"No readings."));setHTML($("[data-ab]",el),readingTable(list(S&&S.abnormal20),"None."));
  },
  unmount(){}
};
function sensorList(){
  const r=SENSOR_LIST.map(([k,n,u])=>{const s=sensorState(k);return s?`<li><span><b>${n}</b> ${u}</span><span class="tag t-${s.ok?"live":"unavailable"}"><i></i>${s.text}</span></li>`:""}).join("");
  return r||'<li class="empty">The device has not reported its sensors.</li>';
}
