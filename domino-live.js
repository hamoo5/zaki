(()=>{"use strict";
const $=id=>document.getElementById(id);
let state=null,timer=null,timeoutKey="",busy=false,selected=null,ends=null,reactionAt=0,dominoMuted=localStorage.getItem("zakiDominoMuted")==="1",dominoAudio=null;
const reactions=["نقلة معلم 👏","العب بسرعة ⏱️","يا سلام 🔥","حظ أوفر 😂"];
const live=()=>window.ZakiLiveRoom?.isActive()&&window.ZakiLiveRoom.info?.game==="domino";
const slot=()=>Number(window.ZakiLiveRoom?.info?.player_slot)||1;
function pipFace(n){const s=document.createElement("span");s.className="domino-half";const pos={0:[],1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,3,6,2,5,8]}[n]||[];pos.forEach(p=>{const d=document.createElement("i");d.className="domino-pip";d.style.gridRow=String(Math.floor(p/3)+1);d.style.gridColumn=String(p%3+1);s.appendChild(d)});return s}
function tileEl(t,vertical=false){const b=document.createElement("button");b.type="button";b.className="domino-tile domino-"+(vertical?"vertical":"horizontal");b.append(pipFace(t.a),document.createElement("i"),pipFace(t.b));return b}
function endsFor(t){if(!state.chain.length)return {left:true,right:true};const l=state.chain[0].a,r=state.chain[state.chain.length-1].b;return {left:t.a===l||t.b===l,right:t.a===r||t.b===r}}
function ownTurn(){return state&&state.current_player===playerId&&state.status==="playing"}
function clickSound(){if(dominoMuted)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;dominoAudio=dominoAudio||new C();if(dominoAudio.state==="suspended")dominoAudio.resume();const t=dominoAudio.currentTime,o=dominoAudio.createOscillator(),g=dominoAudio.createGain();o.type="triangle";o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(92,t+.075);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+.11);o.connect(g);g.connect(dominoAudio.destination);o.start(t);o.stop(t+.12);}catch(e){}}
function ensureExtras(){
 const panel=$("dominoPanel");if(!panel)return;
 let clock=$("liveDominoClock");if(!clock){clock=document.createElement("div");clock.id="liveDominoClock";clock.className="live-domino-clock";clock.innerHTML='<div class="live-domino-clock-top"><b>وقت النقلة</b><strong id="liveDominoSeconds">20</strong></div><div class="live-domino-track"><i id="liveDominoTrack"></i></div>'; $("dominoStatus").after(clock);}
 let reactionsBox=$("liveDominoReactions");if(!reactionsBox){reactionsBox=document.createElement("div");reactionsBox.id="liveDominoReactions";reactionsBox.className="live-domino-reactions";const label=document.createElement("small");label.textContent="تفاعلات سريعة";reactionsBox.appendChild(label);const row=document.createElement("div");row.className="live-domino-reaction-row";reactions.forEach((r,i)=>{const b=document.createElement("button");b.type="button";b.textContent=r;b.addEventListener("click",()=>sendReaction(i));row.appendChild(b)});reactionsBox.appendChild(row);$("dominoStatus").after(reactionsBox);}
 let opponent=$("dominoOpponentCard");if(!opponent){opponent=document.createElement("div");opponent.id="dominoOpponentCard";opponent.className="domino-opponent-card";opponent.innerHTML='<span class="domino-opponent-avatar">♟️</span><div class="domino-opponent-meta"><b id="dominoOpponentName">المنافس</b><small>خصمك على الطاولة</small></div><span class="domino-opponent-count"><b id="dominoOpponentCount">7</b><small>قطعة</small></span><span id="dominoReactionBubble" class="domino-reaction-bubble" hidden></span>';$("dominoStatus").before(opponent);}
 let mute=$("dominoMuteButton");if(!mute){mute=document.createElement("button");mute.id="dominoMuteButton";mute.type="button";mute.className="domino-mute-button";mute.addEventListener("click",()=>{dominoMuted=!dominoMuted;localStorage.setItem("zakiDominoMuted",dominoMuted?"1":"0");mute.textContent=dominoMuted?"🔇 مكتوم":"🔊 الصوت يعمل";});opponent.appendChild(mute);}mute.textContent=dominoMuted?"🔇 مكتوم":"🔊 الصوت يعمل";
 let style=$("liveDominoStyle");if(!style){style=document.createElement("style");style.id="liveDominoStyle";style.textContent=`
.live-domino-clock{margin:10px 0 14px;padding:11px 14px;border:1px solid #b9964d66;border-radius:15px;background:linear-gradient(135deg,#102d26,#173d32);color:#f7e7bd}
.live-domino-clock-top{display:flex;align-items:center;justify-content:space-between}.live-domino-clock strong{font-size:30px;line-height:1;color:#f8d477;font-variant-numeric:tabular-nums}.live-domino-track{height:8px;background:#ffffff22;border-radius:99px;overflow:hidden;margin-top:9px}.live-domino-track i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#30c879 0%,#e4d34c 70%,#ed5145 100%);transition:width .2s linear}
.live-domino-reactions{margin:8px 0 14px}.live-domino-reactions>small{display:block;color:#d7c18c;margin-bottom:7px}.live-domino-reaction-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.live-domino-reaction-row button{border:1px solid #c4a35b66;background:#17392f;color:#f7e9c9;border-radius:12px;padding:10px 5px;font:700 12px Cairo,sans-serif;min-height:42px}
#dominoEnds button.live-legal-end{box-shadow:0 0 0 2px #f3ca64,0 0 20px #e8b94d99;background:#b78a36;color:#171d16;animation:dominoPulse 1s infinite alternate}
#dominoHand .domino-tile{touch-action:manipulation}.live-domino-hint{color:#f3d27d;font-weight:800;text-align:center;margin:8px 0}
@keyframes dominoPulse{from{filter:brightness(1)}to{filter:brightness(1.35)}}
`;document.head.appendChild(style);}
}
function paint(){
 if(!state)return;ensureExtras();
 $("dominoStatus").textContent=state.status==="finished"?"انتهت المباراة":ownTurn()?"دورك — اختار قطعة أو اسحب عند عدم وجود نقلة.":"دور المنافس…";
 $("dominoOpponentCount").textContent=state.hand_count??0;$("dominoMatchHuman").textContent=state.scores?.[String(slot())]??0;
 $("dominoMatchAI").textContent=state.scores?.[String(slot()===1?2:1)]??0;const opponentLabel=document.querySelector(".domino-match-score div:last-child small");if(opponentLabel)opponentLabel.textContent="المنافس";
 $("aiDominoCount").textContent=state.hand_count??0;$("dominoBoneyardCount").textContent=state.pile_count??0;
 const chain=$("dominoChain");chain.innerHTML="";if(!state.chain?.length){const s=document.createElement("span");s.className="chain-empty";s.textContent="ابدأ أول قطعة هنا";chain.appendChild(s)}else state.chain.forEach(t=>chain.appendChild(tileEl(t,t.a===t.b)));
 const hand=$("dominoHand");hand.innerHTML="";(state.hand||[]).forEach(t=>{const playable=Object.values(endsFor(t)).some(Boolean);const b=tileEl(t,true);b.disabled=!ownTurn()||!playable;b.classList.toggle("domino-playable",ownTurn()&&playable);b.classList.toggle("unplayable",!playable);b.addEventListener("click",()=>chooseTile(t));hand.appendChild(b)});
 const canMove=(state.hand||[]).some(t=>Object.values(endsFor(t)).some(Boolean));
 $("dominoDrawButton").disabled=!ownTurn()||canMove||!(state.pile_count>0);
 $("dominoPassButton").disabled=!ownTurn()||canMove||state.pile_count>0;
 $("dominoEnds").hidden=!ends;
 $("dominoEnds").querySelectorAll("[data-domino-end]").forEach(b=>{const ok=ends&&ends[b.dataset.dominoEnd];b.disabled=!ok;b.classList.toggle("live-legal-end",!!ok)});
 $("dominoPlayArea").hidden=state.status==="finished";
 $("dominoRoundResult").hidden=state.status!=="round_over";
 $("dominoMatchResult").hidden=state.status!=="finished";const replay=$("dominoPlayAgain");if(replay)replay.textContent="🔄 إعادة المباراة";
 if(state.status==="round_over"||state.status==="finished"){
  const winner=state.last_round_winner===playerId?"أنت كسبت الجولة":state.last_round_winner?"المنافس كسب الجولة":"تعادل";
  $("dominoRoundWinner").textContent=winner;$("dominoRoundDetail").textContent=(state.last_round_message||"انتهت الجولة")+(state.last_round_points?" · "+state.last_round_points+" نقطة":" · بدون نقاط");
  if(state.status==="finished"){
   const won=(Number(state.scores?.[String(slot())])||0)>=100;
   $("dominoMatchTitle").textContent=won?"انتصار!":"حظ أوفر";
   $("dominoMatchDetail").textContent="انتهت المباراة عند 100 نقطة.";
   $("dominoFinalHuman").textContent=state.scores?.[String(slot())]||0;
   $("dominoFinalAI").textContent=state.scores?.[String(slot()===1?2:1)]||0;
   $("dominoEarnedXp").textContent=won?"+60 XP":"+15 XP";
  }
 }
}
function publicState(s){return {match_id:s.match_id,event:s.event,chain:s.chain,current_player:s.current_player,scores:s.scores,round_no:s.round_no,passes:s.passes,status:s.status,turn_started_at:s.turn_started_at,opponent_hand_count:(s.hand||[]).length,pile_count:s.pile_count,last_round_winner:s.last_round_winner,last_round_points:s.last_round_points,last_round_message:s.last_round_message,player_slot:s.player_slot}}
async function applyAction(action,tileId=null,end=null){
 if(busy||!live())return;busy=true;
 try{
  const call=action==="rematch"?sb.rpc("zaki_domino_rematch",{p_match_id:window.ZakiLiveRoom.info.match_id}):sb.rpc("zaki_domino_action",{p_match_id:window.ZakiLiveRoom.info.match_id,p_action:action,p_tile_id:tileId,p_end:end});const {data,error}=await call;
  if(error)throw error;if(action==="place"||action==="draw")clickSound();state=data;selected=null;ends=null;paint();
  await window.ZakiLiveRoom.send("game-action",{kind:"domino-state",state:publicState(data)});
  if(data.status==="round_over"||data.status==="finished")showToast(data.last_round_message||"انتهت الجولة.");
 }catch(e){console.warn("domino action",e);showToast(({not_your_turn:"الدور مش دورك.",illegal_move:"النقلة دي غير قانونية.",illegal_end:"الطرف المختار غير متاح.",move_available:"عندك نقلة متاحة.",pile_not_empty:"اسحب من المخزون أولاً.",turn_not_expired:"لسه وقت الدور ما انتهيش."})[e.message]||"تعذر تنفيذ النقلة. حاول مرة أخرى.");}
 finally{busy=false;}
}
function chooseTile(t){if(!ownTurn())return;const e=endsFor(t);if(!e.left&&!e.right){showToast("القطعة دي مش راكبة على أي طرف.");return}if(e.left&&e.right&&state.chain.length){selected=t;ends=e;paint();$("dominoHelp").textContent="اختار الطرف المضيء لوضع القطعة.";return}applyAction("place",t.id,e.left?"left":"right")}
function sendReaction(i){const now=Date.now();if(now-reactionAt<900)return;reactionAt=now;const text=reactions[i];window.ZakiLiveRoom.send("game-action",{kind:"domino-reaction",reaction:text});showToast(text)}
function tick(){
 if(!state||state.status!=="playing")return;const start=new Date(state.turn_started_at).getTime();const remain=Math.max(0,20-(Date.now()-start)/1000);const sec=Math.ceil(remain);
 const number=$("liveDominoSeconds"),bar=$("liveDominoTrack");if(number)number.textContent=String(sec);if(bar)bar.style.width=(remain/20*100)+"%";
 if(remain<=0&&ownTurn()){const key=state.turn_started_at+":"+state.current_player;if(timeoutKey!==key){timeoutKey=key;applyAction("timeout")}}
}
async function start(){
 if(!live())return;ensureExtras();$("dominoAiReveal").hidden=true;$("dominoRoundResult").hidden=true;$("dominoMatchResult").hidden=true;$("dominoPlayArea").hidden=false;
 const {data,error}=await sb.rpc("zaki_domino_start",{p_match_id:window.ZakiLiveRoom.info.match_id});
 if(error){console.error("domino start",error);showToast("تعذر تجهيز قطع الدومينو.");return}
 state=data;timeoutKey="";paint();if(timer)clearInterval(timer);timer=setInterval(tick,200);tick();
 $("dominoHelp").textContent="العب قطعة قانونية من يدك. الأطراف المضيئة هي النهايات المتاحة.";
}
function receive(p){
 if(!p)return;
 if(p.kind==="domino-reaction"){const bubble=$("dominoReactionBubble");if(bubble){bubble.textContent=p.reaction||"👏";bubble.hidden=false;clearTimeout(bubble._hide);bubble._hide=setTimeout(()=>bubble.hidden=true,2300);}return}
 if(p.kind!=="domino-state"||!p.state||!state)return;
 const own=state.hand;if(p.state.event==="place"||p.state.event==="draw")clickSound();state={...state,...p.state,hand:own,player_slot:slot(),hand_count:p.state.opponent_hand_count};
 if(state.status==="round_over"||state.status==="finished"){$("dominoRoundResult").hidden=false}
 paint();timeoutKey="";if(p.state.event==="next_round"||p.state.event==="rematch")start();
}
const oldHandler=window.onZakiLiveAction;
window.onZakiLiveAction=function(p){if(p?.kind==="domino-state"||p?.kind==="domino-reaction"){if(activeGame())receive(p);return}if(typeof oldHandler==="function")oldHandler(p)};
function activeGame(){return document.getElementById("dominoPanel")&&!$("dominoPanel").hidden&&live()}
window.startLiveDomino=start;
document.addEventListener("click",e=>{
 if(!live()||!activeGame())return;
 const b=e.target.closest("#dominoDrawButton,#dominoPassButton,#dominoNextRound,#dominoPlayAgain");
 if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(b.id==="dominoDrawButton")applyAction("draw");
 else if(b.id==="dominoPassButton")applyAction("pass");
 else if(b.id==="dominoNextRound")applyAction("next_round");else if(b.id==="dominoPlayAgain")applyAction("rematch");
},true);
$("dominoEnds")?.addEventListener("click",e=>{
 if(!live()||!activeGame()||!selected)return;
 const b=e.target.closest("[data-domino-end]");if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();applyAction("place",selected.id,b.dataset.dominoEnd);
},true);
window.addEventListener("beforeunload",()=>{if(timer)clearInterval(timer)});
})();