(()=>{"use strict";
const $=id=>document.getElementById(id);
const PAD=8,MIN_HEIGHT=340;
function resolveAnchorIndex(tiles,anchorId){
 let index=tiles.findIndex(t=>String(t.id)===String(anchorId));
 if(index<0){const doubles=tiles.map((t,i)=>({t,i})).filter(x=>x.t.a===x.t.b).sort((x,y)=>y.t.a-x.t.a);index=doubles.length?doubles[0].i:Math.floor((tiles.length-1)/2);}
 return index;
}
function traceVerticalBranch(items,side,config,startY,height){
 const {centerX,anchorHeight,tileW,tileH,verticalW,verticalH,pad}=config;
 const outward=side==="upper"?-1:1;
 let direction=side==="upper"?-1:1,column=0;
 let last={x:centerX,y:startY,w:verticalW,h:anchorHeight,anchor:true,vertical:true,horizontal:false};
 let nextLaneShift=0;
 const positions=[];
 for(const tile of items){
  const isDouble=Number(tile.a)===Number(tile.b);
  const pieceW=isDouble?tileW:verticalW;
  const pieceH=isDouble?tileH:verticalH;
  const y=last.y+direction*(last.h/2+pieceH/2);
  const innerEdge=side==="upper"?startY-anchorHeight/2:startY+anchorHeight/2;
  const fits=direction<0?y-pieceH/2>=(side==="upper"?pad:innerEdge)-0.01:y+pieceH/2<=(side==="upper"?innerEdge:height-pad)+0.01;
  if(fits){
   const p={tile,x:last.x+nextLaneShift,y,w:pieceW,h:pieceH,vertical:!isDouble,horizontal:isDouble,direction,column,double:isDouble};
   positions.push(p);last=p;nextLaneShift=0;
  }else if(column<2){
   // The turning tile is always horizontal; the next lane is placed farther outward.
   const p={tile,x:last.x+outward*(last.w/2+tileW/2),y:last.y,w:tileW,h:tileH,vertical:false,horizontal:true,direction:outward,column,corner:true,double:Number(tile.a)===Number(tile.b)};
   positions.push(p);last=p;direction*=-1;column++;
   // Offset the next parallel lane so wide horizontal doubles in neighboring lanes cannot overlap.
   nextLaneShift=outward*(Math.max(0,(tileW-verticalW)/2)+2);
  }else{
   throw new Error("Portrait domino path capacity exceeded");
  }
 }
 return {positions,last,direction,columns:column+1};
}
function calculateSnakeLayout(tiles,anchorId,availableWidth,visibleHeight){
 if(!tiles||!tiles.length)return {positions:[],height:MIN_HEIGHT,anchorIndex:-1,anchor:null,width:availableWidth||320,turns:0};
 const width=Math.max(250,Number(availableWidth)||320),mobile=width<=520;
 const anchorIndex=resolveAnchorIndex(tiles,anchorId),anchorTile=tiles[anchorIndex];
 const upperItems=tiles.slice(0,anchorIndex).reverse(),lowerItems=tiles.slice(anchorIndex+1);
 const maxBranch=Math.max(upperItems.length,lowerItems.length),perColumn=Math.max(1,Math.ceil(maxBranch/3));
 const viewH=Math.max(260,Number(visibleHeight)||380);
 let verticalH=Math.min(mobile?36:40,Math.floor((viewH/2-PAD)/(perColumn+0.5)));
 verticalH=Math.max(16,verticalH);
 let verticalW=Math.max(10,Math.round(verticalH*0.58)),tileW=verticalH,tileH=verticalW;
 const fiveColumnsWidth=5*verticalW+4*(verticalW/2+tileW/2);
 if(fiveColumnsWidth>width-2*PAD){
  const scale=(width-2*PAD)/fiveColumnsWidth;
  verticalH=Math.max(14,Math.floor(verticalH*scale));verticalW=Math.max(9,Math.round(verticalH*0.58));tileW=verticalH;tileH=verticalW;
 }
 const anchorDouble=Number(anchorTile.a)===Number(anchorTile.b);
 const anchorHeight=anchorDouble?tileH:verticalH,anchorWidth=anchorDouble?tileW:verticalW,centerX=width/2;
 let height=Math.max(viewH,Math.ceil(anchorHeight+2*perColumn*verticalH+2*PAD));
 let centerY,upper,lower;
 const config={centerX,anchorHeight,tileW,tileH,verticalW,verticalH,pad:PAD};
 // Wide doubles can use more vertical room at a lane end; grow the scrollable board
 // rather than squeezing or crossing the parallel lanes when a branch needs it.
 for(let attempt=0;attempt<8;attempt++){
  centerY=height/2;
  try{
   upper=traceVerticalBranch(upperItems,"upper",config,centerY,height);
   lower=traceVerticalBranch(lowerItems,"lower",config,centerY,height);
   break;
  }catch(error){
   if(!String(error&&error.message||error).includes("capacity")||attempt===7)throw error;
   height=Math.ceil(height*1.25+verticalH);
  }
 }
 const anchorPosition={tile:anchorTile,x:centerX,y:centerY,w:anchorWidth,h:anchorHeight,vertical:!anchorDouble,horizontal:anchorDouble,anchor:true,double:anchorDouble};
 const positions=[anchorPosition,...upper.positions,...lower.positions];
 const upperEnd=upper.positions[upper.positions.length-1],lowerEnd=lower.positions[lower.positions.length-1];
 if(upperEnd)upperEnd.chainEnd="left",upperEnd.edgeLeft=upperEnd.horizontal?"left":(upperEnd.direction<0?"top":"bottom");
 if(lowerEnd)lowerEnd.chainEnd="right",lowerEnd.edgeRight=lowerEnd.horizontal?"right":(lowerEnd.direction>0?"bottom":"top");
 if(!upperEnd)anchorPosition.chainEnd="left",anchorPosition.edgeLeft="top";
 if(!lowerEnd)anchorPosition.chainEnd=anchorPosition.chainEnd?anchorPosition.chainEnd+" right":"right",anchorPosition.edgeRight="bottom";
 return {positions,height,anchorIndex,anchor:anchorTile,width,centerY,turns:positions.filter(p=>p.horizontal).length,upperEnd,lowerEnd,verticalW,verticalH,tileW,tileH,columns:Math.max(upper.columns,lower.columns)};
}
function renderSnake(container,tiles,makeTile,anchorId){
 container.innerHTML="";
 if(!tiles||!tiles.length){const empty=document.createElement("span");empty.className="chain-empty";empty.textContent="ابدأ أول قطعة هنا";container.appendChild(empty);return;}
 const style=getComputedStyle(container),padX=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0),padY=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
 const width=Math.max(250,(container.clientWidth||340)-padX),visibleHeight=Math.max(260,(container.clientHeight||380)-padY);
 const result=calculateSnakeLayout(tiles,anchorId,width,visibleHeight);
 const layout=document.createElement("div");layout.className="domino-snake-layout domino-portrait-layout";layout.style.position="relative";layout.style.width="100%";layout.style.height=result.height+"px";layout.style.minHeight=result.height+"px";layout.style.direction="ltr";
 result.positions.forEach(p=>{
  const node=makeTile(p.tile,!!p.vertical);node.dataset.tileId=String(p.tile.id);node.classList.add("domino-snake-piece");
  node.style.position="absolute";node.style.left=p.x+"px";node.style.top=p.y+"px";node.style.setProperty("width",p.w+"px","important");node.style.setProperty("height",p.h+"px","important");node.style.setProperty("flex-basis",p.w+"px","important");node.style.transform="translate(-50%,-50%)";node.style.zIndex=p.anchor?"4":p.horizontal?"3":"2";
  if(p.anchor)node.classList.add("domino-snake-anchor");
  if(p.chainEnd){node.dataset.chainEnd=p.chainEnd;if(p.edgeLeft)node.dataset.chainEdgeLeft=p.edgeLeft;if(p.edgeRight)node.dataset.chainEdgeRight=p.edgeRight;}
  layout.appendChild(node);
 });
 container.appendChild(layout);
 if(result.height>visibleHeight)container.scrollTop=Math.max(0,result.centerY-visibleHeight/2);else container.scrollTop=0;
}
function showGhostSlots(stage,layer,ends,onChoose){
 layer.innerHTML="";
 if(!stage||!layer||!ends||!ends.left||!ends.right){if(layer)layer.hidden=true;return;}
 const first=stage.querySelector("[data-chain-end~=left]"),last=stage.querySelector("[data-chain-end~=right]");if(!first||!last){layer.hidden=true;return;}
 layer.hidden=false;
 const stageRect=stage.getBoundingClientRect(),a=first.getBoundingClientRect(),b=last.getBoundingClientRect();
 const slot=(rect,edge)=>edge==="top"?{x:rect.left-stageRect.left+rect.width/2-16,y:rect.top-stageRect.top-25}:edge==="bottom"?{x:rect.left-stageRect.left+rect.width/2-16,y:rect.bottom-stageRect.top-7}:edge==="left"?{x:rect.left-stageRect.left-25,y:rect.top-stageRect.top+rect.height/2-16}:{x:rect.right-stageRect.left-7,y:rect.top-stageRect.top+rect.height/2-16};
 const positions={left:slot(a,first.dataset.chainEdgeLeft||"top"),right:slot(b,last.dataset.chainEdgeRight||"bottom")};
 ["left","right"].forEach(end=>{const b=document.createElement("button");b.type="button";b.className="domino-ghost-slot";b.dataset.dominoEnd=end;b.setAttribute("aria-label",end==="left"?"طرف السلسلة العلوي":"طرف السلسلة السفلي");b.textContent="＋";b.style.left=Math.max(0,positions[end].x)+"px";b.style.top=Math.max(0,positions[end].y)+"px";b.addEventListener("click",()=>onChoose(end));layer.appendChild(b);});
}
function resetStats(){const btn=$("dominoStatsToggle"),box=$("dominoPipStats");if(!btn||!box)return;box.hidden=true;btn.setAttribute("aria-expanded","false");btn.textContent="▦";btn.setAttribute("aria-label","إظهار إحصاء الأرقام");}
function bindStats(){const btn=$("dominoStatsToggle"),box=$("dominoPipStats");if(!btn||!box||btn.dataset.bound)return;btn.dataset.bound="1";btn.addEventListener("click",()=>{box.hidden=!box.hidden;btn.setAttribute("aria-expanded",String(!box.hidden));btn.textContent=box.hidden?"▦":"×";});}
document.addEventListener("DOMContentLoaded",bindStats);bindStats();
window.ZakiDominoUI={renderSnake,showGhostSlots,resetStats,calculateSnakeLayout};
})();