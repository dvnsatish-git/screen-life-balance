// Persist the previous sample: MV3 service workers can stop between alarms.
const HOSTS={"youtube.com":"YouTube","instagram.com":"Instagram","tiktok.com":"TikTok"};
const today=()=>new Date().toLocaleDateString("en-CA");
const icon=chrome.runtime.getURL("icon.svg");
async function showBuddy(){
 const settings=await chrome.storage.local.get(["ringSeconds","buddyName"]); const ringSeconds=settings.ringSeconds===60?60:30;
 const tabs=await chrome.tabs.query({active:true,lastFocusedWindow:true});
 const tab=tabs[0];
 if(!tab?.id||!/^https:\/\/(www\.)?(youtube\.com|instagram\.com|tiktok\.com)\//.test(tab.url||"")) return false;
 await chrome.scripting.executeScript({target:{tabId:tab.id},func:(ringSeconds,buddyName)=>{
  document.getElementById("slb-buddy-alert")?.remove();
  window.__slbStopRing?.();
  let audio=null,interval=null,timeout=null;
  function stopRing(){if(interval)clearInterval(interval);if(timeout)clearTimeout(timeout);interval=null;timeout=null;try{audio?.close()}catch(e){}audio=null;}
  window.__slbStopRing=stopRing;
  async function startRing(){
   stopRing();
   try{
    audio=new (window.AudioContext||window.webkitAudioContext)();
    await audio.resume();
    const bark=()=>{
     if(!audio||audio.state!=="running")return;
     const t=audio.currentTime;
     // Two short, raspy, low-pitched bursts approximate a dog's "woof woof".
     for(const [offset,duration] of [[0,0.18],[0.24,0.23]]){
      const n=Math.floor(audio.sampleRate*duration);
      const buffer=audio.createBuffer(1,n,audio.sampleRate);
      const data=buffer.getChannelData(0);
      for(let i=0;i<n;i++)data[i]=(Math.random()*2-1);
      const noise=audio.createBufferSource();noise.buffer=buffer;
      const filter=audio.createBiquadFilter();filter.type="bandpass";filter.frequency.setValueAtTime(500,t+offset);filter.frequency.exponentialRampToValueAtTime(210,t+offset+duration);filter.Q.value=0.8;
      const gain=audio.createGain();gain.gain.setValueAtTime(0.0001,t+offset);gain.gain.exponentialRampToValueAtTime(0.45,t+offset+0.025);gain.gain.exponentialRampToValueAtTime(0.0001,t+offset+duration);
      noise.connect(filter).connect(gain).connect(audio.destination);
      noise.start(t+offset);noise.stop(t+offset+duration);
      const osc=audio.createOscillator(),og=audio.createGain();
      osc.type="sawtooth";osc.frequency.setValueAtTime(155,t+offset);osc.frequency.exponentialRampToValueAtTime(85,t+offset+duration);
      og.gain.setValueAtTime(0.0001,t+offset);og.gain.exponentialRampToValueAtTime(0.075,t+offset+0.03);og.gain.exponentialRampToValueAtTime(0.0001,t+offset+duration);
      osc.connect(og).connect(audio.destination);osc.start(t+offset);osc.stop(t+offset+duration);
     }
    };
    bark();interval=setInterval(bark,1600);timeout=setTimeout(stopRing,ringSeconds*1000);
    return audio.state==="running";
   }catch(e){console.warn("SLB bark sound blocked",e);return false}
  }
  const box=document.createElement("div");box.id="slb-buddy-alert";
  box.style.cssText="position:fixed!important;z-index:2147483647!important;right:24px!important;top:24px!important;width:310px!important;padding:22px!important;border:4px solid #7956e8!important;border-radius:22px!important;background:#fff9ed!important;color:#34236c!important;box-shadow:0 10px 40px #0005!important;font:700 20px system-ui!important;text-align:center!important";
  const title=document.createElement("div");title.textContent=buddyName+" says: Time for a screen break!";box.append(title);
  const detail=document.createElement("p");detail.style.cssText="font:16px system-ui;margin:12px 0";detail.textContent="You reached your screen-time limit. Enjoy an offline adventure!";box.append(detail);
  const btn=document.createElement("button");btn.textContent="Got it!";btn.style.cssText="background:#7956e8;color:white;border:0;padding:10px 24px;border-radius:12px;cursor:pointer";btn.onclick=()=>{stopRing();box.remove();chrome.runtime.sendMessage({type:"STOP_RING"}).catch(()=>{})};box.append(btn);
  const stop=document.createElement("button");stop.textContent="🔕 Stop ringing";stop.style.cssText="display:block;margin:10px auto;background:#f3e4ff;color:#34236c;border:1px solid #7956e8;padding:10px 18px;border-radius:12px;cursor:pointer";stop.onclick=()=>{stopRing();chrome.runtime.sendMessage({type:"STOP_RING"}).catch(()=>{})};box.append(stop);
  const play=document.createElement("button");play.textContent="🐶 Play bark";play.style.cssText="display:block;margin:8px auto;background:#7956e8;color:white;border:0;padding:10px 18px;border-radius:12px;cursor:pointer";play.onclick=()=>startRing();box.append(play);
  document.body.append(box);
 },args:[ringSeconds,["Coco","Fudge","Blaze","Mittens"].includes(settings.buddyName)?settings.buddyName:"Coco"]});return true;
}
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{if(msg?.type==="TEST_REMINDER"){(async()=>{let overlay=false,notification=false,error="";try{overlay=await showBuddy()}catch(e){error=String(e)}try{await chrome.notifications.create("slb-test-"+Date.now(),{type:"basic",iconUrl:icon,title:"Screen Life Balance test",message:"Coco says: Time for a screen break!"});notification=true}catch(e){error+=(error?"; ":"")+String(e)}sendResponse({overlay,notification,error})})();return true}});

