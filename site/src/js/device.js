/* ---------- device: same-origin polling of the existing firmware API, connection state, live buffers ----------
   Endpoints (unchanged): GET /api/state, POST /api/checkin, POST /api/profile, POST /api/time.
   The firmware is a single-threaded web server, so polls never overlap and slow down when the device is slow. */
let S=null;                              // last valid /api/state payload
const TIMEOUT_MS=6000, OFFLINE_MS=8000, STUCK_MS=8000;
const Conn={lastOk:0,fails:0,error:null,rtt:null,bytes:0,count:0,paused:false,pollMs:1000,log:[],track:[],
  now:null,nowAt:0,advanced:false,timer:0,busy:false,timePostAt:0};
const lastValid={};                      // metric -> {v,at}
const STREAM_KEEP=15*60*1000;
const streams={hr:[],spo2:[],temp:[],ecg:[],gsr:[],acc:[],gyro:[],envt:[],hum:[],pres:[],gas:[]};   // [{t:ms received, v:number|null}]

function isDemo(){return !!(S&&S.wifi&&S.wifi.mode&&S.wifi.mode!=="hotspot")}
function isGitHubPages(){return location.hostname.endsWith(".github.io")}
function deviceName(){return (S&&S.device)||"VEYRA-01"}
function deviceIp(){return isDemo()?location.host:(S&&S.wifi&&S.wifi.ip)||"192.168.4.1"}

function logEvent(text){
  if(Conn.log[0]&&Conn.log[0].text===text)return;
  Conn.log.unshift({at:Date.now(),text});Conn.log.length=Math.min(Conn.log.length,20);
}
class DeviceError extends Error{constructor(kind,msg){super(msg);this.kind=kind}}
async function api(path,body){
  if(location.protocol==="file:")throw new DeviceError("file","This page was opened as a file, so it cannot reach the device. Run tools/run_dashboard.py, or open http://192.168.4.1 on a device flashed with this version");
  if(isGitHubPages())throw new DeviceError("readonly",path==="/api/state"
    ?"GitHub Pages cannot connect to a wearable. Join VEYRA-01 Wi-Fi and open http://192.168.4.1 for live readings"
    :"The GitHub Pages site is read-only; changes are not saved to a device");
  const ac=new AbortController(),to=setTimeout(()=>ac.abort(),TIMEOUT_MS);
  try{
    let r;
    try{r=await fetch(path,{cache:"no-store",signal:ac.signal,...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})})}
    catch(e){throw ac.signal.aborted?new DeviceError("timeout","The device did not answer within "+TIMEOUT_MS/1000+" s"):new DeviceError("network","The device cannot be reached from this network")}
    if(r.status===504)throw new DeviceError("network","The dashboard is running, but the device did not answer. Check the VEYRA-01 Wi-Fi");
    if(!r.ok)throw new DeviceError("http","The device answered with an error (HTTP "+r.status+")");
    let txt;
    try{txt=await r.text()}catch(e){throw ac.signal.aborted?new DeviceError("timeout","The reply was cut off before it finished"):new DeviceError("network","The connection dropped during the reply")}
    try{const d=JSON.parse(txt);if(path==="/api/state")Conn.bytes=txt.length;return d}
    catch(e){throw new DeviceError("payload","The device sent data that could not be read")}
  }finally{clearTimeout(to)}
}
function validState(d){
  return d&&typeof d==="object"&&typeof d.device==="string"&&d.live&&typeof d.live==="object"
    &&Array.isArray(d.last20)&&Array.isArray(d.abnormal20)&&Array.isArray(d.checkins);
}

/* live | stale | paused | connecting | disconnected */
function connStatus(){
  if(!Conn.lastOk)return Conn.fails?"disconnected":"connecting";
  const age=Date.now()-Conn.lastOk;
  if(Conn.paused)return"paused";
  if(Conn.fails>=2&&age>OFFLINE_MS)return"disconnected";
  if(Conn.fails||age>Math.max(5000,3*Conn.pollMs)||clockStuck())return"stale";
  return"live";
}
// A live device's clock moves. If the same "now" keeps coming back it is a saved snapshot or a frozen reply.
function clockStuck(){return !!(S&&S.time_ok&&Conn.nowAt&&Date.now()-Conn.nowAt>STUCK_MS&&Date.now()-Conn.lastOk<STUCK_MS)}
function connText(){
  const s=connStatus();
  return s==="live"?"Receiving data from "+deviceName():s==="connecting"?"Contacting the device…":s==="paused"?"Live updates are paused"
    :s==="stale"?(clockStuck()?"Device time is not advancing: this is a saved snapshot":Conn.error?"Stream interrupted, retrying: "+Conn.error.message:"Waiting for the next reading")
    :(Conn.error?Conn.error.message:"Device not reachable");
}

