// Persist the previous sample: MV3 service workers can stop between alarms.
const HOSTS={"youtube.com":"YouTube","instagram.com":"Instagram","tiktok.com":"TikTok"};
const today=()=>new Date().toLocaleDateString("en-CA");
const icon=chrome.runtime.getURL("icon.svg");
async function showBuddy(){
 const tabs=await chrome.tabs.query({active:true,lastFocusedWindow:true});
 const tab=tabs[0];
 if(!tab?.id||!/^https:\/\/(www\.)?(youtube\.com|instagram\.com|tiktok\.com)\//.test(tab.url||"")) return false;
 await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
  document.getElementById("slb-buddy-alert")?.remove();
  const box=document.createElement("div");box.id="slb-buddy-alert";
  box.style.cssText="position:fixed!important;z-index:2147483647!important;right:24px!important;top:24px!important;width:310px!important;padding:22px!important;border:4px solid #7956e8!important;border-radius:22px!important;background:#fff9ed!important;color:#34236c!important;box-shadow:0 10px 40px #0005!important;font:700 20px system-ui!important;text-align:center!important";
  const title=document.createElement("div");title.textContent="🐶 Coco says: Time for a screen break!";box.append(title);
  const detail=document.createElement("p");detail.style.cssText="font:16px system-ui;margin:12px 0";detail.textContent="You reached your screen-time limit. Enjoy an offline adventure!";box.append(detail);
  const btn=document.createElement("button");btn.textContent="Got it!";btn.style.cssText="background:#7956e8;color:white;border:0;padding:10px 24px;border-radius:12px;cursor:pointer";btn.onclick=()=>box.remove();box.append(btn);document.body.append(box);
 }});return true;
}
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{if(msg?.type==="TEST_REMINDER"){(async()=>{let overlay=false,notification=false,error="";try{overlay=await showBuddy()}catch(e){error=String(e)}try{await chrome.notifications.create("slb-test-"+Date.now(),{type:"basic",iconUrl:icon,title:"Screen Life Balance test",message:"Coco says: Time for a screen break!"});notification=true}catch(e){error+=(error?"; ":"")+String(e)}sendResponse({overlay,notification,error})})();return true}});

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
  try{await showBuddy()}catch(e){console.warn("Buddy reminder failed:",e)}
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
