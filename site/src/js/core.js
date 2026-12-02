/* ---------- core: vocabulary shared with the firmware, DOM helpers, formatting ---------- */
// Keys and wording must stay the same as SYM_KEY / SYM_TEXT / RISK_KEY in firmware/veyra/veyra_logic.h
const SYMPTOMS={ruq_pain:"Pain or heaviness in the upper right belly",lump:"A lump or swelling in the belly",jaundice:"Yellow eyes or skin",cough:"Cough for more than 2 weeks",blood_cough:"Coughing up blood or salty clear fluid",breathless:"Chest pain or short of breath",rash:"Itchy rash or hives",fever_felt:"Feeling feverish or chills"};
// The device has no storage for these: they are kept in this browser and never reach its warning rules
const EXTRA={headache:"Headache",fatigue:"Fatigue",dizziness:"Dizziness",other:"Other (describe in notes)"};
const RISKS={cattle:"Handles cattle, sheep or goats",dogs:"Has dogs at home or works with dogs",offal:"Dogs eat raw offal or slaughter waste",slaughter:"Works at a slaughterhouse or with carcasses",endemic:"Lives in an area where hydatid disease is common",family:"Someone in the family had hydatid disease"};
const LEVEL={NONE:"No warning signs",SEE_DOCTOR:"See a doctor",URGENT:"Go to a doctor today"};

// lo/hi are what the firmware or the sensor can produce, not medical limits. Outside them a value is "invalid".
const METRICS={
  hr:{span:20,name:"Pulse rate",unit:"bpm",dec:0,lo:30,hi:220,sensor:"max30102",part:"MAX30102",color:"#B4452C",get:s=>s.live&&s.live.hr,none:"No finger contact or no valid reading"},
  spo2:{span:8,name:"Blood oxygen",unit:"% SpO₂",dec:0,lo:70,hi:100,sensor:"max30102",part:"MAX30102",color:"#007C9E",get:s=>s.live&&s.live.spo2,none:"No finger contact or no valid reading"},
  temp:{name:"Skin temperature",unit:"°C",dec:1,lo:-55,hi:150,sensor:"tmp117",part:"TMP117",color:"#A8741A",get:s=>s.live&&s.live.temp,none:"No reading from the sensor"},
  acc:{name:"Acceleration",unit:"m/s\u00B2",dec:2,lo:0,hi:140,sensor:"mpu6500",part:"MPU6500",color:"#4A6178",get:s=>mag(s.telemetry,"accel_","_mps2"),detail:s=>xyz(s.telemetry,"accel_","_mps2"),none:"This firmware does not send motion"},
  gyro:{name:"Rotation",unit:"rad/s",dec:2,lo:0,hi:16,sensor:"mpu6500",part:"MPU6500",color:"#4A6178",get:s=>mag(s.telemetry,"gyro_","_rad_s"),detail:s=>xyz(s.telemetry,"gyro_","_rad_s"),none:"This firmware does not send motion"},
  envt:{name:"Air temperature",unit:"\u00B0C",dec:1,lo:-40,hi:85,sensor:"bme688",part:"BME688",color:"#8A5A2B",get:s=>s.telemetry&&s.telemetry.environment_temp_c,none:"No reading from the sensor"},
  hum:{name:"Humidity",unit:"% RH",dec:1,lo:0,hi:100,sensor:"bme688",part:"BME688",color:"#8A5A2B",get:s=>s.telemetry&&s.telemetry.humidity_pct,none:"No reading from the sensor"},
  pres:{name:"Pressure",unit:"hPa",dec:1,lo:300,hi:1100,sensor:"bme688",part:"BME688",color:"#8A5A2B",get:s=>s.telemetry&&s.telemetry.pressure_hpa,none:"No reading from the sensor"},
  gas:{name:"Gas resistance",unit:"k\u03A9",dec:1,lo:0,hi:1e5,sensor:"bme688",part:"BME688",color:"#8A5A2B",get:s=>s.telemetry&&s.telemetry.gas_kohm,none:"No reading from the sensor"},
  ecg:{name:"ECG signal",unit:"ADC",dec:0,lo:0,hi:4095,part:"AD8232 · ADC",color:"#1E6B45",get:s=>s.telemetry&&s.telemetry.ecg_adc,none:"This firmware does not send ECG"},
  gsr:{name:"GSR signal",unit:"ADC",dec:0,lo:0,hi:4095,part:"Grove GSR · ADC",color:"#5B5FA0",get:s=>s.telemetry&&s.telemetry.gsr_adc,none:"This firmware does not send GSR"}
};

