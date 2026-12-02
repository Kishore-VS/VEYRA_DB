/* ---------- views: overview, live monitoring, ECG, GSR ---------- */
const VIEWS={};

VIEWS.overview={title:"Overview",icon:"overview",poll:1000,
  mount(el){
    el.innerHTML=`<div class="hero"><div><h1 tabindex="-1" data-hi></h1><p data-date></p></div><div class="herost" data-conn></div></div><div data-alert class="stack"></div>
     <div class="vitals">${vitalCard("hr","#/hr")}${vitalCard("spo2","#/spo2")}${vitalCard("temp","#/live")}</div>
     ${card("ECG signal",`<div class="plot" data-ecg></div>`,{sub:"Raw ADC, last 30 s. Two device samples per second: shows contact and activity, not heartbeat shape.",right:`<div class="chr"><span data-te></span><a class="link" href="#/ecg">Open</a></div>`})}
     ${card("GSR signal",`<div class="plot sm" data-gsr></div>`,{sub:"Raw ADC, last 60 s. Uncalibrated, not a stress level.",right:`<div class="chr"><span data-tg></span><a class="link" href="#/gsr">Open</a></div>`})}
     ${card("Stored trends",`<div class="three"><div><h3>Pulse <small>bpm</small></h3><div data-thr></div></div><div><h3>SpO₂ <small>%</small></h3><div data-tsp></div></div><div><h3>Skin temperature <small>°C</small></h3><div data-ttp></div></div></div>`,{sub:"The last 20 readings kept on the device",right:`<a class="link" href="#/trends">All trends</a>`})}
     ${card("Recent readings",`<div data-recent></div>`,{sub:"Averages stored by the device, newest first"})}`;
    this.s=[new Strip($("[data-ecg]",el),{k:"ecg",color:METRICS.ecg.color,window:30000}),new Strip($("[data-gsr]",el),{k:"gsr",color:METRICS.gsr.color,window:60000})];
  },
  update(el){
    const h=new Date().getHours(),name=S&&S.wearer;
    setText($("[data-hi]",el),`Good ${h<12?"morning":h<17?"afternoon":"evening"}${name?", "+name:""}`);
    setText($("[data-date]",el),new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"}));
    setHTML($("[data-conn]",el),`${tag(connStatus(),connStatus()==="live"?"Connected":"")}<span>${Conn.lastOk?"Last data "+clock(Conn.lastOk):"No data received yet"}</span>`);
    setHTML($("[data-alert]",el),(connStatus()==="disconnected"?offlineBox():"")+(S?alertBanner():""));
    updateVitals(el);
    setHTML($("[data-te]",el),tag(metric("ecg").status));setHTML($("[data-tg]",el),tag(metric("gsr").status));
    storedTrend($("[data-thr]",el),"hr",150);storedTrend($("[data-tsp]",el),"spo2",150);storedTrend($("[data-ttp]",el),"temp",150);
    setHTML($("[data-recent]",el),S?readingTable([...list(S.last20)].reverse().slice(0,6),"No readings stored yet. The device stores one every "+S.interval_min+" min."):'<p class="empty">Waiting for the device.</p>');
  },
  unmount(){this.s.forEach(s=>s.destroy())}
};

function offlineBox(){
  return `<section class="alert lv-OFF" role="status"><div><h2>The device cannot be reached</h2><p>${esc(Conn.error?Conn.error.message:"")}.${Conn.error&&Conn.error.kind==="file"?"":` Join the Wi-Fi network <b>${esc(deviceName())}</b> on this phone or computer. The page reconnects by itself.`}</p><p class="row"><button type="button" class="btn" data-act="retry">Try again</button><a class="link" href="#/settings">Connection help</a></p></div></section>`;
}

VIEWS.live={title:"Live Monitoring",icon:"live",poll:1000,
  mount(el){
    el.innerHTML=`<div class="hero"><div><h1 tabindex="-1">Live monitoring</h1><p>Everything the device is measuring now</p></div><div class="herost"><button type="button" class="btn ghost" data-act="pause"></button></div></div>
     <div class="vitals five">${["hr","spo2","temp","ecg","gsr"].map(k=>vitalCard(k,k==="temp"?"":"#/"+k)).join("")}</div>
     <h2 class="prev">Motion, MPU6500</h2><div class="vitals five">${vitalCard("acc")}${vitalCard("gyro")}</div>
     <h2 class="prev">Environment, BME688</h2><div class="vitals five four">${["envt","hum","pres","gas"].map(k=>vitalCard(k)).join("")}</div>
     ${card("This session",`<div class="three"><div><h3>Pulse <small>bpm</small></h3><div data-l="hr"></div></div><div><h3>SpO₂ <small>%</small></h3><div data-l="spo2"></div></div><div><h3>Skin temperature <small>°C</small></h3><div data-l="temp"></div></div></div>`,{sub:"Values received by this page in the last 15 minutes. Gaps mean no valid reading."})}
     ${card("Position and alarm",`<dl class="facts" data-facts></dl>`)}`;
    this.at=0;
  },
  update(el){
    updateVitals(el);
    setText($("[data-act=pause]",el),Conn.paused?"Resume live updates":"Pause live updates");
    if(Date.now()-this.at>2000){this.at=Date.now();$$("[data-l]",el).forEach(h=>{const k=h.dataset.l,m=METRICS[k],a=streams[k],st=Math.max(1,Math.ceil(a.length/200));
      trendChart(h,{points:a.filter((p,i)=>p.v===null||i%st===0||i===a.length-1).map(p=>({t:p.t/1000,v:p.v})),name:m.name,color:m.color,unit:m.unit,dec:m.dec,minSpan:k==="temp"?1:6,max:k==="spo2"?100:0,height:150,gap:Math.max(15,Conn.pollMs*4/1000*st),empty:"The chart starts after two valid readings."})})}
    const g=gpsState(),lv=(S&&connStatus()!=="disconnected"&&(S.live||{}).level)||"--";
    setHTML($("[data-facts]",el),[["Position",esc(g.fix?g.fix.lat.toFixed(5)+", "+g.fix.lon.toFixed(5):"--")+' <a class="link" href="#/gps">Open map</a>',esc(g.note)],["Live alarm level",esc(lv),"device rules"+(connStatus()==="live"?"":", not current")]].map(([a,b,c])=>`<div><dt>${a}</dt><dd>${b}</dd><small>${c}</small></div>`).join(""));
  },
  unmount(){}
};

/* ECG and GSR share one implementation */
function signalView(k,o){
  return{title:o.title,icon:k,poll:o.poll,
    mount(el){
      const m=METRICS[k];
      el.innerHTML=`<div class="hero"><div><h1 tabindex="-1">${o.title}</h1><p>${o.lead}</p></div><div class="herost" data-st></div></div>
       <div class="toolbar">${segmented("win",o.windows,o.def)}${segmented("scale",[["auto","Fit signal"],["full","0–4095"]],"auto")}<button type="button" class="btn ghost" data-freeze aria-pressed="false">Freeze</button></div>
       ${card(o.plotTitle,`<div class="plot xl" data-strip></div><p class="axis">Vertical: raw ADC count (12-bit, 0–4095). Horizontal: time before now.</p>`,{right:`<span data-t></span>`})}
       <dl class="facts" data-facts></dl>
       <div class="two">${card("Raw signal",o.raw)}${card("Processed analysis",o.processed)}</div>
       ${o.history?card("GSR history",`<div data-hist></div>`,{sub:"One-minute averages of raw ADC, recorded while this page is open (kept 7 days in this browser; the device does not store GSR)"}):""}`;
      this.st=new Strip($("[data-strip]",el),{k,color:m.color,window:o.def});
      pickSeg(el,"win",v=>{this.st.window=+v});pickSeg(el,"scale",v=>{this.st.full=v==="full";this.st.lo=null});
      freezeButton(el,this.st);
    },
    update(el){
      const q=metric(k),T=(S&&S.telemetry)||{},a=streams[k],now=Date.now(),got=p=>p.v!==null||p.raw!=null,val=a.filter(got),rec=a.filter(p=>p.t>now-10000&&got(p));
      setHTML($("[data-st]",el),tag(q.status,q.status==="live"?"Acquiring":""));setHTML($("[data-t]",el),tag(q.status));
      const vs=val.map(p=>p.v!==null?p.v:p.raw),rate=(q.status==="live"||q.status==="leadsoff")&&rec.length>2?((rec.length-1)/((rec[rec.length-1].t-rec[0].t)/1000)).toFixed(1)+" per second":"--";
      const rows=[["Current value",isNum(q.v)?q.v+" ADC":"--",q.note],
        k==="ecg"?["Electrodes",!S||connStatus()==="disconnected"||T.ecg_leads_off===undefined?"--":T.ecg_leads_off?"Off":"On","AD8232 LO+ / LO−"]:["Electrode contact","Not measured","the GSR board has no contact signal"],
        ["Samples received",String(val.length),k==="ecg"?"last 15 min, electrodes off included":"last 15 min"],["Receive rate",rate,"device refreshes the value every 0.5 s"],
        ["Lowest / highest",vs.length?Math.min(...vs)+" / "+Math.max(...vs)+" ADC":"--","derived, last 15 min"],["Last valid sample",q.last?clock(q.last.at):"--",q.last?ago(q.last.at):""]];
      setHTML($("[data-facts]",el),rows.map(([x,y,z])=>`<div><dt>${x}</dt><dd>${esc(y)}</dd><small>${esc(z)}</small></div>`).join(""));
      if(o.history)trendChart($("[data-hist]",el),{points:Store.log().filter(r=>isNum(r.gsr)).map(r=>({t:r.t,v:r.gsr})),name:"GSR history",color:METRICS.gsr.color,unit:"ADC",dec:0,minSpan:60,height:220,gap:180,empty:"History builds up while this page is open. The chart appears after two recorded minutes."});
    },
    unmount(){this.st.destroy()}
  };
}
VIEWS.ecg=signalView("ecg",{title:"ECG Analysis",poll:500,lead:"AD8232 front end, raw converter values",plotTitle:"Live ECG signal",def:30000,windows:[[10000,"10 s"],[30000,"30 s"],[60000,"60 s"]],
  raw:`<p>The firmware reads the ECG input twice a second and shares the newest value. Each dot is one value really received; lines only join neighbouring dots.</p><p>That is enough to check electrodes and see that a signal is present. A heartbeat waveform needs roughly 100 or more samples a second, which the current firmware does not send.</p>`,
  processed:`<p><b>None available.</b> The device does no ECG processing, so this page shows no heart rate from ECG, no rhythm and no intervals. The pulse rate on other pages comes from the MAX30102 optical sensor.</p>`});
VIEWS.gsr=signalView("gsr",{title:"GSR Monitoring",poll:1000,history:true,lead:"Grove GSR sensor, raw converter values",plotTitle:"Live GSR signal",def:60000,windows:[[60000,"1 min"],[300000,"5 min"],[900000,"15 min"]],
  raw:`<p>The value is the converter count from the GSR input. It changes with skin contact and moisture, and is not calibrated to resistance or conductance.</p>`,
  processed:`<p><b>None available.</b> No validated conversion exists for this sensor setup, so the value is not turned into a stress or arousal level and the warning rules ignore it.</p>`});
