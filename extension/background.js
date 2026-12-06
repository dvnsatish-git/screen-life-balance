// Persist the previous sample: MV3 service workers can stop between alarms.
const HOSTS={"youtube.com":"YouTube","instagram.com":"Instagram","tiktok.com":"TikTok"};
const today=()=>new Date().toLocaleDateString("en-CA");
const icon="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==";
async function sample(){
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
  alerted=true;
  try{await chrome.notifications.create("screen-break-"+Date.now(),{type:"basic",iconUrl:icon,title:"Time for a screen break!",message:"Coco says: Enjoy a fun offline adventure!",priority:2})}catch(e){console.warn("Notification failed:",e)}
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