let queue=Promise.resolve();function sample(){queue=queue.then(sampleOnce).catch(console.warn);return queue} async function sampleOnce(){
 const now=Date.now(),day=today();
 const d=await chrome.storage.local.get(["day","usage","limit","alerted","sampleAt","sampleApp"]);
 let usage=d.day===day?(d.usage||{}):{};
 let alerted=d.day===day?!!d.alerted:false;
 let app=null;
 try{
  const wins=await chrome.windows.getAll({populate:true});
  const focused=wins.find(w=>w.focused&&w.type==="normal");
  if(focused && await chrome.idle.queryState(60)==="active"){
   const tab=focused.tabs?.find(t=>t.active);
   const host=new URL(tab?.url||"").hostname.replace(/^www\./,"");
   app=Object.entries(HOSTS).find(([domain])=>host===domain||host.endsWith("."+domain))?.[1]||null;
  }
 }catch(e){console.warn("Screen Life Balance sampling:",e)}
 // Count only time during which the same supported site remained active.
 if(d.day===day&&app&&d.sampleApp===app&&Number.isFinite(d.sampleAt)){
  const elapsed=Math.max(0,Math.min(60000,now-d.sampleAt));
  usage[app]=(usage[app]||0)+elapsed;
 }
 const total=Object.values(usage).reduce((a,b)=>a+b,0);
 const limit=Math.max(1,Number(d.limit)||30);
 if(total>=limit*60000&&!alerted){
  try{await showBuddy();await ring()}catch(e){console.warn("Buddy reminder failed:",e)}
  try{await chrome.notifications.create("screen-break-"+Date.now(),{type:"basic",iconUrl:icon,title:"Time for a screen break!",message:"Coco says: Enjoy a fun offline adventure!",priority:2}); alerted=true;}catch(e){console.warn("Notification failed:",e)}
 }
 await chrome.storage.local.set({day,usage,alerted,sampleAt:now,sampleApp:app});
}
chrome.runtime.onInstalled.addListener(()=>{chrome.alarms.create("slb-track",{periodInMinutes:0.5});sample()});
chrome.runtime.onStartup.addListener(()=>{chrome.alarms.create("slb-track",{periodInMinutes:0.5});sample()});
chrome.alarms.onAlarm.addListener(a=>{if(a.name==="slb-track")sample()});
chrome.tabs.onActivated.addListener(()=>sample());
chrome.windows.onFocusChanged.addListener(()=>sample());
chrome.alarms.create("slb-track",{periodInMinutes:0.5});
sample();

async function ring(){const {ringSeconds}=await chrome.storage.local.get("ringSeconds");if(!(await chrome.offscreen.hasDocument()))await chrome.offscreen.createDocument({url:"offscreen.html",reasons:["AUDIO_PLAYBACK"],justification:"Play the selected screen break reminder"});await chrome.runtime.sendMessage({type:"OFFSCREEN_RING",seconds:ringSeconds===60?60:30})}
chrome.runtime.onMessage.addListener(msg=>{if(msg?.type==="STOP_RING")chrome.runtime.sendMessage({type:"OFFSCREEN_STOP"}).catch(()=>{});if(msg?.type==="TEST_REMINDER")ring().catch(console.warn)});
