(()=>{"use strict";
const $=id=>document.getElementById(id);
let state=null,timer=null,timeoutKey="",autoDrawKey="",busy=false,starting=false,selected=null,reactionAt=0,chatSentAt=0,chatMatchId="",roundTimer=null,roundKey="",dominoMuted=localStorage.getItem("zakiDominoMuted")==="1",dominoAudio=null;
const reactions=["نقلة معلم 👏","العب بسرعة ⏱️","يا سلام 🔥","حظ أوفر 😂"];
const live=()=>window.ZakiLiveRoom?.isActive()&&window.ZakiLiveRoom.info?.game==="domino";
const slot=()=>Number(window.ZakiLiveRoom?.info?.player_slot)||1;
const ownTurn=()=>state&&state.current_player===playerId&&state.status==="playing";
function openingTile(){if(!state||state.round_no!==1||state.chain.length)return null;return (state.hand||[]).filter(t=>t.a===t.b).sort((a,b)=>b.a-a.a)[0]||null;}
function appendMatchChat(name,text,self=false){const list=$("dominoMatchChatMessages");if(list){const item=document.createElement("div");item.className="domino-match-chat-message"+(self?" own":"");const who=document.createElement("b");who.textContent=self?"أنت":String(name||"المنافس");const body=document.createElement("span");body.textContent=String(text||"").slice(0,120);item.append(who,body);list.appendChild(item);while(list.children.length>18)list.firstChild.remove();list.scrollTop=list.scrollHeight;}const bubble=$(self?"dominoOwnChatBubble":"dominoOpponentChatBubble");if(bubble){bubble.textContent=String(text||"").slice(0,90);bubble.hidden=false;clearTimeout(bubble._hide);bubble._hide=setTimeout(()=>bubble.hidden=true,3500);}}
async function sendMatchChat(value){const text=String(value||"").trim().slice(0,120);if(!text)return;if(!live()||!window.ZakiLiveRoom?.sendChat){showToast("المحادثة الخاصة متاحة أثناء المباراة المباشرة.");return;}const now=Date.now();if(now-chatSentAt<1000){showToast("استنى لحظة قبل إرسال رسالة أخرى.");return;}chatSentAt=now;const ok=await window.ZakiLiveRoom.sendChat(text);if(ok)appendMatchChat(typeof getZakiAlias==="function"?getZakiAlias():"أنت",text,true);else showToast("تعذر إرسال الرسالة.");}
window.onZakiDominoChat=p=>{if(activeGame()&&p)appendMatchChat(p.name,p.text,false);};
function clickSound(){if(dominoMuted)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;dominoAudio=dominoAudio||new C();if(dominoAudio.state==="suspended")dominoAudio.resume();const t=dominoAudio.currentTime,sr=dominoAudio.sampleRate,len=Math.max(1,Math.floor(sr*.045)),buffer=dominoAudio.createBuffer(1,len,sr),data=buffer.getChannelData(0);for(let i=0;i<len;i++){const fade=1-i/len;data[i]=(Math.random()*2-1)*fade*fade;}const noise=dominoAudio.createBufferSource(),filter=dominoAudio.createBiquadFilter(),ng=dominoAudio.createGain();noise.buffer=buffer;filter.type="lowpass";filter.frequency.setValueAtTime(1500,t);ng.gain.setValueAtTime(.0001,t);ng.gain.exponentialRampToValueAtTime(.11,t+.004);ng.gain.exponentialRampToValueAtTime(.0001,t+.05);noise.connect(filter);filter.connect(ng);ng.connect(dominoAudio.destination);const osc=dominoAudio.createOscillator(),og=dominoAudio.createGain();osc.type="sine";osc.frequency.setValueAtTime(155,t);osc.frequency.exponentialRampToValueAtTime(78,t+.075);og.gain.setValueAtTime(.0001,t);og.gain.exponentialRampToValueAtTime(.08,t+.006);og.gain.exponentialRampToValueAtTime(.0001,t+.085);osc.connect(og);og.connect(dominoAudio.destination);noise.start(t);noise.stop(t+.05);osc.start(t);osc.stop(t+.09);}catch(e){}}
function pipFace(n){const s=document.createElement("span");s.className="domino-half";const pos={0:[],1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,3,6,2,5,8]}[n]||[];pos.forEach(p=>{const d=document.createElement("i");d.className="domino-pip";d.style.gridRow=String(Math.floor(p/3)+1);d.style.gridColumn=String(p%3+1);s.appendChild(d)});return s}
function tileEl(t,vertical=false){const b=document.createElement("button");b.type="button";b.className="domino-tile domino-"+(vertical?"vertical":"horizontal");b.setAttribute("aria-label",t.a+" ثم "+t.b);b.append(pipFace(t.a),document.createElement("i"),pipFace(t.b));return b}
function endsFor(t){if(!state.chain.length)return {left:true,right:true};const l=state.chain[0].a,r=state.chain[state.chain.length-1].b;return {left:t.a===l||t.b===l,right:t.a===r||t.b===r}}
function ensureExtras(){
 const panel=$("dominoPanel");if(!panel)return;
 let clock=$("liveDominoClock");if(!clock){clock=document.createElement("div");clock.id="liveDominoClock";clock.className="live-domino-clock";clock.innerHTML='<div class="live-domino-clock-top"><b>وقت النقلة</b><strong id="liveDominoSeconds">20</strong></div><div class="live-domino-track"><i id="liveDominoTrack"></i></div>'; $("dominoStatus").after(clock);}
 let reactionsBox=$("liveDominoReactions");if(reactionsBox)reactionsBox.remove();
 let opponent=$("dominoOpponentCard");if(!opponent){opponent=document.createElement("div");opponent.id="dominoOpponentCard";opponent.className="domino-opponent-card";opponent.innerHTML='<span class="domino-opponent-avatar">♟️</span><div class="domino-opponent-meta"><b id="dominoOpponentName">المنافس</b><small>خصمك على الطاولة</small></div><span class="domino-opponent-count"><b id="dominoOpponentCount">7</b><small>قطعة</small></span><span id="dominoReactionBubble" class="domino-reaction-bubble" hidden></span>';panel.insertBefore(opponent,panel.firstChild);}
 let mute=$("dominoMuteButton");if(!mute){mute=document.createElement("button");mute.id="dominoMuteButton";mute.type="button";mute.className="domino-mute-button";mute.addEventListener("click",()=>{dominoMuted=!dominoMuted;localStorage.setItem("zakiDominoMuted",dominoMuted?"1":"0");mute.textContent=dominoMuted?"🔇 مكتوم":"🔊 الصوت";});opponent.appendChild(mute);}mute.textContent=dominoMuted?"🔇 مكتوم":"🔊 الصوت";
 const chatToggle=$("dominoMatchChatToggle");if(chatToggle)chatToggle.remove();
 let bubble=$("dominoOpponentChatBubble");if(!bubble){bubble=document.createElement("span");bubble.id="dominoOpponentChatBubble";bubble.className="domino-opponent-chat-bubble";bubble.hidden=true;opponent.querySelector(".domino-opponent-meta")?.appendChild(bubble);}let ownBubble=$("dominoOwnChatBubble");if(!ownBubble){ownBubble=document.createElement("span");ownBubble.id="dominoOwnChatBubble";ownBubble.className="domino-own-chat-bubble";ownBubble.hidden=true;$("dominoHand")?.before(ownBubble);}
 let chatBox=$("dominoMatchChatBox");if(!chatBox){chatBox=document.createElement("section");chatBox.id="dominoMatchChatBox";chatBox.className="domino-match-chat-box";chatBox.hidden=true;chatBox.innerHTML='<div id="dominoMatchChatMessages" class="domino-match-chat-messages" aria-live="polite"></div><div class="domino-chat-quick"><button type="button" data-domino-chat="👏">👏</button><button type="button" data-domino-chat="😂">😂</button><button type="button" data-domino-chat="🔥">🔥</button><button type="button" data-domino-chat="❤️">❤️</button><button type="button" data-domino-chat="نقلة معلم 👑">نقلة معلم</button><button type="button" data-domino-chat="حظ أوفر 😄">حظ أوفر</button></div><form id="dominoMatchChatForm" class="domino-match-chat-form"><input id="dominoMatchChatInput" maxlength="120" placeholder="رسالة خاصة بطاولة المباراة..." autocomplete="off"><button type="submit">إرسال</button></form>';opponent.after(chatBox);chatBox.querySelectorAll("[data-domino-chat]").forEach(b=>b.addEventListener("click",()=>sendMatchChat(b.dataset.dominoChat)));chatBox.querySelector("#dominoMatchChatForm").addEventListener("submit",e=>{e.preventDefault();const input=$("dominoMatchChatInput");sendMatchChat(input.value);input.value="";});}
 if(!live())chatBox.hidden=true;
}
window.ZakiDominoChatToggle=()=>{if(!live())return;ensureExtras();const box=$("dominoMatchChatBox");if(!box)return;box.hidden=!box.hidden;const launcher=$("chatLauncher");launcher?.classList.toggle("active",!box.hidden);if(!box.hidden)$("dominoMatchChatInput")?.focus();};
function updateOpponent(){const info=window.ZakiLiveRoom?.opponent?.();if(info?.alias){$("dominoOpponentName").textContent=String(info.alias).slice(0,24);$("dominoOpponentCard").querySelector(".domino-opponent-avatar").textContent="👤";}else{$("dominoOpponentName").textContent="المنافس";}}
function renderPips(){const counts=Array(7).fill(0);(state.chain||[]).forEach(t=>{for(let n=0;n<=6;n++)if(t.a===n||t.b===n)counts[n]++;});const box=$("dominoPipCounts");box.innerHTML="";counts.forEach((count,n)=>{const item=document.createElement("div");item.className="pip-count";const face=pipFace(n);face.classList.add("pip-count-face");const num=document.createElement("b");num.textContent=String(count);const label=document.createElement("small");label.textContent="قطعة";item.append(face,num,label);box.appendChild(item);});}
function showReveal(){
 const reveal=$("dominoAiReveal"),oppSlot=slot()===1?"2":"1",hand=state.revealed_hands?.[oppSlot];
 reveal.innerHTML="";if(Array.isArray(hand))hand.forEach(t=>reveal.appendChild(tileEl(t,true)));
 reveal.hidden=!Array.isArray(hand);reveal.parentElement.hidden=!Array.isArray(hand);
}
function paint(){
 if(!state)return;ensureExtras();updateOpponent();
 $("dominoStatus").textContent=state.status==="finished"?"انتهت المباراة":state.status==="round_over"?"انتهت الجولة — نستعد للجولة الجديدة":ownTurn()?"دورك — اختار قطعة مضيئة.":"دور المنافس…";
 $("dominoOpponentCount").textContent=state.hand_count??0;
 $("dominoMatchHuman").textContent=state.scores?.[String(slot())]??0;
 $("dominoMatchAI").textContent=state.scores?.[String(slot()===1?2:1)]??0;
 $("dominoBoneyardCount").textContent=state.pile_count??0;
 const scoreLabels=$("dominoMatchScore").querySelectorAll("small");if(scoreLabels[1])scoreLabels[1].textContent="المنافس";
 window.ZakiDominoUI?.renderSnake($("dominoChain"),state.chain||[],(t,vertical=false)=>{const b=tileEl(t,vertical||t.a===t.b);if(t.id===state.last_move_tile_id)b.classList.add("ai-last-played");return b;},state.opening_tile_id);
 const hand=$("dominoHand");hand.innerHTML="";const opening=openingTile();(state.hand||[]).forEach(t=>{const openingRequired=state.round_no===1&&!state.chain.length;const playable=ownTurn()&&(!openingRequired||!opening||t.id===opening.id)&&Object.values(endsFor(t)).some(Boolean);const b=tileEl(t,true);b.disabled=!playable;b.classList.toggle("domino-playable",playable);b.classList.toggle("unplayable",!playable);b.addEventListener("click",()=>chooseTile(t));hand.appendChild(b);});
 renderPips();showReveal();
 const layer=$("dominoEnds");if(selected){const e=endsFor(selected);window.ZakiDominoUI?.showGhostSlots($("dominoTableStage"),layer,e,end=>applyAction("place",selected.id,end));}else{layer.hidden=true;layer.innerHTML="";}
 const ended=state.status==="round_over"||state.status==="finished";
 $("dominoPlayArea").hidden=state.status==="finished";
 $("dominoRoundResult").hidden=state.status!=="round_over";
 $("dominoMatchResult").hidden=state.status!=="finished";
 if(ended){const winner=state.last_round_winner===playerId?"كسبت الجولة!":state.last_round_winner?"المنافس كسب الجولة":"الجولة انتهت بالتعادل";$("dominoRoundWinner").textContent=winner;$("dominoRoundDetail").textContent=(state.last_round_message||"انتهت الجولة")+(state.last_round_points?" · "+state.last_round_points+" نقطة":" · بدون نقاط");}
 if(state.status==="finished"){
  const won=(Number(state.scores?.[String(slot())])||0)>=100;
  $("dominoMatchTitle").textContent=won?"انتصار!":"حظ أوفر";$("dominoMatchDetail").textContent="انتهت المباراة عند 100 نقطة.";
  $("dominoFinalHuman").textContent=state.scores?.[String(slot())]||0;$("dominoFinalAI").textContent=state.scores?.[String(slot()===1?2:1)]||0;$("dominoEarnedXp").textContent=won?"+60 XP":"+15 XP";
 }
 if(ownTurn()){
  const canMove=(state.hand||[]).some(t=>Object.values(endsFor(t)).some(Boolean));
  const key=state.round_no+":"+state.turn_started_at+":"+state.current_player;
  if(!canMove&&autoDrawKey!==key){autoDrawKey=key;setTimeout(()=>{if(ownTurn()&&!busy)applyAction("auto_draw");},180);}
 }
 if(state.status==="round_over")scheduleNextRound();
 else{clearTimeout(roundTimer);roundTimer=null;roundKey="";}
}
function publicState(s){return {match_id:s.match_id,event:s.event,chain:s.chain,current_player:s.current_player,scores:s.scores,round_no:s.round_no,passes:s.passes,status:s.status,turn_started_at:s.turn_started_at,opponent_hand_count:(s.hand||[]).length,pile_count:s.pile_count,opening_tile_id:s.opening_tile_id,last_round_winner:s.last_round_winner,last_round_points:s.last_round_points,last_round_message:s.last_round_message,last_move_tile_id:s.last_move_tile_id,revealed_hands:s.revealed_hands||null};}
function scheduleNextRound(){const key=state.round_no+":"+state.turn_started_at;if(roundKey===key)return;roundKey=key;clearTimeout(roundTimer);roundTimer=setTimeout(()=>applyAction("next_round"),3000);}
async function applyAction(action,tileId=null,end=null){
 if(busy||!live())return;busy=true;
 try{
  const args={p_match_id:window.ZakiLiveRoom.info.match_id,p_action:action,p_tile_id:tileId,p_end:end};
  const call=action==="rematch"?sb.rpc("zaki_domino_rematch",{p_match_id:window.ZakiLiveRoom.info.match_id}):sb.rpc("zaki_domino_action",args);const {data,error}=await call;
  if(error)throw error;
  if(["place","draw","auto_draw"].includes(action)||["auto_place","auto_draw"].includes(data.event))clickSound();
  state=data;selected=null;paint();
  await window.ZakiLiveRoom.send("game-action",{kind:"domino-state",state:publicState(data)});
  if(data.event==="auto_pass")showToast("لا توجد نقلة — تم تمرير الدور تلقائياً.");
  if(data.status==="round_over")showToast(data.last_round_message||"انتهت الجولة.");
  if(data.status==="finished")showToast("وصلت المباراة إلى 100 نقطة.");
 }catch(e){
  console.warn("domino action",e);
  if(e.message==="round_transition_wait"){clearTimeout(roundTimer);roundTimer=setTimeout(()=>applyAction("next_round"),300);}
  else if(["not_your_turn","move_available","match_not_playing"].includes(e.message))start();
  else{if(action==="auto_draw"){autoDrawKey="";setTimeout(()=>{if(ownTurn())paint();},650);}if(e.message==="turn_not_expired"){timeoutKey="";setTimeout(tick,450);}showToast(({illegal_move:"النقلة دي غير قانونية.",illegal_end:"المكان ده مش متاح.",choose_end:"اختار مكان القطعة.",turn_not_expired:"لسه وقت الدور ما انتهيش."})[e.message]||"تعذر تنفيذ النقلة. بنحدّث حالة الطاولة…");}
 }finally{busy=false;}
}
function chooseTile(t){if(!ownTurn())return;const opening=openingTile();if(state.round_no===1&&!state.chain.length&&opening&&t.id!==opening.id)return;const e=endsFor(t);if(!e.left&&!e.right)return;if(e.left&&e.right&&state.chain.length){selected=t;paint();$("dominoHelp").textContent="اختار الخانة المضيئة عند أحد طرفي السلسلة.";return;}applyAction("place",t.id,e.left?"left":"right");}
function sendReaction(i){const now=Date.now();if(now-reactionAt<900)return;reactionAt=now;const text=reactions[i];window.ZakiLiveRoom.send("game-action",{kind:"domino-reaction",reaction:text});}
function tick(){if(!state||state.status!=="playing")return;const start=new Date(state.turn_started_at).getTime();const remain=Math.max(0,20-(Date.now()-start)/1000);const sec=Math.ceil(remain);const number=$("liveDominoSeconds"),bar=$("liveDominoTrack");if(number)number.textContent=String(sec);if(bar)bar.style.width=(remain/20*100)+"%";if(remain<=0&&ownTurn()){const key=state.turn_started_at+":"+state.current_player;if(timeoutKey!==key){timeoutKey=key;const opening=openingTile();if(state.round_no===1&&!state.chain.length&&opening)applyAction("place",opening.id,"right");else applyAction("timeout");}}}
async function start(){if(!live()||starting)return;starting=true;const currentMatchId=window.ZakiLiveRoom.info.match_id;if(chatMatchId!==currentMatchId){chatMatchId=currentMatchId;const chatList=$("dominoMatchChatMessages");if(chatList)chatList.innerHTML="";const chatBox=$("dominoMatchChatBox");if(chatBox)chatBox.hidden=true;const chatToggle=$("dominoMatchChatToggle");if(chatToggle)chatToggle.setAttribute("aria-expanded","false");const bubble=$("dominoOpponentChatBubble");if(bubble)bubble.hidden=true;const ownBubble=$("dominoOwnChatBubble");if(ownBubble)ownBubble.hidden=true;}window.ZakiDominoUI?.resetStats();ensureExtras();$("dominoAiReveal").hidden=true;$("dominoRoundResult").hidden=true;$("dominoMatchResult").hidden=true;$("dominoPlayArea").hidden=false;try{const {data,error}=await sb.rpc("zaki_domino_start",{p_match_id:window.ZakiLiveRoom.info.match_id});if(error)throw error;state=data;selected=null;timeoutKey="";autoDrawKey="";paint();if(timer)clearInterval(timer);timer=setInterval(tick,200);tick();}catch(e){console.error("domino start",e);showToast("تعذر تجهيز قطع الدومينو.");}finally{starting=false;}}
function receive(p){
 if(!p)return;
 if(p.kind==="domino-reaction"){const bubble=$("dominoReactionBubble");if(bubble){bubble.textContent=p.reaction||"👏";bubble.hidden=false;clearTimeout(bubble._hide);bubble._hide=setTimeout(()=>bubble.hidden=true,2300);}return;}
 if(p.kind!=="domino-state"||!p.state||!state)return;
 if(p.state.event==="next_round"||p.state.event==="round_already_started"||p.state.event==="rematch"){start();return;}
 const own=state.hand;const priorRound=state.round_no;
 if(["place","auto_place","draw","auto_draw"].includes(p.state.event))clickSound();
 state={...state,...p.state,hand:own,player_slot:slot(),hand_count:p.state.opponent_hand_count,opening_tile_id:p.state.opening_tile_id??state.opening_tile_id};
 if(state.round_no!==priorRound)autoDrawKey="";
 paint();timeoutKey="";
}
const oldHandler=window.onZakiLiveAction;
window.onZakiLiveAction=function(p){if(p?.kind==="domino-state"||p?.kind==="domino-reaction"){if(activeGame())receive(p);return;}if(typeof oldHandler==="function")oldHandler(p);};
window.onZakiPresenceUpdate=()=>{if(activeGame())updateOpponent();};
function activeGame(){return document.getElementById("dominoPanel")&&!$("dominoPanel").hidden&&live();}
window.startLiveDomino=start;
document.addEventListener("click",e=>{if(!live()||!activeGame())return;const b=e.target.closest("#dominoPlayAgain");if(!b)return;e.preventDefault();e.stopImmediatePropagation();selected=null;applyAction("rematch");},true);
window.addEventListener("beforeunload",()=>{if(timer)clearInterval(timer);clearTimeout(roundTimer);});
})();