function metric(k){
  const m=METRICS[k],c=connStatus(),lv=lastValid[k];
  const out={k,m,v:null,at:Conn.lastOk,status:c,note:"",last:lv};
  if(!S){out.note=c==="connecting"?"Waiting for the first reading":"Not connected";return out}
  if(c==="disconnected"){out.note="No connection to the device";return out}
  const q=check(k,S);
  if(q.status==="leadsoff"){out.v=q.v;out.status=c==="live"?"leadsoff":c;out.note=q.note;return out}
  if(q.status!=="ok"){out.status=c==="live"?q.status:c;out.note=q.note;return out}
  out.v=q.v;out.note=c==="live"?"Received "+clock(Conn.lastOk):"Received "+clock(Conn.lastOk)+", not current";
  if(m.detail&&c==="live")out.note=m.detail(S);
  if(k==="temp"&&q.v<=25&&c==="live")out.note="25 °C or below: the device treats this as not worn";
  return out;
}
function check(k,s){
  const m=METRICS[k],N=s.sensors||{},v=m.get(s);
  if(m.sensor&&N[m.sensor]===false)return{status:"unavailable",note:m.part+" not detected by the device"};
  if(v===null||v===undefined)return{status:"unavailable",note:m.none};
  if(!isNum(v)||v<m.lo||v>m.hi)return{status:"invalid",note:"The device sent a value outside the sensor's range"};
  if(k==="ecg"&&s.telemetry.ecg_leads_off)return{status:"leadsoff",v,note:"Electrodes off: raw value only, not a heart signal"};
  return{status:"ok",v};
}

function ingest(d,isPoll){
  if(!validState(d))throw new DeviceError("payload","The device sent an incomplete reading");
  const now=Date.now(),was=connStatus(),first=!S,reconnect=Conn.fails>0;
  if(S&&S.device!==d.device)for(const k in streams){streams[k].length=0;delete lastValid[k];Conn.track.length=0}
  Conn.advanced=!d.time_ok||(Conn.now!==null&&d.now!==Conn.now);
  if(Conn.now===null||d.now!==Conn.now){Conn.now=d.now;Conn.nowAt=now}
  S=d;Conn.lastOk=now;Conn.fails=0;Conn.error=null;Conn.count++;
  if(isPoll){
    for(const k in streams){
      const q=check(k,d),a=streams[k],v=q.status==="ok"?q.v:null;
      a.push({t:now,v,raw:q.status==="leadsoff"?q.v:null});while(a.length&&a[0].t<now-STREAM_KEEP)a.shift();
      if(v!==null)lastValid[k]={v,at:now};
    }
    const g=gpsFix(d.telemetry),pt=Conn.track[Conn.track.length-1];
    if(g){if(!pt||distM(pt,g)>3)Conn.track.push({...g,t:now});else pt.t=now;if(Conn.track.length>500)Conn.track.shift()}
    if(Conn.advanced)Store.record(now);
  }
  if(first||reconnect||was==="disconnected")logEvent(first?"Connected to "+d.device:"Reconnected, live stream restored");
  // The clock is normally set by GPS. If it is unset (also after a reboot) the phone offers its time, as before.
  if(!d.time_ok&&now-Conn.timePostAt>30000){Conn.timePostAt=now;api("/api/time",{t:Math.floor(now/1000)}).then(()=>logEvent("Device clock set from this phone")).catch(()=>{})}
}
async function poll(){
  if(Conn.busy||Conn.paused||document.hidden)return;
  clearTimeout(Conn.timer);Conn.busy=true;
  const t0=performance.now();
  try{const d=await api("/api/state");Conn.rtt=Math.round(performance.now()-t0);ingest(d,true)}
  catch(e){
    Conn.fails++;Conn.error=e instanceof DeviceError?e:new DeviceError("payload","The reading could not be processed");
    if(!(e instanceof DeviceError))console.error(e);
    logEvent(Conn.error.message);
  }
  Conn.busy=false;refresh();
  schedule();
}
function schedule(){
  clearTimeout(Conn.timer);
  if(Conn.paused||document.hidden)return;
  const wait=Conn.fails?Math.min(5000,1000+Conn.fails*1000):Math.max(Conn.pollMs,(Conn.rtt||0)*2);
  Conn.timer=setTimeout(poll,wait);
}
function setPoll(ms){Conn.pollMs=ms;if(!Conn.busy&&!Conn.fails&&Conn.lastOk)schedule()}
function setPaused(p){Conn.paused=p;logEvent(p?"Live updates paused":"Live updates resumed");if(p)clearTimeout(Conn.timer);else poll();refresh()}
async function retryNow(){Conn.paused=false;Conn.fails=Math.min(Conn.fails,1);await poll()}
document.addEventListener("visibilitychange",()=>{if(document.hidden)clearTimeout(Conn.timer);else poll()});