// Magnitude of the three axes (derived here; the axes themselves are the measurement)
function mag(T,a,b){const v=T?["x","y","z"].map(k=>T[a+k+b]):[];return v.length&&v.every(isNum)?Math.hypot(...v):null}
function xyz(T,a,b){return["x","y","z"].map(k=>k.toUpperCase()+" "+f1(T[a+k+b],2)).join("  ")}
function gpsFix(T){const a=T&&T.gps_lat,o=T&&T.gps_lon;return T&&T.gps_valid&&isNum(a)&&isNum(o)&&Math.abs(a)<=90&&Math.abs(o)<=180&&(a||o)?{lat:a,lon:o}:null}
const $=(sel,root=document)=>root.querySelector(sel);
const $$=(sel,root=document)=>[...root.querySelectorAll(sel)];
const REDUCED=matchMedia("(prefers-reduced-motion: reduce)");
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function isNum(x){return typeof x==="number"&&isFinite(x)}
function f1(x,d=1){return isNum(x)?x.toFixed(d).replace(/^-(0\.?0*)$/,"$1"):"--"}
function signed(x,d=1){if(!isNum(x))return"--";const s=f1(x,d);return x>0&&Number(s)?"+"+s:s}
function fmtY(t){return t?new Date(t*1000).toLocaleString("en-IN",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}):fmt(t)}
function fmt(t){if(!t)return"time unknown";return new Date(t*1000).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hour12:false})}
function clock(ms){return new Date(ms).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false})}
function hm(ms){return new Date(ms).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",hour12:false})}
function ago(ms){const s=Math.max(0,Math.round((Date.now()-ms)/1000));return s<2?"just now":s<60?s+" s ago":s<3600?Math.floor(s/60)+" min ago":s<86400?Math.floor(s/3600)+" h ago":Math.floor(s/86400)+" d ago"}
function list(x){return Array.isArray(x)?x:[]}
// Write only when something changed, so open <details>, focus and selection survive the live updates
function setHTML(el,html){if(el&&el._h!==html){el._h=html;el.innerHTML=html}}
function setText(el,txt){if(el&&el.textContent!==txt)el.textContent=txt}

const ICONS={
  overview:'<path d="M3 10.5 10 4l7 6.5V16a1 1 0 0 1-1 1h-3.5v-4.5h-5V17H4a1 1 0 0 1-1-1z"/>',
  live:'<path d="M2.5 10.5h3l2-5.5 4 10 2.2-6 1.3 1.5h2.5"/>',
  ecg:'<path d="M2 11h4l1-2 1.4 2 1.6-7 2.2 12L13.5 11H18"/>',
  hr:'<path d="M10 16.5S3 12.300 3 7.600A3.600 3.600 0 0 1 10 6a3.600 3.600 0 0 1 7 1.600c0 4.700-7 8.900-7 8.900z"/>',
  spo2:'<circle cx="8" cy="9" r="5.500"/><path d="M14.500 13.500h2c.8 0 .8 1.200 0 1.800l-2 1.700H17"/>',
  gps:'<path d="M10 17.500s5.500-4.800 5.500-9a5.500 5.500 0 0 0-11 0c0 4.200 5.500 9 5.500 9z"/><circle cx="10" cy="8.500" r="2"/>',
  gsr:'<path d="M10 2.800c2.6 3.3 4.7 5.7 4.7 8.600a4.7 4.7 0 0 1-9.4 0c0-2.9 2.1-5.3 4.7-8.600z"/>',
  trends:'<path d="M3 3v14h14"/><path d="m6 12.5 3.5-4 2.5 2.500L16.5 6"/>',
  checkin:'<rect x="4" y="3.5" width="12" height="14" rx="1.5"/><path d="M7.5 3.500v-1h5v1M7 10.500l2 2 4-4"/>',
  reports:'<path d="M5 2.500h7l3.5 3.500v11.500H5z"/><path d="M12 2.500V6h3.500M7.5 10h5M7.5 13h5"/>',
  settings:'<rect x="5.5" y="5.5" width="9" height="9" rx="2"/><path d="M8 2.500v3M12 2.500v3M8 14.500v3M12 14.500v3M2.5 8h3M2.5 12h3M14.5 8h3M14.5 12h3"/>',
  user:'<circle cx="10" cy="7" r="3.2"/><path d="M3.5 17c.7-3.3 3.2-5 6.5-5s5.8 1.7 6.5 5"/>',
  menu:'<path d="M3 5.500h14M3 10h14M3 14.500h14"/>',
  side:'<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="M12.5 3.500v13"/>',
  fold:'<path d="m12 5-5 5 5 5"/>',
  close:'<path d="m5 5 10 10M15 5 5 15"/>',
  down:'<path d="M10 3v10m0 0-4-4m4 4 4-4M3.5 16.500h13"/>'
};
function icon(n){return `<svg class="ic" viewBox="0 0 20 20" aria-hidden="true">${ICONS[n]||""}</svg>`}

const TAG={live:"Live",stale:"Stale",paused:"Paused",unavailable:"Unavailable",invalid:"Invalid",leadsoff:"Electrodes off",disconnected:"Disconnected",connecting:"Connecting"};
function tag(status,text){return `<span class="tag t-${status}"><i></i>${esc(text||TAG[status]||status)}</span>`}

// Short tween to the new measured value; the final frame is always exactly the measured value
function tween(el,to,dec){
  const from=el._v;el._v=to;
  if(!isNum(to)){cancelAnimationFrame(el._r);setText(el,"--");return}
  if(!isNum(from)||from===to||REDUCED.matches||document.hidden){cancelAnimationFrame(el._r);setText(el,f1(to,dec));return}
  const t0=performance.now();cancelAnimationFrame(el._r);
  const step=now=>{const p=Math.min(1,(now-t0)/350),e=1-Math.pow(1-p,3);setText(el,f1(p===1?to:from+(to-from)*e,dec));if(p<1)el._r=requestAnimationFrame(step)};
  el._r=requestAnimationFrame(step);
}
