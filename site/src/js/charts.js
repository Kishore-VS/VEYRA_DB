/* ---------- charts: SVG trends (hover + keyboard), canvas live strips, sparklines. No library. ---------- */
function niceTicks(lo,hi,n){
  const raw=(hi-lo)/n,p=Math.pow(10,Math.floor(Math.log10(raw))),m=raw/p,step=(m<1.5?1:m<3?2:m<7?5:10)*p,out=[];
  for(let v=Math.ceil(lo/step-1e-9)*step;v<=hi+step*1e-6;v+=step)out.push(Math.round(v*1e6)/1e6);
  return{ticks:out,dec:step<1?Math.min(2,Math.ceil(-Math.log10(step)-1e-9)):0};
}
const chartResize=new ResizeObserver(es=>es.forEach(e=>{const w=Math.round(e.contentRect.width);if(w&&e.target._w!==w){e.target._w=w;if(e.target._o)drawTrend(e.target)}}));

/* trendChart(host,{points:[{t,v}],name,color,unit,dec,minSpan,baseline,rules:[{v,label}],height,gap,empty}) */
function trendChart(host,o){
  const sig=JSON.stringify([o.points,o.baseline,o.rules,o.empty,o.name]);
  if(host._sig===sig&&host.firstChild)return;
  host._sig=sig;host._o=o;
  if(!host._obs){host._obs=1;host.classList.add("trend");chartResize.observe(host);host._w=Math.round(host.clientWidth)}
  drawTrend(host);
}
function drawTrend(host){
  const o=host._o,W=host._w||600,H=o.height||190,L=40,R=16,T=14,B=26;
  const pts=o.points.filter(p=>p.t&&isNum(p.v));
  if(pts.length<2){host.innerHTML=`<p class="empty">${esc(o.empty||"Not enough readings yet. The chart appears after two readings.")}</p>`;return}
  const vs=pts.map(p=>p.v);let lo=Math.min(...vs),hi=Math.max(...vs);
  if(isNum(o.baseline)){lo=Math.min(lo,o.baseline);hi=Math.max(hi,o.baseline)}
  const reach=(hi-lo)||o.minSpan||1;
  const rules=(o.rules||[]).filter(r=>isNum(r.v)&&r.v>=lo-reach&&r.v<=hi+reach);
  rules.forEach(r=>{lo=Math.min(lo,r.v);hi=Math.max(hi,r.v)});
  const span=Math.max(hi-lo,o.minSpan||1),mid=(lo+hi)/2;lo=mid-span*.6;hi=mid+span*.6;
  if(o.max&&hi>o.max)hi=o.max;
  const t0=pts[0].t,t1=pts[pts.length-1].t,x=t=>L+(W-L-R)*(t-t0)/((t1-t0)||1),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const {ticks,dec}=niceTicks(lo,hi,4);
  let g="";
  ticks.forEach(v=>{g+=`<line class="grid" x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${L-8}" y="${(y(v)+4).toFixed(1)}" text-anchor="end">${v.toFixed(dec)}</text>`});
  const long=t1-t0>86400,tl=t=>long?new Date(t*1000).toLocaleString("en-IN",{day:"2-digit",month:"short"})+" "+hm(t*1000):hm(t*1000);
  const nt=Math.max(2,Math.min(6,Math.floor((W-L-R)/(long?130:90))));
  for(let i=0;i<nt;i++){const t=t0+(t1-t0)*i/(nt-1);g+=`<text x="${x(t).toFixed(1)}" y="${H-6}" text-anchor="${i===0?"start":i===nt-1?"end":"middle"}">${tl(t)}</text>`}
  if(isNum(o.baseline))g+=`<line class="base" x1="${L}" x2="${W-R}" y1="${y(o.baseline)}" y2="${y(o.baseline)}"/>`;
  rules.forEach(r=>{g+=`<line class="rule" x1="${L}" x2="${W-R}" y1="${y(r.v)}" y2="${y(r.v)}"/>`});
  let d="",prev=0;
  o.points.forEach(p=>{if(!p.t||!isNum(p.v)){prev=0;return}d+=(prev&&p.t-prev<=(o.gap||Infinity)?"L":"M")+x(p.t).toFixed(1)+" "+y(p.v).toFixed(1);prev=p.t});
  const end=pts[pts.length-1],dots=pts.length<=40?pts.map(p=>`<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="2.5" fill="${o.color}"/>`).join(""):"";
  const desc=`${o.name}: ${pts.length} readings from ${fmt(t0)} to ${fmt(t1)}, lowest ${f1(Math.min(...vs),o.dec)}, highest ${f1(Math.max(...vs),o.dec)}, latest ${f1(end.v,o.dec)} ${o.unit}`;
  const keys=(isNum(o.baseline)?`<span><i></i>own normal ${f1(o.baseline,o.dec)}</span>`:"")+rules.map(r=>`<span class="r"><i></i>${esc(r.label)}</span>`).join("");
  host.innerHTML=`${keys?`<p class="keys">${keys}</p>`:""}<div class="box"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(desc)}">${g}<path d="${d}" fill="none" stroke="${o.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}<circle class="endpt" cx="${x(end.t)}" cy="${y(end.v)}" r="4.5" fill="${o.color}"/><g class="hov" hidden><line class="cross" y1="${T}" y2="${H-B}"/><circle r="5" fill="${o.color}" class="endpt"/></g></svg><div class="tip" hidden><b></b><span></span></div></div>`;
  const svg=$("svg",host),hov=$(".hov",host),tip=$(".tip",host);let idx=pts.length-1;
  const show=i=>{idx=i;const p=pts[i],px=x(p.t),py=y(p.v);hov.removeAttribute("hidden");
    $("line",hov).setAttribute("x1",px);$("line",hov).setAttribute("x2",px);$("circle",hov).setAttribute("cx",px);$("circle",hov).setAttribute("cy",py);
    $("b",tip).textContent=f1(p.v,o.dec)+" "+o.unit;$("span",tip).textContent=fmt(p.t)+(p.note?" · "+p.note:"");tip.hidden=false;
    tip.style.left=Math.max(4,Math.min(W-tip.offsetWidth-4,px-tip.offsetWidth/2))+"px";tip.style.top=Math.max(0,py-tip.offsetHeight-12)+"px"};
  const hide=()=>{hov.setAttribute("hidden","");tip.hidden=true};
  svg.onpointermove=e=>{const mx=e.clientX-svg.getBoundingClientRect().left;let b=0;pts.forEach((p,i)=>{if(Math.abs(x(p.t)-mx)<Math.abs(x(pts[b].t)-mx))b=i});show(b)};
  svg.onpointerleave=hide;svg.onblur=hide;svg.onfocus=()=>{if(svg.matches(":focus-visible"))show(pts.length-1)};
  svg.onkeydown=e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();show(Math.max(0,Math.min(pts.length-1,idx+(e.key==="ArrowLeft"?-1:1))))}else if(e.key==="Escape")hide()};
}

