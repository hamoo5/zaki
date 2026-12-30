(()=>{"use strict";
const $=id=>document.getElementById(id);
function renderSnake(container,tiles,makeTile){
 container.innerHTML="";
 if(!tiles||!tiles.length){const empty=document.createElement("span");empty.className="chain-empty";empty.textContent="ابدأ أول قطعة هنا";container.appendChild(empty);return;}
 const width=Math.max(280,container.clientWidth||340),tileWidth=52,gap=2;
 const perRow=Math.max(3,Math.floor((width-20)/(tileWidth+gap)));
 for(let start=0,rowIndex=0;start<tiles.length;start+=perRow,rowIndex++){
  const row=document.createElement("div");row.className="domino-snake-row"+(rowIndex%2?" reverse":"");
  tiles.slice(start,start+perRow).forEach(tile=>{
   const node=makeTile(tile);node.classList.add("domino-snake-piece");
   if(rowIndex%2)node.classList.add("snake-flipped");
   row.appendChild(node);
  });
  container.appendChild(row);
  if(start+perRow<tiles.length){const turn=document.createElement("i");turn.className="domino-snake-turn"+(rowIndex%2?" turn-left":" turn-right");container.appendChild(turn);}
 }
}
function showGhostSlots(stage,layer,ends,onChoose){
 layer.innerHTML="";
 if(!stage||!layer||!ends||!ends.left||!ends.right){if(layer)layer.hidden=true;return;}
 const tiles=stage.querySelectorAll(".domino-snake-piece");if(!tiles.length){layer.hidden=true;return;}
 layer.hidden=false;
 const stageRect=stage.getBoundingClientRect(),first=tiles[0],last=tiles[tiles.length-1];
 const firstRect=first.getBoundingClientRect(),lastRect=last.getBoundingClientRect();
 const lastReverse=last.parentElement.classList.contains("reverse");
 const positions={
  left:{x:firstRect.left-stageRect.left-13,y:firstRect.top-stageRect.top+firstRect.height/2-16},
  right:{x:(lastReverse?lastRect.left:lastRect.right)-stageRect.left-13,y:lastRect.top-stageRect.top+lastRect.height/2-16}
 };
 ["left","right"].forEach(end=>{
  const b=document.createElement("button");b.type="button";b.className="domino-ghost-slot";b.dataset.dominoEnd=end;
  b.setAttribute("aria-label",end==="left"?"خانة بداية السلسلة":"خانة نهاية السلسلة");
  b.textContent="＋";b.style.left=Math.max(0,positions[end].x)+"px";b.style.top=Math.max(0,positions[end].y)+"px";
  b.addEventListener("click",()=>onChoose(end));layer.appendChild(b);
 });
}
function resetStats(){const btn=$("dominoStatsToggle"),box=$("dominoPipStats");if(!btn||!box)return;box.hidden=true;btn.setAttribute("aria-expanded","false");btn.textContent="▦";btn.setAttribute("aria-label","إظهار إحصاء الأرقام");}
function bindStats(){
 const btn=$("dominoStatsToggle"),box=$("dominoPipStats");
 if(!btn||!box||btn.dataset.bound)return;
 btn.dataset.bound="1";
 btn.addEventListener("click",()=>{box.hidden=!box.hidden;btn.setAttribute("aria-expanded",String(!box.hidden));btn.textContent=box.hidden?"▦":"×";});
}
document.addEventListener("DOMContentLoaded",bindStats);bindStats();
window.ZakiDominoUI={renderSnake,showGhostSlots,resetStats};
})();