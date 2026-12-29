(()=>{"use strict";
const $=id=>document.getElementById(id);
const launcher=$("chatLauncher"),drawer=$("chatDrawer"),list=$("chatMessages"),form=$("chatForm"),input=$("chatInput");
if(!launcher||!drawer||!form)return;
let channel=null,connected=false,online=0,lastSent=0,recent=[],presenceKey=null,connecting=null;
const escName=()=>String(localStorage.getItem("zakiNickname")||"لاعب ذكي").trim().slice(0,24)||"لاعب ذكي";
function currentXp(){return typeof stats!=="undefined"?Math.max(0,Number(stats.xp)||0):0;}
function currentLevel(){return Math.floor(currentXp()/250)+1;}
function render(){
 list.innerHTML="";
 if(!recent.length){const p=document.createElement("p");p.className="chat-empty";p.textContent="مفيش رسائل لسه — ابدأ أنت التحية 👋";list.appendChild(p);return;}
 recent.slice(-30).forEach(m=>{const row=document.createElement("article");row.className="chat-message"+(m.self?" own":"");const meta=document.createElement("div");meta.className="chat-message-meta";const name=document.createElement("b");name.textContent=m.name;const lvl=document.createElement("small");lvl.textContent="مستوى "+m.level+" · "+m.xp+" XP";meta.append(name,lvl);const body=document.createElement("p");body.textContent=m.text;const time=document.createElement("time");time.textContent=new Date(m.at).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"});row.append(meta,body,time);list.appendChild(row);});
 list.scrollTop=list.scrollHeight;
}
function setOnline(n){online=Math.max(0,n);$("chatOnlineCount").textContent=connected?online+" لاعب متصل":"جارٍ الاتصال…";$("chatOnlineDot").classList.toggle("online",connected);}
function addMessage(payload,self=false){if(!payload||typeof payload.text!=="string"||payload.text.length>180)return;const id=String(payload.id||"");if(id&&recent.some(x=>x.id===id))return;recent.push({id,name:String(payload.name||"لاعب").slice(0,24),level:Math.max(1,Math.min(999,Number(payload.level)||1)),xp:Math.max(0,Math.min(100000000,Number(payload.xp)||0)),text:payload.text.slice(0,180),at:Number(payload.at)||Date.now(),self});recent=recent.slice(-30);render();}
async function connect(){
 if(connected)return true;if(connecting)return connecting;
 if(typeof sb==="undefined"||!sb){$("chatOnlineCount").textContent="الاتصال غير متاح";return false;}
 if(typeof ensureCloud==="function"&&!await ensureCloud())return false;
 if(channel){await sb.removeChannel(channel);channel=null;}
 presenceKey=typeof playerId!=="undefined"&&playerId?playerId:("guest-"+Math.random().toString(36).slice(2));
 channel=sb.channel("zaki-cafe-private",{config:{private:true,broadcast:{self:false},presence:{key:String(presenceKey)}}});
 channel.on("broadcast",{event:"chat-message"},({payload})=>addMessage(payload,false));
 channel.on("presence",{event:"sync"},()=>setOnline(Object.keys(channel.presenceState()).length));
 connecting=new Promise(resolve=>{const timeout=setTimeout(()=>resolve(false),9000);channel.subscribe(async status=>{if(status==="SUBSCRIBED"){connected=true;await channel.track({name:escName(),level:Number(currentLevel()),xp:currentXp(),online_at:new Date().toISOString()});setOnline(Object.keys(channel.presenceState()).length);clearTimeout(timeout);resolve(true);}else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){connected=false;setOnline(0);clearTimeout(timeout);resolve(false);}});});
 const ok=await connecting;connecting=null;return ok;
}
launcher.addEventListener("click",()=>{const open=drawer.classList.toggle("open");drawer.setAttribute("aria-hidden",String(!open));launcher.classList.toggle("active",open);if(open){connect();input.focus();}});
$("chatClose").addEventListener("click",()=>{drawer.classList.remove("open");drawer.setAttribute("aria-hidden","true");launcher.classList.remove("active");});
form.addEventListener("submit",async e=>{e.preventDefault();const text=input.value.trim();if(!text)return;if(!connected||!channel){const ok=await connect();if(!ok){showToast("الشات لسه بيتصل — جرّب الإرسال كمان لحظة.");return;}}
 const now=Date.now();if(now-lastSent<1800){showToast("استنى لحظة قبل إرسال رسالة جديدة.");return;}lastSent=now;
 const payload={id:presenceKey+"-"+now+"-"+Math.random().toString(36).slice(2,6),name:escName(),level:Number(currentLevel()),xp:currentXp(),text:text.slice(0,180),at:now};
 addMessage(payload,true);input.value="";const result=await channel.send({type:"broadcast",event:"chat-message",payload});if(result!=="ok"&&result?.status!=="ok")showToast("تعذر إرسال الرسالة، حاول تاني.");
});
window.addEventListener("beforeunload",()=>{if(channel&&typeof sb!=="undefined")sb.removeChannel(channel);});
})();