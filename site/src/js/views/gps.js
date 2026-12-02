/* ---------- view: GPS location. Coordinates come from the device; the street map needs internet, the plot does not ---------- */
const OSM="https://www.openstreetmap.org/";
const metresFrom=(a,b)=>({x:(b.lon-a.lon)*111320*Math.cos(a.lat*Math.PI/180),y:(b.lat-a.lat)*110540});
const distM=(a,b)=>{const d=metresFrom(a,b);return Math.hypot(d.x,d.y)};
// {status,fix:{lat,lon}|null,last:{lat,lon,t}|null,note}
function gpsState(){
  const c=connStatus(),T=S&&S.telemetry,last=Conn.track[Conn.track.length-1]||null;
  if(c==="connecting"||c==="disconnected")return{status:c,fix:null,last,note:c==="connecting"?"Waiting for the device":"No connection to the device"};
  if(!T)return{status:"unavailable",fix:null,last,note:"This firmware does not send GPS"};
  const fix=gpsFix(T);
  if(!fix)return{status:c==="live"?"unavailable":c,fix:null,last,note:T.gps_valid?"The device sent coordinates out of range":"No satellite fix. Move the device outdoors with a clear view of the sky"};
  return{status:c,fix,last,note:c==="live"?"Received "+clock(Conn.lastOk):"Received "+clock(Conn.lastOk)+", not current"};
}
// Net: can this browser reach the map service? Checked only on this page, never with coordinates.
const Net={ok:null,at:0,busy:false};
function checkNet(){
  if(Net.busy||Date.now()-Net.at<(Net.ok?60000:6000))return;
  Net.busy=true;const im=new Image();let to=0;
  const done=ok=>{if(!Net.busy)return;clearTimeout(to);im.onload=im.onerror=null;Net.ok=ok;Net.at=Date.now();Net.busy=false;refresh()};
  im.onload=()=>done(true);im.onerror=()=>done(false);to=setTimeout(()=>done(false),8000);
  im.src=OSM+"favicon.ico?"+Date.now();
}
VIEWS.gps={title:"GPS Location",icon:"gps",poll:2000,
  mount(el){
    this.shown=null;this.off=false;try{this.off=localStorage.getItem("veyra:nomap")==="1"}catch(e){}
    el.innerHTML=`<div class="hero"><div><h1 tabindex="-1">GPS location</h1><p>Position reported by the GPS receiver on the device</p></div><div class="herost" data-st></div></div>
     <section class="card coords"><div><span>Latitude</span><b data-lat>--</b></div><div><span>Longitude</span><b data-lon>--</b></div><p class="mut" data-note></p></section>
     <section class="card"><header class="ch"><div><h2>Map</h2><p data-maptext></p></div><div class="row"><button type="button" class="btn ghost" data-centre>Centre on position</button><button type="button" class="btn ghost" data-toggle></button></div></header><div class="map" data-map></div><p class="axis" data-credit></p></section>
     ${card("Track this session",`<div class="track" data-track></div>`,{sub:"Positions received by this page, in metres around the latest one. Works without internet."})}
     <dl class="facts" data-facts></dl>
     <p class="fine">While the street map is on, the position is sent to OpenStreetMap to draw it. Turn it off to keep the position on this device.</p>`;
    $("[data-centre]",el).onclick=()=>{this.shown=null;this.update(el)};
    $("[data-toggle]",el).onclick=()=>{this.off=!this.off;this.shown=null;try{localStorage.setItem("veyra:nomap",this.off?"1":"0")}catch(e){}this.update(el)};
    this.box=$("[data-map]",el);
  },
  update(el){
    const g=gpsState(),T=(S&&S.telemetry)||{},live=g.status==="live",p=g.fix||g.last,c=connStatus();
    setHTML($("[data-st]",el),tag(g.status,live?"Satellite fix":""));
    setText($("[data-lat]",el),g.fix?g.fix.lat.toFixed(6)+"°":"--");setText($("[data-lon]",el),g.fix?g.fix.lon.toFixed(6)+"°":"--");
    setText($("[data-note]",el),!g.fix&&g.last?`${g.note}. Last fix ${g.last.lat.toFixed(6)}, ${g.last.lon.toFixed(6)} at ${clock(g.last.t)}`:g.note);
    setText($("[data-toggle]",el),this.off?"Turn street map on":"Turn street map off");$("[data-centre]",el).disabled=this.off||!p||!Net.ok;
    if(!this.off&&p)checkNet();
    let text,show=false;
    if(!p)text="The map appears when the device has a satellite fix.";
    else if(this.off)text="Street map is turned off.";
    else if(Net.ok===null)text="Checking for internet…";
    else if(!Net.ok)text="The street map needs internet, which the device's own Wi-Fi does not have. The coordinates and the track below still work.";
    else{show=true;text=g.fix&&live?"Current position":"Last known position, not current"}
    setText($("[data-maptext]",el),text);
    if(!show){if(this.box.dataset.on!=="0"){this.box.dataset.on="0";this.shown=null;this.box.innerHTML=`<p class="empty"></p>`}setText($("p",this.box),p?`${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`:"No position yet")}
    else if(!this.shown||distM(this.shown,p)>25){          // reload only after real movement, not GPS jitter
      this.shown={lat:p.lat,lon:p.lon};this.box.dataset.on="1";
      const dx=.004,dy=.0022,src=`${OSM}export/embed.html?bbox=${[p.lon-dx,p.lat-dy,p.lon+dx,p.lat+dy].map(v=>v.toFixed(6)).join("%2C")}&layer=mapnik&marker=${p.lat.toFixed(6)}%2C${p.lon.toFixed(6)}`;
      this.box.innerHTML=`<iframe title="Street map of the device position" loading="eager" src="${src}"></iframe>`;
    }
    setHTML($("[data-credit]",el),show?`Map © OpenStreetMap contributors. <a class="link" href="https://maps.google.com/?q=${p.lat},${p.lon}" target="_blank" rel="noopener">Open in Google Maps</a>`:p?`<a class="link" href="https://maps.google.com/?q=${p.lat},${p.lon}" target="_blank" rel="noopener">Open in Google Maps</a>`:"");
    this.track($("[data-track]",el));
    const on=S&&c!=="disconnected";
    setHTML($("[data-facts]",el),[["Satellites",on&&isNum(T.gps_satellites)?String(T.gps_satellites):"--","in use"],["HDOP",on?f1(T.gps_hdop,1):"--","lower is more precise"],["Positions received",String(Conn.track.length),"this session"],["Last fix",g.last?clock(g.last.t):"--",g.last?ago(g.last.t):""]].map(([a,b,d])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd><small>${esc(d)}</small></div>`).join(""));
  },
  track(host){
    const t=Conn.track,W=host.clientWidth||600,H=260;
    if(!t.length){setHTML(host,'<p class="empty">No positions received yet.</p>');return}
    const o=t[t.length-1],pts=t.map(p=>metresFrom(o,p)),far=Math.max(5,...pts.map(p=>Math.hypot(p.x,p.y))),R=[10,20,50,100,200,500,1000,2000,5000,10000,50000].find(r=>r>=far)||far,k=(H/2-16)/R,X=v=>(W/2+v*k).toFixed(1),Y=v=>(H/2-v*k).toFixed(1);
    const rings=[.5,1].map(f=>`<circle cx="${W/2}" cy="${H/2}" r="${R*f*k}" fill="none" class="grid"/><text x="${W/2+4}" y="${H/2-R*f*k+12}">${R*f>=1000?R*f/1000+" km":R*f+" m"}</text>`).join("");
    setHTML(host,`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t.length} positions within ${Math.round(far)} metres of the latest one">${rings}<line class="grid" x1="${W/2}" x2="${W/2}" y1="8" y2="${H-8}"/><line class="grid" x1="${W/2-H/2}" x2="${W/2+H/2}" y1="${H/2}" y2="${H/2}"/><text x="${W/2-14}" y="18">N</text><polyline points="${pts.map(p=>X(p.x)+","+Y(p.y)).join(" ")}" fill="none" stroke="#1E6B45" stroke-width="2" stroke-linejoin="round"/><circle class="endpt" cx="${W/2}" cy="${H/2}" r="6" fill="#1E6B45"/></svg>`);
  },
  unmount(){this.box=null}
};
