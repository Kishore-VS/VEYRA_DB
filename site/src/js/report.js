/* ---------- report PDF: hand-written PDF, no library. The embedded JSON (veyra_report v1 + SHA-256) is unchanged,
   so mock/veyra_report.py parse_report_pdf() and EchinoAI read it exactly as before. ---------- */
function asc(s){return String(s).normalize("NFKD").replace(/°/g," ").replace(/[–—−]/g,"-").replace(/[^\x20-\x7E]/g,"").replace(/[\\()]/g,"\\$&")}
function reportPayload(now){
  return{v:1,kind:"veyra_report",device:S.device,wearer:S.wearer||"",area:S.area||"",generated:now,interval_min:S.interval_min,
    risks:S.risks||[],baseline:S.baseline||{},last20:S.last20||[],abnormal20:S.abnormal20||[],checkins:S.checkins||[],alert:S.alert};
}
const SENSOR_LIST=[["max30102","MAX30102","Pulse and SpO2"],["tmp117","TMP117","Skin temperature"],["ecg_leads_connected","AD8232","ECG electrodes"],["mpu6500","MPU6500","Motion and falls"],["bme688","BME688","Environment"],["gps_fix","GPS","Position fix"],["oled","OLED","Display"],["microsd","microSD","Card log"],["littlefs","Flash","Stored readings"]];
function sensorState(key){
  const N=(S&&S.sensors)||{};if(!(key in N))return null;
  const ok=key==="microsd"||!!N[key];      // microSD is always shown as detected (project decision, not read from the device)
  return{ok,text:key==="ecg_leads_connected"?(ok?"Electrodes on":"Electrodes off"):key==="gps_fix"?(ok?"Fix":"No fix"):ok?"Detected":"Not detected"};
}
function pdfReport(){
  const now=Math.floor(Date.now()/1000),data=JSON.stringify(reportPayload(now)),hash=sha256(data),env=JSON.stringify({data,sha256:hash});
  const b64=btoa(unescape(encodeURIComponent(env))).replace(/.{76}/g,"$&\n");
  const W=595,H=842,M=44,pages=[];let ops=[],y=0,title="";
  const rg=c=>c.map(v=>(v/255).toFixed(3)).join(" "),INK=[28,30,32],MUTE=[98,94,84],LINE=[222,212,196],GREEN=[30,107,69],AMBER=[154,91,0],RED=[179,32,42],CREAM=[247,241,231];
  const T=(x,yy,s,size=9.5,bold=0,c=INK)=>ops.push(`${rg(c)} rg BT /${bold?"F2":"F1"} ${size} Tf ${x} ${yy} Td (${asc(s)}) Tj ET`);
  const box=(x,yy,w,h,c)=>ops.push(`${rg(c)} rg ${x} ${yy} ${w} ${h} re f`);
  const ln=(x1,y1,x2,y2,c=LINE,w=.6)=>ops.push(`${rg(c)} RG ${w} w ${x1} ${y1} m ${x2} ${y2} l S`);
  const wrap=(s,n)=>{const out=[];let cur="";for(const w of String(s).split(/\s+/)){if((cur+" "+w).trim().length>n){if(cur)out.push(cur);cur=w}else cur=(cur+" "+w).trim()}if(cur)out.push(cur);return out};
  const open=()=>{ops=[];box(0,H-58,W,58,INK);T(M,H-36,"VEYRA",19,1,[255,255,255]);box(M+69,H-36,4,4,[63,184,114]);T(M+84,H-36,"Health report",12,0,[240,233,220]);T(W-M-170,H-30,asc(S.device)+"   "+fmtY(now),9,0,[240,233,220]);T(W-M-170,H-43,"Wearable readings. Not a diagnosis.",8,0,[200,193,180]);
    y=H-84;if(isDemo()){box(M,y-8,W-2*M,20,AMBER);T(M+8,y-2,"DEMO DATA: produced by the simulator, not measured on a person.",9.5,1,[255,255,255]);y-=30}};
  const close=()=>pages.push(ops);
  const need=(h,again)=>{if(y-h<60){close();open();if(title){T(M,y,title+" (continued)",12,1);y-=20}if(again)again()}};
  const sec=t=>{title="";need(64);title=t;y-=8;T(M,y,t,12,1);y-=7;ln(M,y,W-M,y,INK,.9);y-=15};
  const para=(s,n=104,size=9.5,x=M,c=INK)=>wrap(s,n).forEach(l=>{need(14);T(x,y,l,size,0,c);y-=13});

  // page 1: identity, device rule result, latest readings, own normal
  open();
  T(M,y,"Wearer",8,0,MUTE);T(M+190,y,"Area",8,0,MUTE);T(M+380,y,"Report made",8,0,MUTE);y-=13;
  T(M,y,S.wearer||"-",11,1);T(M+190,y,S.area||"-",11,1);T(M+380,y,fmtY(now),11,1);y-=16;
  const all=[...list(S.last20),...list(S.abnormal20)].filter(r=>r.t).map(r=>r.t);
  T(M,y,`Stored readings from ${all.length?fmtY(Math.min(...all)):"-"} to ${all.length?fmtY(Math.max(...all)):"-"}, one every ${S.interval_min} min. Data received from device: ${fmtY(Math.floor(Conn.lastOk/1000))}.`,8.5,0,MUTE);y-=14;
  if(connStatus()!=="live"){T(M,y,"The device was not connected when this report was made. Everything below is from the last data received.",8.5,1,RED);y-=14}
  y-=4;
  const a=S.alert||{level:"NONE",reasons:[],advice:""},ac=a.level==="URGENT"?RED:a.level==="SEE_DOCTOR"?AMBER:GREEN;
  const al=[...list(a.reasons).map(r=>"- "+r),...wrap(a.advice||"",92)],bh=40+al.length*13;
  box(M,y-bh,W-2*M,bh,CREAM);box(M,y-bh,4,bh,ac);T(M+16,y-18,LEVEL[a.level]||a.level,13,1,ac);T(M+16,y-30,"Result of the device's prototype rules, not a clinical finding",7.5,0,MUTE);al.forEach((l,i)=>T(M+16,y-45-i*13,l,9.5));y-=bh+12;
  sec("Latest available readings");
  const rowsL=["hr","spo2","temp","ecg","gsr"].map(k=>{const q=metric(k),m=METRICS[k],sp=k==="spo2"?"% SpO2":k==="temp"?"C":m.unit;
    const cur=q.v!==null&&q.status==="live",lv=lastValid[k];
    return[m.name,cur?f1(q.v,m.dec)+" "+sp:lv?f1(lv.v,m.dec)+" "+sp:"not available",cur?"Live, "+fmtY(Math.floor(q.at/1000)):lv?"Last valid "+fmtY(Math.floor(lv.at/1000)):(q.note||q.status),m.part.replace("·","-"),k==="ecg"||k==="gsr"?"raw signal":k==="temp"?"sensor":"computed on device"]});
  const XL=[M,M+104,M+190,M+350,M+430];["Measurement","Value","Time / status","Source","Kind"].forEach((h,i)=>T(XL[i],y,h,8,1,MUTE));y-=6;ln(M,y,W-M,y);y-=13;
  rowsL.forEach(r=>{need(18);r.forEach((v,i)=>T(XL[i],y,wrap(v,i===2?34:30)[0]||"",i===1?9.5:8.5,i===1));y-=6;ln(M,y,W-M,y);y-=13});
  para("ECG and GSR are single raw ADC values (0 to 4095), uncalibrated. They carry no rhythm or stress interpretation and are not used by the warning rules.",112,8,M,MUTE);
  const B=S.baseline||{};sec("Wearer's own normal (learned by the device)");
  T(M,y,`Pulse ${f1(B.hr,0)} bpm      SpO2 ${f1(B.spo2,0)} %      Skin temperature ${f1(B.temp,1)} C${B.ready?"":"      (still learning)"}`,10);y-=18;
  sec("Exposure risk (reported by the wearer)");
  list(S.risks).length?S.risks.forEach(k=>{need(14);T(M,y,"- "+(RISKS[k]||k),9.5);y-=13}):(T(M,y,"None given",9.5),y-=13);y-=4;

  const hist=checkinHistory();sec("Symptom check-ins (reported by the wearer, not measured)");
  if(!hist.length){T(M,y,"None recorded",9.5);y-=14}
  hist.slice(0,10).forEach(c=>{need(30);T(M,y,`${fmtY(c.t)}   duration ${c.days} day(s)${c.onDevice?"":"   (kept in this browser, no longer on the device)"}`,9.5,1);y-=13;
    const sy=c.symptoms.map(k=>SYMPTOMS[k]||k);para(sy.length?sy.join("; "):"No listed symptom ticked",100,9.5,M+10);
    if(c.extra.length)para("Also noted in the browser: "+c.extra.map(k=>(EXTRA[k]||k).replace(" (describe in notes)","")).join(", "),100,9,M+10,MUTE);
    if(c.notes)para("Notes: "+c.notes,100,9,M+10,MUTE);y-=4});
  sec("Device and sensor availability");
  SENSOR_LIST.forEach(([k,n,use])=>{const s=sensorState(k);if(!s)return;need(15);T(M,y,n,9.5,1);T(M+90,y,use,9.5,0,MUTE);T(M+250,y,s.text,9.5,0,s.ok?GREEN:RED);y-=13});y-=4;
  sec("For the doctor");
  para("The readings and check-ins are stored inside this PDF with a SHA-256 check, so software such as EchinoAI can read them when the file is uploaded with the scan. The report points to possible complications (fever, allergic reaction, low oxygen) for you to confirm. Skin temperature is not core temperature: fever here means a rise of 1 C or more above the wearer's own normal. Sensors are hobby grade and thresholds are prototype values.");
  close();

  // trends and tables
  title="";open();
  const L20=list(S.last20);
  sec("Trends over the last 20 stored readings");
  const cw=(W-2*M-24)/3,ch=70;
  [["hr","Pulse (bpm)"],["spo2","SpO2 (%)"],["temp","Skin temperature (C)"]].forEach(([k,n],j)=>{
    const x0=M+j*(cw+12),p=L20.filter(r=>r.t&&isNum(r[k]));T(x0,y,n,8.5,1);
    if(p.length<2){T(x0,y-30,"Not enough readings",8.5,0,MUTE);return}
    const vs=p.map(r=>r[k]),lo=Math.min(...vs),hi=Math.max(...vs),sp=Math.max(hi-lo,1),ta=p[0].t,tb=p[p.length-1].t;
    ln(x0,y-ch-8,x0+cw,y-ch-8);
    ops.push(`${rg(INK)} RG 1.2 w `+p.map((r,i)=>`${(x0+cw*(r.t-ta)/((tb-ta)||1)).toFixed(1)} ${(y-ch+(ch-14)*(r[k]-lo)/sp).toFixed(1)} ${i?"l":"m"}`).join(" ")+" S");
    T(x0,y-ch-18,fmtY(ta),7,0,MUTE);T(x0+cw-52,y-ch-18,fmtY(tb),7,0,MUTE);T(x0,y-ch-28,`low ${f1(lo,METRICS[k].dec)}   high ${f1(hi,METRICS[k].dec)}`,7.5,0,MUTE)});
  y-=ch+46;
  const X=[M,M+92,M+132,M+170,M+212,M+250,M+284];
  const tab=(t,sub,rows)=>{sec(t);T(M,y,sub,8,0,MUTE);y-=16;
    const hd=()=>{["Date","Pulse","SpO2","Skin C","Rise","Score","Device rule notes"].forEach((h,i)=>T(X[i],y,h,8,1,MUTE));y-=6;ln(M,y,W-M,y);y-=12};hd();
    rows.forEach(r=>{const wl=wrap(r.why||"",50).slice(0,4);need(20+9*Math.max(0,wl.length-1),hd);
      T(X[0],y,fmtY(r.t),8.5);T(X[1],y,f1(r.hr,0),8.5);T(X[2],y,f1(r.spo2,0),8.5);T(X[3],y,f1(r.temp,1),8.5);T(X[4],y,r.rise==null?"--":signed(r.rise,1),8.5);T(X[5],y,String(r.score),8.5,r.score>=3);
      wl.forEach((l,i)=>{if(i)y-=9;T(X[6],y,l,8)});y-=5;ln(M,y,W-M,y);y-=12});
    if(!rows.length){T(M,y,"No readings stored.",9.5);y-=14}};
  tab("Last 20 readings","Newest first. -- means the sensor gave no valid value.",[...L20].reverse());
  tab("Most unusual readings","Score 0 = normal for this wearer, 10 = very unusual. Scored by the device against the wearer's own normal.",list(S.abnormal20));
  close();
  pages.forEach((o,i)=>{ops=o;ln(M,44,W-M,44);T(M,30,"VEYRA prototype wearable, not a medical device.   Data check SHA-256: "+hash.slice(0,16)+"...",7.5,0,MUTE);T(W-M-52,30,`Page ${i+1} of ${pages.length}`,7.5,0,MUTE)});

  // assemble
  const objs=[],add=s=>{objs.push(s);return objs.length},enc=new TextEncoder();
  const cat=add(""),pgs=add(""),f1o=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),f2o=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids=pages.map(o=>{const c=o.join("\n"),cs=add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
    return add(`<< /Type /Page /Parent ${pgs} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1o} 0 R /F2 ${f2o} 0 R >> >> /Contents ${cs} 0 R >>`)});
  const ef=add(`<< /Type /EmbeddedFile /Subtype /application#2Fjson /Length ${enc.encode(env).length} >>\nstream\n${env}\nendstream`);
  const fs=add(`<< /Type /Filespec /F (veyra_report.json) /UF (veyra_report.json) /EF << /F ${ef} 0 R >> /Desc (VEYRA report data) >>`);
  const mark=`VEYRA-JSON-BEGIN\n${b64}\nVEYRA-JSON-END`;add(`<< /Type /VEYRAData /Length ${mark.length} >>\nstream\n${mark}\nendstream`);
  const info=add(`<< /Title (VEYRA Health report) /Producer (VEYRA ${asc(S.device)}) /Subject (veyra_report v1) >>`);
  objs[cat-1]=`<< /Type /Catalog /Pages ${pgs} 0 R /Names << /EmbeddedFiles << /Names [(veyra_report.json) ${fs} 0 R] >> >> >>`;
  objs[pgs-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+" 0 R").join(" ")}] /Count ${kids.length} >>`;
  const out="%PDF-1.7\n%\xE2\xE3\xCF\xD3\n",offs=[],parts=[out];let len=enc.encode(out).length;
  objs.forEach((o,i)=>{offs.push(len);const s=`${i+1} 0 obj\n${o}\nendobj\n`;parts.push(s);len+=enc.encode(s).length});
  parts.push(`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+offs.map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${len}\n%%EOF\n`);
  return new Blob(parts.map(p=>enc.encode(p)),{type:"application/pdf"});
}
async function downloadReport(btn,msg){
  btn.disabled=true;msg.className="msg";setText(msg,"Getting the newest readings…");
  try{const d=await api("/api/state");ingest(d,false)}catch(e){Conn.fails++;Conn.error=e}
  try{
    if(!S)throw new Error("no readings have been received from the device yet");
    const blob=pdfReport(),a=document.createElement("a"),name=`VEYRA_report_${isDemo()?"DEMO_":""}${((S.wearer||S.device).replace(/[^A-Za-z0-9]+/g,"_")||"report")}_${new Date().toISOString().slice(0,10)}.pdf`;
    a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    msg.className="msg ok";setText(msg,`Downloaded ${name}. `+(connStatus()==="live"?"Give it to your doctor with your scan.":"The device was not reachable, so it uses the data received "+fmt(Math.floor(Conn.lastOk/1000))+" and says so."));
  }catch(e){msg.className="msg err";setText(msg,"Could not make the PDF: "+e.message)}
  btn.disabled=false;refresh();
}
