(()=>{"use strict";
const $=id=>document.getElementById(id);
function renderSnake(container,tiles,makeTile,anchorId){
 container.innerHTML="";
 if(!tiles||!tiles.length){const empty=document.createElement("span");empty.className="chain-empty";empty.textContent="ابدأ أول قطعة هنا";container.appendChild(empty);return;}
 const width=Math.max(280,container.clientWidth||340),tileWidth=50,gap=2;
 const sideCapacity=Math.max(1,Math.floor((width/2-10)/(tileWidth+gap)));
 let anchorIndex=tiles.findIndex(t=>String(t.id)===String(anchorId));
 if(anchorIndex<0){const doubles=tiles.map((t,i)=>({t,i})).filter(x=>x.t.a===x.t.b).sort((x,y)=>y.t.a-x.t.a);anchorIndex=doubles.length?doubles[0].i:Math.floor((tiles.length-1)/2);}
 const balanced=Math.min(anchorIndex,tiles.length-anchorIndex-1,sideCapacity);
 const leftStart=anchorIndex-balanced,rightEnd=anchorIndex+balanced;
 const layout=document.createElement("div");layout.className="domino-snake-layout";
 const center=document.createElement("div");center.className="domino-snake-center-row";
 const append=(parent,t,vertical=false,flip=false)=>{const node=makeTile(t,vertical);node.dataset.tileId=String(t.id);node.classList.add("domino-snake-piece");if(flip)node.classList.add("snake-flipped");parent.appendChild(node);return node;};
 tiles.slice(leftStart,anchorIndex).forEach(t=>append(center,t));
 const anchor=append(center,tiles[anchorIndex]);anchor.classList.add("domino-snake-anchor");
 tiles.slice(anchorIndex+1,rightEnd+1).forEach(t=>append(center,t));
 layout.appendChild(center);
 const leftProgress=tiles.slice(0,leftStart).reverse();
 const rightProgress=tiles.slice(rightEnd+1);
 const overflow=document.createElement("div");overflow.className="domino-snake-overflow";
 const buildBranch=(items,side)=>{
  const branch=document.createElement("div");branch.className="domino-snake-branch "+side;
  for(let offset=0,rowIndex=0;offset<items.length;offset+=sideCapacity,rowIndex++){
   const row=document.createElement("div");row.className="domino-snake-row "+side+"-row";
   const chunk=items.slice(offset,offset+sideCapacity);
   const reverse=side==="left"?(rowIndex%2===0):(rowIndex%2===1);
   if(reverse)row.classList.add("reverse");
   chunk.forEach((t,i)=>append(row,t,i===0,rowIndex%2===1));
   branch.appendChild(row);
  }
  return branch;
 };
 const leftBranch=buildBranch(leftProgress,"left"),rightBranch=buildBranch(rightProgress,"right");
 overflow.append(leftBranch,rightBranch);if(leftProgress.length||rightProgress.length)layout.appendChild(overflow);
 container.appendChild(layout);
 const all=container.querySelectorAll(".domino-snake-piece");
 all.forEach(n=>{const id=n.getAttribute("aria-label");});
 const leftNode=[...all].find(n=>n.dataset.tileId===String(tiles[0].id));
 const rightNode=[...all].find(n=>n.dataset.tileId===String(tiles[tiles.length-1].id));
 if(leftNode)leftNode.dataset.chainEnd="left";
 if(rightNode)rightNode.dataset.chainEnd="right";
}
function showGhostSlots(stage,layer,ends,onChoose){
 layer.innerHTML="";
 if(!stage||!layer||!ends||!ends.left||!ends.right){if(layer)layer.hidden=true;return;}
 const first=stage.querySelector("[data-chain-end=left]"),last=stage.querySelector("[data-chain-end=right]");if(!first||!last){layer.hidden=true;return;}
 layer.hidden=false;
 const stageRect=stage.getBoundingClientRect(),firstRect=first.getBoundingClientRect(),lastRect=last.getBoundingClientRect();
 const positions={
  left:{x:firstRect.left-stageRect.left-13,y:firstRect.top-stageRect.top+firstRect.height/2-16},
  right:{x:lastRect.right-stageRect.left-13,y:lastRect.top-stageRect.top+lastRect.height/2-16}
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