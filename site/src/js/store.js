/* ---------- store: what this browser keeps (the device API has no room for it) ----------
   Separate keys per device and for demo data, so simulated readings can never mix with a wearer's. */
const LOG_DAYS=7, LOG_MAX=4000;
const Store={
  min:null,acc:null,mem:{},
  key(n){return "veyra:"+(isDemo()?"demo:":"")+deviceName()+":"+n},
  read(n){const k=this.key(n);if(!this.mem[k]){let v=null;try{v=JSON.parse(localStorage.getItem(k))}catch(e){}this.mem[k]=Array.isArray(v)?v:[]}return this.mem[k]},
  write(n,v){const k=this.key(n);this.mem[k]=v;try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},
  // one-minute averages of the valid readings received while the page is open
  record(now){
    const m=Math.floor(now/60000),ns=this.key("log");
    if(this.acc&&(this.min!==m||this.ns!==ns)){
      const row={t:this.min*60};let any=false;
      for(const k in this.acc){const a=this.acc[k];if(a.n){row[k]=Math.round(a.s/a.n*100)/100;any=true}}
      if(any&&this.ns===ns){const cut=Date.now()/1000-LOG_DAYS*86400;this.write("log",[...this.read("log"),row].filter(r=>r.t>cut).slice(-LOG_MAX))}
      this.acc=null;
    }
    if(!this.acc){this.acc={hr:{s:0,n:0},spo2:{s:0,n:0},temp:{s:0,n:0},gsr:{s:0,n:0}};this.min=m;this.ns=ns}
    for(const k in this.acc){const q=check(k,S);if(q.status==="ok"){this.acc[k].s+=q.v;this.acc[k].n++}}
  },
  log(){return S?this.read("log"):[]},
  notes(){return S?this.read("checkins"):[]},
  addNote(n){return this.write("checkins",[n,...this.notes()].slice(0,100))},
  clear(){for(const n of["log","checkins"]){const k=this.key(n);delete this.mem[k];try{localStorage.removeItem(k)}catch(e){}}this.acc=null}
};
// Device check-ins (newest 5, authoritative) merged with what this browser remembers about them
function checkinHistory(){
  if(!S)return[];
  const notes=Store.notes(),used=new Set();
  const rows=list(S.checkins).map(c=>{
    const n=c.t?notes.find(x=>x.t===c.t):null;if(n)used.add(n);
    return{t:c.t,symptoms:list(c.symptoms),days:c.days||0,extra:n?list(n.extra):[],notes:n?n.notes:"",onDevice:true,local:!!n&&(!!list(n.extra).length||!!n.notes)};
  });
  for(const n of notes)if(!used.has(n))rows.push({t:n.t||n.at,symptoms:list(n.symptoms),days:n.days||0,extra:list(n.extra),notes:n.notes||"",onDevice:false,local:true});
  return rows.sort((a,b)=>(b.t||0)-(a.t||0));
}
