(()=>{"use strict";
const $=id=>document.getElementById(id);
const modal=$("onlineModal"),status=$("onlineModalStatus"),actions=$("onlineModalActions");
if(!modal||typeof sb==="undefined"||!sb)return;
let mode="random",selectedGame="",queueChannel=null,liveChannel=null,matchInfo=null,inviteUrl="",joining=false,attempting=false,chatLast=0,gameOpened=false;
const gameNames={chess:"الشطرنج",domino:"الدومينو",backgammon:"الطاولة"};
const alias=()=>typeof getZakiAlias==="function"?getZakiAlias():"لاعب ذكي";
function showModal(nextMode){mode=nextMode;selectedGame="";modal.hidden=false;modal.setAttribute("aria-hidden","false");$("onlineModalTitle").textContent=mode==="random"?"ابحث عن منافس":"أنشئ غرفة خاصة";$("onlineModalDesc").textContent=mode==="random"?"اختر اللعبة وسنبحث عن لاعب ينتظر نفس الطاولة.":"اختر اللعبة لإنشاء رابط دعوة خاص.";status.textContent="اختر لعبة للمتابعة.";actions.hidden=true;$("onlineShareInvite").hidden=true;$("onlineCopyInvite").hidden=true;document.querySelectorAll("[data-online-game]").forEach(b=>b.classList.remove("selected"));}
function closeModal(){if(queueChannel){sb.removeChannel(queueChannel);queueChannel=null;}modal.hidden=true;modal.setAttribute("aria-hidden","true");}
document.querySelectorAll("[data-online-close]").forEach(b=>b.addEventListener("click",closeModal));
$("randomOpponentButton")?.addEventListener("click",()=>showModal("random"));
$("createRoomButton")?.addEventListener("click",()=>showModal("private"));
function resultRow(data){return Array.isArray(data)?data[0]:data;}
async function ensurePlayer(){if(typeof ensureCloud==="function"&&!await ensureCloud())throw new Error("تعذر تسجيل دخول اللاعب. أعد المحاولة.");if(!playerId)throw new Error("لم يتم إنشاء هوية اللاعب.");return playerId;}
function setStatus(t){status.textContent=t;actions.hidden=false;}
async function startQueue(game){
 selectedGame=game;attempting=false;await ensurePlayer();setStatus("جارٍ الاتصال بطاولة "+gameNames[game]+"…");
 queueChannel=sb.channel("zaki-queue-"+game,{config:{private:true,broadcast:{self:false},presence:{key:String(playerId)}}});
 queueChannel.on("presence",{event:"sync"},()=>{const count=Object.keys(queueChannel.presenceState()).length;if(count>=2)tryMatch();});
 queueChannel.on("broadcast",{event:"match-found"},({payload})=>{if(payload&&payload.match_id)activateMatch({...payload,player_slot:payload.player1===playerId?1:2});});
 queueChannel.subscribe(async s=>{if(s==="SUBSCRIBED"){await queueChannel.track({alias:alias(),game,joined_at:new Date().toISOString()});setStatus("أنت في قائمة انتظار "+gameNames[game]+".\nنبحث عن لاعب آخر…");const count=Object.keys(queueChannel.presenceState()).length;if(count>=2)tryMatch();}else if(s==="CHANNEL_ERROR"||s==="TIMED_OUT"){setStatus("تعذر الاتصال بطاولة الانتظار. حاول مرة أخرى.");}});
}
async function tryMatch(){
 if(attempting||!queueChannel||!selectedGame)return;attempting=true;
 try{
  const {data,error}=await sb.rpc("zaki_matchmaking_join",{p_game:selectedGame});if(error)throw error;
  const row=resultRow(data);if(row&&row.match_id){await queueChannel.send({type:"broadcast",event:"match-found",payload:row});await activateMatch(row);}
  else{setStatus("تم تسجيلك في الانتظار. أول لاعب متاح سيدخل معك.");}
 }catch(e){console.error("matchmaking:",e);setStatus("تعذر إكمال المطابقة: "+(e.message||"خطأ اتصال"));}
 finally{attempting=false;}
}
async function createPrivateRoom(game){
 selectedGame=game;await ensurePlayer();setStatus("جارٍ إنشاء الغرفة…");
 const {data,error}=await sb.rpc("zaki_room_create",{p_game:game});if(error)throw error;
 const row=resultRow(data);if(!row?.invite_code)throw new Error("لم يصل رمز الدعوة.");
 inviteUrl=new URL(location.href);inviteUrl.search="";inviteUrl.searchParams.set("room",row.invite_code);inviteUrl=inviteUrl.toString();
 setStatus("غرفتك جاهزة للعبة "+gameNames[game]+".\nأرسل الرابط لصديقك وانتظر انضمامه.");
 $("onlineShareInvite").hidden=false;$("onlineCopyInvite").hidden=false;
 $("onlineShareInvite").onclick=()=>window.open("https://wa.me/?text="+encodeURIComponent("تعال نلعب "+gameNames[game]+" في نادي ذكي 👑\n"+inviteUrl),"_blank","noopener");
 $("onlineCopyInvite").onclick=async()=>{try{await navigator.clipboard.writeText(inviteUrl);showToast("تم نسخ رابط الغرفة.");}catch{showToast("تعذر النسخ.");}};
 matchInfo={match_id:row.match_id,game,player_slot:1,status:"waiting",invite_code:row.invite_code};
 await joinLive(matchInfo);
}
async function joinInvite(code){
 if(joining)return;joining=true;showModal("private");setStatus("جارٍ التحقق من رابط الدعوة…");
 try{await ensurePlayer();const {data,error}=await sb.rpc("zaki_room_join",{p_code:code});if(error)throw error;const row=resultRow(data);matchInfo={...row,match_id:row.match_id,player_slot:Number(row.player_slot)||2};await joinLive(matchInfo);}
 catch(e){console.error("room join:",e);setStatus(e.message==="room_not_found"?"الغرفة غير موجودة أو انتهت صلاحيتها.":e.message==="room_full"?"الغرفة اكتمل عدد لاعبيها.":("تعذر دخول الغرفة: "+(e.message||"خطأ")));}
 finally{joining=false;}
}
async function activateMatch(row){
 if(!row?.match_id||liveChannel)return;
 matchInfo={...row,match_id:row.match_id,player_slot:Number(row.player_slot)||(row.player1===playerId?1:2)};
 if(queueChannel){await sb.removeChannel(queueChannel);queueChannel=null;}
 await joinLive(matchInfo);
}
function addLiveMessage(name,text,self=false){
 const list=$("liveChatMessages");if(!list)return;const el=document.createElement("div");el.className="live-chat-message"+(self?" own":"");el.textContent=(self?"أنت":String(name||"منافس"))+": "+String(text||"").slice(0,120);list.appendChild(el);while(list.children.length>20)list.firstChild.remove();list.scrollTop=list.scrollHeight;
}
async function joinLive(info){
 if(liveChannel)return;
 gameOpened=false;
 $("liveChatMessages").innerHTML="";$("liveChatInput").value="";
 liveChannel=sb.channel("zaki-live-"+info.match_id,{config:{private:true,broadcast:{self:false},presence:{key:String(playerId)}}});
 liveChannel.on("presence",{event:"sync"},()=>{const count=Object.keys(liveChannel.presenceState()).length;$("liveMatchState").textContent=count>=2?"المنافس متصل — المباراة مباشرة":"بانتظار اتصال المنافس…";if(typeof window.onZakiPresenceUpdate==="function")window.onZakiPresenceUpdate();if(count>=2&&!gameOpened){gameOpened=true;openGame(info.game);closeModal();}if(info.status==="active"&&count>=2)liveChannel.send({type:"broadcast",event:"match-ready",payload:{game:info.game}});});
 liveChannel.on("broadcast",{event:"match-chat"},({payload})=>{if(payload&&payload.sender!==String(playerId)){if(info.game==="domino"&&typeof window.onZakiDominoChat==="function")window.onZakiDominoChat({name:payload.alias||"المنافس",text:payload.text});else addLiveMessage(payload.alias,payload.text,false);}});
 liveChannel.on("broadcast",{event:"game-action"},({payload})=>{if(payload&&payload.sender!==String(playerId)&&typeof window.onZakiLiveAction==="function")window.onZakiLiveAction(payload);});
 liveChannel.on("broadcast",{event:"match-ready"},()=>{$("liveMatchState").textContent="اللاعبان متصلان — جاهزون للعب.";});
 liveChannel.subscribe(async s=>{
  if(s==="SUBSCRIBED"){
   try{await liveChannel.track({alias:alias(),slot:info.player_slot,joined_at:new Date().toISOString()});}
   catch(e){console.error(e);$("liveMatchState").textContent="تعذر تسجيل حضورك.";}
   $("liveMatchTitle").textContent=gameNames[info.game]+" · مباراة مباشرة";
   $("liveMatchBar").hidden=false;
   setStatus(info.status==="active"?"تم الاتصال بالطاولة. افتح اللعبة وابدأ اللعب.":"الغرفة جاهزة. أرسل الدعوة وانتظر صديقك.");
   if(info.status==="active"){gameOpened=true;openGame(info.game);closeModal();}
  }else if(s==="CHANNEL_ERROR"||s==="TIMED_OUT"){$("liveMatchState").textContent="فشل الاتصال بقناة المباراة.";}
 });
 window.ZakiLiveRoom={
  info,
  send:async(event,payload)=>{if(!liveChannel)return false;const res=await liveChannel.send({type:"broadcast",event,payload:{...payload,sender:String(playerId)}});return res==="ok"||res?.status==="ok";},
  leave:async()=>{if(liveChannel)await sb.removeChannel(liveChannel);liveChannel=null;matchInfo=null;$("liveMatchBar").hidden=true;try{await sb.rpc("zaki_matchmaking_leave");}catch(e){console.warn("leave match:",e);}},
  isActive:()=>!!liveChannel,
  sendChat:async text=>{if(!liveChannel)return false;const clean=String(text||"").trim().slice(0,120);if(!clean)return false;const r=await liveChannel.send({type:"broadcast",event:"match-chat",payload:{sender:String(playerId),alias:alias(),text:clean,at:Date.now()}});return r==="ok"||r?.status==="ok";},
  opponent:()=>{if(!liveChannel||!matchInfo)return null;const entries=Object.values(liveChannel.presenceState()).flat();return entries.find(x=>String(x.slot)!==String(matchInfo.player_slot))||null;}
 };
}
function openGame(game){const tile=document.querySelector('[data-ai-game="'+game+'"]');if(tile)tile.click();}
document.querySelectorAll("[data-online-game]").forEach(b=>b.addEventListener("click",async()=>{
 const game=b.dataset.onlineGame;if(!["chess","domino","backgammon"].includes(game)){setStatus("اللعب المباشر لهذه اللعبة لم يكتمل بعد.");return;}selectedGame=game;document.querySelectorAll("[data-online-game]").forEach(x=>x.classList.toggle("selected",x===b));
 try{if(mode==="random")await startQueue(game);else await createPrivateRoom(game);}
 catch(e){console.error(e);setStatus("تعذر بدء العملية: "+(e.message||"خطأ غير متوقع"));}
}));
$("onlineCancel")?.addEventListener("click",async()=>{
 if(queueChannel){await sb.removeChannel(queueChannel);queueChannel=null;}
 if(liveChannel){await sb.removeChannel(liveChannel);liveChannel=null;$("liveMatchBar").hidden=true;}
 await sb.rpc("zaki_matchmaking_leave");
 closeModal();showToast("تم إيقاف الانتظار.");
});
$("liveChatForm")?.addEventListener("submit",async e=>{
 e.preventDefault();const input=$("liveChatInput"),text=input.value.trim();if(!text||!liveChannel)return;
 const now=Date.now();if(now-chatLast<1000){showToast("انتظر لحظة قبل إرسال رسالة أخرى.");return;}chatLast=now;
 const ok=await window.ZakiLiveRoom.send("match-chat",{alias:alias(),text:text.slice(0,120),at:now});if(ok){addLiveMessage(alias(),text,true);input.value="";}else showToast("تعذر إرسال الرسالة.");
});
$("liveMatchLeave")?.addEventListener("click",async()=>{if(window.ZakiLiveRoom)await window.ZakiLiveRoom.leave();showToast("غادرت المباراة.");const gameScreen=$("aiGameScreen");gameScreen.classList.remove("active","domino-match-active");$("homeScreen").classList.add("active");$("chatLauncher").hidden=false;$("chatLauncher").setAttribute("aria-label","فتح كافيه اللاعبين");$("chatLauncher").title="كافيه اللاعبين";$("chatLauncher").classList.remove("active");$("chatDrawer").classList.remove("open");$("chatDrawer").setAttribute("aria-hidden","true");});
const params=new URLSearchParams(location.search);const invite=params.get("room");if(invite&&/^[A-F0-9]{16}$/i.test(invite)){setTimeout(()=>joinInvite(invite),350);}
window.addEventListener("beforeunload",()=>{if(queueChannel)sb.removeChannel(queueChannel);if(liveChannel)sb.removeChannel(liveChannel);});
})();