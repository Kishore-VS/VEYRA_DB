/* ---------- view: device settings, connection, wearer profile ---------- */
VIEWS.settings={title:"Device Settings",icon:"settings",poll:5000,
  mount(el){
    el.innerHTML=`<div class="hero"><div><h1 tabindex="-1">Device settings</h1><p>Connection, wearer details and sensors</p></div></div>
     ${card("Connection",`<div class="conn"><div class="cs" data-cs></div><p data-ct></p></div><dl class="facts" data-facts></dl><p class="row"><button type="button" class="btn" data-act="retry">Reconnect now</button><button type="button" class="btn ghost" data-act="pause"></button></p>
       <h3>If the device cannot be reached</h3><ol class="steps"><li>Check that the device is on. Its screen shows the hotspot name and address.</li><li>Open Wi-Fi settings and join <b data-ssid></b>. Use the password set in the device's firmware.</li><li>If the phone warns that this network has no internet, choose to stay connected. Turn mobile data off if pages still do not load.</li><li>Open <b>http://192.168.4.1</b> (type <b>http</b>, not https). <b>http://veyra.local</b> also works on many phones.</li><li>On a computer, opening the HTML file directly cannot reach the device. Run <b>python tools/run_dashboard.py</b> from the project folder instead.</li><li>Stay near the device, then press Reconnect now. Live data resumes by itself once the device answers.</li></ol>
       <details><summary>What the messages mean</summary><dl class="expl"><dt>Cannot be reached</dt><dd>This phone is not on the device's Wi-Fi, or the device is off.</dd><dt>Did not answer within 6 s</dt><dd>The device is busy or at the edge of range. The page keeps trying.</dd><dt>Could not be read, or incomplete reading</dt><dd>The reply was damaged or is from different firmware. It is dropped and never shown.</dd><dt>Device time is not advancing</dt><dd>The same reply keeps coming back, as with a saved demo copy. Values are marked stale.</dd></dl></details>`)}
     <div class="two">${card("Connection events",`<ul class="events" data-log></ul>`,{sub:"Since this page was opened"})}${card("Sensors",`<ul class="sens" data-sens></ul>`,{sub:"As reported by the device"})}</div>
     ${card("About the wearer",`<form data-prof><div class="fields"><label>Name or ID on the report<input type="text" maxlength="40" data-wearer autocomplete="off"></label><label>Village or district<input type="text" maxlength="40" data-area autocomplete="off"></label></div>
       <fieldset><legend>Exposure risk</legend><div class="chips">${Object.entries(RISKS).map(([k,v])=>`<label class="chip"><input type="checkbox" data-risk="${k}"><span>${esc(v)}</span></label>`).join("")}</div></fieldset>
       <p class="row"><button class="btn" type="submit" data-save disabled>Save to device</button></p><p class="msg" role="status" data-msg></p></form>`,{sub:"Saved on the device. Used for the warning rules and in your report."})}
     ${card("Data kept in this browser",`<p data-local></p><p class="row"><button type="button" class="btn ghost" data-wipe>Delete browser data</button></p><p class="msg" role="status" data-wmsg></p>`,{sub:"Minute averages, extra symptoms and notes. Anyone using this browser profile can see them."})}
     ${card("About VEYRA",`<p>VEYRA is a prototype, not a medical device. It cannot see a cyst: it watches for warning signs (fever, low oxygen, allergic reaction) and your symptoms, and tells you when to see a doctor. Skin temperature is lower than body temperature, so "fever" means a rise from your own normal.</p>
       <details><summary>Privacy</summary><p>Your readings, check-ins and name stay on this wearable. Minute averages, extra symptoms and notes stay in this browser. Choosing Open in Google Maps sends the position to Google. VEYRA has no account, no cloud, no cookies and no tracking. Nothing leaves the device unless you download the report PDF and give it to a doctor yourself, or have the street map on the GPS page turned on, which sends the position to OpenStreetMap. If the team has set an emergency phone number, an emergency also sends an SMS with the location. To delete everything on the device, ask the team to reset it.</p></details>
       <details><summary>Terms of use</summary><p>VEYRA is a research prototype from a 24-hour hackathon. It is not a medical device and does not give a diagnosis. It can miss warning signs or raise false ones. If you feel unwell, see a doctor whatever VEYRA shows. In an emergency, call 108.</p></details>
       <p class="fine">VEYRA by Team Tech_Forge · DATANYX'26, MJCET, Banjara Hills, Hyderabad · <a class="link" href="mailto:rayhanhameed5@gmail.com">rayhanhameed5@gmail.com</a></p>`)}`;
    this.filled=false;
    const f=$("[data-prof]",el),msg=$("[data-msg]",el),b=$("[data-save]",el);
    if(isGitHubPages())b.textContent="Unavailable on public site";
    f.onsubmit=async e=>{e.preventDefault();b.disabled=true;msg.className="msg";setText(msg,"Saving…");
      try{ingest(await api("/api/profile",{wearer:$("[data-wearer]",f).value.trim(),area:$("[data-area]",f).value.trim(),risks:$$("[data-risk]",f).filter(i=>i.checked).map(i=>i.dataset.risk)}),false);msg.className="msg ok";setText(msg,"Saved on the device.")}
      catch(x){msg.className="msg err";setText(msg,x.kind==="timeout"?"The device did not confirm. Wait for it to reconnect and check before saving again.":"Not saved. "+x.message+".")}
      b.disabled=false;refresh()};
    $("[data-wipe]",el).onclick=()=>{if(confirm("Delete the minute averages, extra symptoms and notes kept in this browser for "+deviceName()+"? Data on the device is not touched.")){Store.clear();setText($("[data-wmsg]",el),"Deleted.");refresh()}};
  },
  update(el){
    const c=connStatus();
    setHTML($("[data-cs]",el),tag(c,c==="live"?"Connected":"")+(isDemo()?'<span class="demo">DEMO</span>':""));setText($("[data-ct]",el),connText());setText($("[data-ssid]",el),deviceName());
    setText($("[data-act=pause]",el),Conn.paused?"Resume live updates":"Pause live updates");
    setHTML($("[data-facts]",el),[["Device",S?S.device:"Not identified yet",""],["Address",deviceIp(),isDemo()?"simulator or demo copy":"device hotspot"],["Last data received",Conn.lastOk?clock(Conn.lastOk):"never",Conn.lastOk?ago(Conn.lastOk):""],["Reply time",c==="live"&&Conn.rtt!==null?Conn.rtt+" ms":"--",Conn.bytes?(Conn.bytes/1024).toFixed(1)+" KB per reply":""],["Device clock",S?(S.time_ok?fmt(S.now):"not set"):"--",S&&!S.time_ok?"being set from this phone":""],["Stored reading every",S?S.interval_min+" min":"--",""]].map(([a,b,d])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd><small>${esc(d)}</small></div>`).join(""));
    setHTML($("[data-log]",el),Conn.log.length?Conn.log.map(e=>`<li><time>${clock(e.at)}</time>${esc(e.text)}</li>`).join(""):'<li class="empty">None yet.</li>');
    setHTML($("[data-sens]",el),sensorList());
    if(S&&!this.filled){this.filled=true;$("[data-wearer]",el).value=S.wearer||"";$("[data-area]",el).value=S.area||"";$$("[data-risk]",el).forEach(i=>i.checked=list(S.risks).includes(i.dataset.risk));$("[data-save]",el).disabled=isGitHubPages()}
    setText($("[data-local]",el),S?`${Store.log().length} minute averages and ${Store.notes().length} check-in records for ${deviceName()}${isDemo()?" (demo)":""}.`:"Available after the device has been identified.");
  },
  unmount(){}
};