function sparkline(host,arr,color,ms){
  const now=Date.now(),pts=arr.filter(p=>p.t>now-ms),val=pts.filter(p=>p.v!==null);
  if(val.length<2){setHTML(host,"");return}
  let lo=Math.min(...val.map(p=>p.v)),hi=Math.max(...val.map(p=>p.v));if(hi-lo<2){const m=(lo+hi)/2;lo=m-1;hi=m+1}
  const t0=val[0].t,t1=val[val.length-1].t;let d="",up=true;
  pts.forEach(p=>{if(p.v===null){up=true;return}d+=(up?"M":"L")+(100*(p.t-t0)/((t1-t0)||1)).toFixed(1)+" "+(28-24*(p.v-lo)/(hi-lo)).toFixed(1);up=false});
  setHTML(host,`<svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`);
}

/* Live strip: scrolls in real time, one point per sample really received, gaps stay gaps */
const strips=new Set();let stripRaf=0,stripAt=0;
class Strip{
  constructor(host,o){
    this.host=host;this.o=o;this.window=o.window||30000;this.full=!!o.full;this.frozenAt=0;this.reveal=0;this.lo=null;
    host.classList.add("strip");host.innerHTML='<canvas role="img"></canvas><div class="ovl" hidden></div>';
    this.cv=$("canvas",host);this.ovl=$(".ovl",host);strips.add(this);
    if(!stripRaf)stripRaf=requestAnimationFrame(stripLoop);
  }
  // Freeze (button) or lost stream: the time axis stops instead of sliding old data along as if it were new
  end(){if(this.frozenAt)return this.frozenAt;return connStatus()==="live"||!Conn.lastOk?Date.now():Conn.lastOk}
  draw(now){
    const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;
    const dpr=Math.min(2,devicePixelRatio||1),cv=this.cv;
    if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
    const c=cv.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    const L=44,R=14,T=12,B=24,t1=this.end(),t0=t1-this.window,X=t=>L+(w-L-R)*(t-t0)/this.window;
    const arr=streams[this.o.k].filter(p=>p.t>=t0-3000&&p.t<=t1),val=arr.filter(p=>p.v!==null),seen=arr.filter(p=>p.v!==null||p.raw!=null).map(p=>({t:p.t,v:p.v!==null?p.v:p.raw}));
    const M=METRICS[this.o.k];let lo=M.lo,hi=M.hi;
    if(!this.full){
      if(seen.length){lo=Math.min(...seen.map(p=>p.v));hi=Math.max(...seen.map(p=>p.v));const s=Math.max(hi-lo,M.span||60),m=(lo+hi)/2;lo=Math.max(M.lo,m-s*.65);hi=Math.min(M.hi,m+s*.65)}
      const k=this.lo===null||REDUCED.matches?1:.18;this.lo=this.lo===null?lo:this.lo+(lo-this.lo)*k;this.hi=this.hi===undefined?hi:this.hi+(hi-this.hi)*k;lo=this.lo;hi=this.hi;
    }else{this.lo=lo;this.hi=hi}
    const Y=v=>T+(h-T-B)*(1-(v-lo)/((hi-lo)||1));
    c.font='11px system-ui,"Segoe UI",sans-serif';c.lineWidth=1;
    const step=this.window<=20000?1000:this.window<=60000?5000:this.window<=300000?30000:120000,lab=this.window<=20000?5:this.window<=60000?(this.window<=30000?1:2):this.window<=300000?2:1;
    for(let i=0;i*step<=this.window;i++){const px=Math.round(X(t1-i*step))+.5;c.strokeStyle=i%lab===0?"#E4DACA":"#F1EADE";c.beginPath();c.moveTo(px,T);c.lineTo(px,h-B);c.stroke();
      if(i%lab===0&&px>L+6&&w>0){const s=i*step/1000;if((w-L-R)/(this.window/step/lab)>38||i%(lab*2)===0){c.fillStyle="#6B665B";c.textAlign=i===0?"right":"center";c.fillText(i===0?(connStatus()==="live"&&!this.frozenAt?"now":Conn.lastOk?clock(t1):""):s<120?"−"+s+" s":"−"+s/60+" min",px,h-7)}}}
    const yt=this.full?{ticks:[0,1024,2048,3072,4095],dec:0}:niceTicks(lo,hi,4);
    c.textAlign="right";yt.ticks.forEach(v=>{const py=Math.round(Y(v))+.5;if(py<T-1||py>h-B+1)return;c.strokeStyle="#E9E0D1";c.beginPath();c.moveTo(L,py);c.lineTo(w-R,py);c.stroke();c.fillStyle="#6B665B";c.fillText(v.toFixed(yt.dec),L-7,py+4)});
    if(seen.length){if(!this.reveal)this.reveal=now;const p=REDUCED.matches?1:Math.min(1,(now-this.reveal)/700);
      c.save();c.beginPath();c.rect(L,0,(w-L-R+R)*p,h);c.clip();
      c.lineWidth=2;c.lineJoin="round";c.lineCap="round";const gap=Math.max(4000,3*Conn.pollMs);
      // coloured = valid; grey = raw ADC with the electrodes off
      [["raw","#A39C8E"],["v",this.o.color]].forEach(([f,col])=>{c.strokeStyle=c.fillStyle=col;c.beginPath();let prev=null;
      arr.forEach(q=>{const n=q[f];if(n==null){prev=null;return}const px=X(q.t),py=Y(n);if(prev&&q.t-prev.t<=gap)c.lineTo(px,py);else{c.moveTo(px,py);c.lineTo(px+.01,py)}prev=q});c.stroke();
      if(f==="raw"&&this.window<=60000)arr.forEach(q=>{if(q.raw!=null){c.beginPath();c.arc(X(q.t),Y(q.raw),2.2,0,7);c.fill()}})});
      if(this.window<=60000&&val.length<=80){c.fillStyle=this.o.color;val.forEach(q=>{c.beginPath();c.arc(X(q.t),Y(q.v),2.2,0,7);c.fill()})}
      const e=val[val.length-1];if(e&&arr[arr.length-1]===e){c.fillStyle="#FFFDF8";c.beginPath();c.arc(X(e.t),Y(e.v),6,0,7);c.fill();c.fillStyle=this.o.color;c.beginPath();c.arc(X(e.t),Y(e.v),4,0,7);c.fill()}
      c.restore();
    }else this.reveal=0;
    const m=metric(this.o.k),msg=this.frozenAt?"":m.status==="live"?"":m.status==="paused"?"Paused":m.note||TAG[m.status];
    this.ovl.hidden=!msg;setText(this.ovl,msg);this.ovl.classList.toggle("low",!!seen.length);
    const al=`${m.m.name}, last ${this.window/1000} seconds, ${seen.length} samples, ${isNum(m.v)?"latest "+f1(m.v,m.m.dec)+" "+m.m.unit:m.note}`;
    if(now-(this.alAt||0)>5000){this.alAt=now;cv.setAttribute("aria-label",al)}
  }
  destroy(){strips.delete(this)}
}
function stripLoop(now){
  if(!strips.size){stripRaf=0;return}
  if(now-stripAt>(REDUCED.matches?500:33)){stripAt=now;strips.forEach(s=>s.draw(now))}
  stripRaf=requestAnimationFrame(stripLoop);
}
