(()=>{"use strict";
const $=id=>document.getElementById(id);
const TILE_W=50,TILE_H=30,VERT_W=32,VERT_H=50,PAD=8,MIN_HEIGHT=220;
function resolveAnchorIndex(tiles,anchorId){
 let index=tiles.findIndex(t=>String(t.id)===String(anchorId));
 if(index<0){const doubles=tiles.map((t,i)=>({t,i})).filter(x=>x.t.a===x.t.b).sort((x,y)=>y.t.a-x.t.a);index=doubles.length?doubles[0].i:Math.floor((tiles.length-1)/2);}
 return index;
}
function traceBranch(items,side,config,startY){
 const {width,centerX,anchorWidth,anchorHeight,tileW,tileH,verticalW,verticalH,pad}=config;
 const dirStart=side==="right"?1:-1;
 const minCenter=side==="right"?centerX+anchorWidth/2+tileW/2:pad+tileW/2;
 const maxCenter=side==="right"?width-pad-tileW/2:centerX-anchorWidth/2-tileW/2;
 let dir=dirStart,rowIndex=0,turns=0;
 let last={x:centerX,y:startY,w:anchorWidth,h:anchorHeight,anchor:true,vertical:false};
 const positions=[];
 for(const tile of items){
  let candidate;
  if(last.anchor)candidate={x:last.x+dir*(last.w/2+tileW/2),y:last.y};
  else if(last.vertical)candidate={x:last.x,y:last.y+last.h/2+tileH/2};
  else candidate={x:last.x+dir*tileW,y:last.y};
  if(candidate.x>=minCenter-0.01&&candidate.x<=maxCenter+0.01){
   const p={tile,x:candidate.x,y:candidate.y,w:tileW,h:tileH,vertical:false,rowIndex,flip:rowIndex%2===1};
   positions.push(p);last=p;
  }else{
   const p={tile,x:last.x,y:last.y+last.h/2+verticalH/2,w:verticalW,h:verticalH,vertical:true,rowIndex,flip:side==="left"};
   positions.push(p);last=p;dir*=-1;rowIndex++;turns++;
  }
 }
 return {positions,turns};
}
function calculateSnakeLayout(tiles,anchorId,availableWidth){
 if(!tiles||!tiles.length)return {positions:[],height:MIN_HEIGHT,anchorIndex:-1,anchor:null,turns:0,width:availableWidth||340};
 const width=Math.max(280,Number(availableWidth)||340),mobile=width<=420;
 const tileW=mobile?45:TILE_W,tileH=mobile?28:TILE_H,verticalW=mobile?29:VERT_W,verticalH=mobile?45:VERT_H;
 const anchorIndex=resolveAnchorIndex(tiles,anchorId),anchorTile=tiles[anchorIndex],anchorVertical=anchorTile.a===anchorTile.b;
 const anchorWidth=anchorVertical?verticalW:tileW,anchorHeight=anchorVertical?verticalH:tileH,centerX=width/2;
 const config={width,centerX,anchorWidth,anchorHeight,tileW,tileH,verticalW,verticalH,pad:PAD};
 const leftItems=tiles.slice(0,anchorIndex).reverse(),rightItems=tiles.slice(anchorIndex+1);
 const left=traceBranch(leftItems,"left",config,0),right=traceBranch(rightItems,"right",config,0);
 const turns=Math.max(left.turns,right.turns);
 const height=Math.max(MIN_HEIGHT,Math.ceil(2*turns*(tileH+verticalH)+Math.max(anchorHeight,tileH)+2*PAD));
 const anchorY=height/2;
 const leftPlaced=traceBranch(leftItems,"left",config,anchorY),rightPlaced=traceBranch(rightItems,"right",config,anchorY);
 const positions=[{tile:anchorTile,x:centerX,y:anchorY,w:anchorWidth,h:anchorHeight,vertical:anchorVertical,anchor:true,flip:false},...leftPlaced.positions,...rightPlaced.positions];
 return {positions,height,anchorIndex,anchor:anchorTile,turns,width};
}
function renderSnake(container,tiles,makeTile,anchorId){
 container.innerHTML="";
 if(!tiles||!tiles.length){const empty=document.createElement("span");empty.className="chain-empty";empty.textContent="ابدأ أول قطعة هنا";container.appendChild(empty);return;}
 const width=Math.max(280,(container.clientWidth||340)-18);
 const result=calculateSnakeLayout(tiles,anchorId,width);
 const layout=document.createElement("div");layout.className="domino-snake-layout";layout.style.position="relative";layout.style.width="100%";layout.style.height=result.height+"px";layout.style.minHeight=result.height+"px";layout.style.direction="ltr";
 result.positions.forEach(p=>{
  const node=makeTile(p.tile,!!p.vertical);node.dataset.tileId=String(p.tile.id);node.classList.add("domino-snake-piece");
  node.style.position="absolute";node.style.left=p.x+"px";node.style.top=p.y+"px";node.style.transform="translate(-50%,-50%)"+(p.flip?" rotate(180deg)":"");node.style.zIndex=p.vertical?"2":"1";
  if(p.anchor)node.classList.add("domino-snake-anchor");
  layout.appendChild(node);
 });
 container.appendChild(layout);
 const all=container.querySelectorAll(".domino-snake-piece");
 const leftNode=[...all].find(n=>n.dataset.tileId===String(tiles[0].id));
 const rightNode=[...all].find(n=>n.dataset.tileId===String(tiles[tiles.length-1].id));
 if(leftNode)leftNode.dataset.chainEnd="left";
 if(rightNode)rightNode.dataset.chainEnd=rightNode===leftNode?"left right":"right";
}
function showGhostSlots(stage,layer,ends,onChoose){
 layer.innerHTML="";
 if(!stage||!layer||!ends||!ends.left||!ends.right){if(layer)layer.hidden=true;return;}
 const first=stage.querySelector("[data-chain-end~=left]"),last=stage.querySelector("[data-chain-end~=right]");if(!first||!last){layer.hidden=true;return;}
 layer.hidden=false;
 const stageRect=stage.getBoundingClientRect(),firstRect=first.getBoundingClientRect(),lastRect=last.getBoundingClientRect();
 const positions={left:{x:firstRect.left-stageRect.left-13,y:firstRect.top-stageRect.top+firstRect.height/2-16},right:{x:lastRect.right-stageRect.left-13,y:lastRect.top-stageRect.top+lastRect.height/2-16}};
 ["left","right"].forEach(end=>{const b=document.createElement("button");b.type="button";b.className="domino-ghost-slot";b.dataset.dominoEnd=end;b.setAttribute("aria-label",end==="left"?"خانة بداية السلسلة":"خانة نهاية السلسلة");b.textContent="＋";b.style.left=Math.max(0,positions[end].x)+"px";b.style.top=Math.max(0,positions[end].y)+"px";b.addEventListener("click",()=>onChoose(end));layer.appendChild(b);});
}
function resetStats(){const btn=$("dominoStatsToggle"),box=$("dominoPipStats");if(!btn||!box)return;box.hidden=true;btn.setAttribute("aria-expanded","false");btn.textContent="▦";btn.setAttribute("aria-label","إظهار إحصاء الأرقام");}
function bindStats(){const btn=$("dominoStatsToggle"),box=$("dominoPipStats");if(!btn||!box||btn.dataset.bound)return;btn.dataset.bound="1";btn.addEventListener("click",()=>{box.hidden=!box.hidden;btn.setAttribute("aria-expanded",String(!box.hidden));btn.textContent=box.hidden?"▦":"×";});}
document.addEventListener("DOMContentLoaded",bindStats);bindStats();
window.ZakiDominoUI={renderSnake,showGhostSlots,resetStats,calculateSnakeLayout};
})();