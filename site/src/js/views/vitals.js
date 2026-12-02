/* ---------- views: pulse rate and blood oxygen, one page each with large graphs ---------- */
function vitalView(k,o){
  return{title:o.title,icon:k,poll:1000,range:"dev",
    mount(el){
      const m=METRICS[k];
      el.innerHTML=`<div class="hero"><div><h1 tabindex="-1">${o.title}</h1><p>${o.lead}</p></div><div class="herost" data-st></div></div>
       <section class="card big-vital" data-s="connecting"><p class="val"><b data-num>--</b> <span>${m.unit}</span></p><p class="mut" data-note></p></section>
       <div class="toolbar">${segmented("win",[[60000,"1 min"],[300000,"5 min"],[900000,"15 min"]],60000)}<button type="button" class="btn ghost" data-freeze aria-pressed="false">Freeze</button></div>
       ${card("Live "+o.short,`<div class="plot xxl" data-strip></div><p class="axis">Vertical: ${m.unit}. Horizontal: time before now. Gaps mean no valid reading.</p>`,{right:`<span data-t></span>`})}
       <dl class="facts" data-facts></dl>
       <div class="toolbar">${segmented("range",[["dev","Device: last 20"],["3600","Browser: 1 h"],["21600","6 h"],["86400","24 h"],["604800","7 days"]],this.range)}</div>
       ${card(o.short[0].toUpperCase()+o.short.slice(1)+" history",`<div data-hist></div>`)}
       <p class="fine">${o.note}</p>`;
      this.st=new Strip($("[data-strip]",el),{k,color:m.color,window:60000});
      pickSeg(el,"win",v=>{this.st.window=+v});pickSeg(el,"range",v=>{this.range=v;this.update(el)});
      freezeButton(el,this.st);
    },
    update(el){
      const q=metric(k),m=q.m,B=(S&&S.baseline)||{},vs=streams[k].filter(p=>p.v!==null).map(p=>p.v),L=list(S&&S.last20),sv=L.map(r=>r[k]).filter(isNum);
      setHTML($("[data-st]",el),tag(q.status));setHTML($("[data-t]",el),tag(q.status));
      $(".big-vital",el).dataset.s=q.status;tween($("[data-num]",el),q.v,m.dec);
      setText($("[data-note]",el),q.v===null&&q.last?`${q.note}. Last ${f1(q.last.v,m.dec)} at ${clock(q.last.at)}`:q.note);
      const rng=a=>a.length?f1(Math.min(...a),m.dec)+" / "+f1(Math.max(...a),m.dec):"--",avg=a=>a.length?f1(a.reduce((x,y)=>x+y,0)/a.length,1):"--";
      setHTML($("[data-facts]",el),[["Lowest / highest, live",rng(vs),"last 15 min"],["Average, live",avg(vs),`derived from ${vs.length} valid readings`],["Wearer's own normal",f1(B[k],1),isNum(B[k])?"learned by the device":"still learning"],["Lowest / highest, stored",rng(sv),`${sv.length} stored readings`],["Last valid reading",q.last?clock(q.last.at):"--",q.last?ago(q.last.at):""],["Sensor",m.part,(s=>s?s.text:"")(sensorState(m.sensor))]].map(([a,b,c])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd><small>${esc(c)}</small></div>`).join(""));
      const h=$("[data-hist]",el);
      if(this.range==="dev")storedTrend(h,k,380);
      else trendChart(h,{points:Store.log().filter(r=>r.t>Date.now()/1000-this.range&&isNum(r[k])).map(r=>({t:r.t,v:r[k]})),name:m.name,color:m.color,unit:m.unit,dec:m.dec,minSpan:6,max:k==="spo2"?100:0,baseline:B[k],rules:DEV_RULES[k](B),height:380,gap:180,empty:"Nothing recorded in this period. Keep this page open while the device is connected."});
    },
    unmount(){this.st.destroy()}
  };
}
VIEWS.hr=vitalView("hr",{title:"Pulse Rate",short:"pulse rate",lead:"Computed on the device from the MAX30102 optical sensor, once a second",note:"Dashed lines on the history graph are the wearer's learned normal and the device's prototype rule, not clinical limits. Device: last 20 shows the averages stored on the device. The browser ranges show one-minute averages recorded while this page was open."});
VIEWS.spo2=vitalView("spo2",{title:"Blood Oxygen",short:"blood oxygen",lead:"SpO₂ computed on the device from the MAX30102 optical sensor, once a second",note:"Dashed lines on the history graph are the wearer's learned normal and the device's prototype rule, not clinical limits. Device: last 20 shows the averages stored on the device. The browser ranges show one-minute averages recorded while this page was open."});
