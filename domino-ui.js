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
 let direction=side==="upper"?-1:1;
 let last={x:centerX,y:startY,w:verticalW,h:anchorHeight,anchor:true,vertical:true,horizontal:false};
 const positions=[];
 for(const tile of items){
  let x=last.x;
  let y=last.y+direction*(last.h/2+verticalH/2);
  const fits=y-verticalH/2>=pad-0.01&&y+verticalH/2<=height-pad+0.01;
  if(fits){
   const p={tile,x,y,w:verticalW,h:verticalH,vertical:true,horizontal:false,direction};
   positions.push(p);last=p;
  }else{
   const p={tile,x:last.x+outward*(last.w/2+tileW/2),y:last.y,w:tileW,h:tileH,vertical:false,horizontal:true,direction:outward};
   positions.push(p);last=p;direction*=-1;
  }
 }
 return {positions,last,direction};
}
function calculateSnakeLayout(tiles,anchorId,availableWidth,visibleHeight){
 if(!tiles||!tiles.length)return {positions:[],height:MIN_HEIGHT,anchorIndex:-1,anchor:null,width:availableWidth||320,turns:0};
 const width=Math.max(250,Number(availableWidth)||320),mobile=width<=520;
 const verticalW=mobile?22:26,verticalH=mobile?36:42,tileW=mobile?30:36,tileH=mobile?22:26;
 const anchorIndex=resolveAnchorIndex(tiles,anchorId),anchorTile=tiles[anchorIndex];
 const anchorHeight=verticalH,centerX=width/2;
 const upperItems=tiles.slice(0,anchorIndex).reverse(),lowerItems=tiles.slice(anchorIndex+1);
 const maxBranch=Math.max(upperItems.length,lowerItems.length);
 const firstColumnCount=Math.ceil(maxBranch/2);
 const height=Math.max(MIN_HEIGHT,Math.ceil(anchorHeight+2*firstColumnCount*verticalH+2*PAD));
 const centerY=height/2;
 const config={centerX,anchorHeight,tileW,tileH,verticalW,verticalH,pad:PAD};
 const upper=traceVerticalBranch(upperItems,"upper",config,centerY,height);
 const lower=traceVerticalBranch(lowerItems,"lower",config,centerY,height);
 const positions=[{tile:anchorTile,x:centerX,y:centerY,w:verticalW,h:verticalH,vertical:true,horizontal:false,anchor:true}];
 positions.push(...upper.positions,...lower.positions);
 const upperEnd=upper.positions[upper.positions.length-1],lowerEnd=lower.positions[lower.positions.length-1];
 if(upperEnd)upperEnd.chainEnd="left",upperEnd.edgeLeft=upperEnd.horizontal?"left":(upperEnd.direction<0?"top":"bottom");
 if(lowerEnd)lowerEnd.chainEnd="right",lowerEnd.edgeRight=lowerEnd.horizontal?"right":(lowerEnd.direction>0?"bottom":"top");
 const anchorPosition=positions[0];
 if(!upperEnd)anchorPosition.chainEnd=anchorPosition.chainEnd?anchorPosition.chainEnd+" left":"left",anchorPosition.edgeLeft="top";
 if(!lowerEnd)anchorPosition.chainEnd=anchorPosition.chainEnd?anchorPosition.chainEnd+" right":"right",anchorPosition.edgeRight="bottom";
 return {positions,height,anchorIndex,anchor:anchorTile,width,centerY,turns:positions.filter(p=>p.horizontal).length,upperEnd,lowerEnd};
}
function renderSnake(container,tiles,makeTile,anchorId){
 container.innerHTML="";
 if(!tiles||!tiles.length){const empty=document.createElement("span");empty.className="chain-empty";empty.textContent="ابدأ أول قطعة هنا";container.appendChild(empty);return;}
 const style=getComputedStyle(container),padX=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0);
 const width=Math.max(250,(container.clientWidth||340)-padX);
 const result=calculateSnakeLayout(tiles,anchorId,width,container.clientHeight);
 const layout=document.createElement("div");layout.className="domino-snake-layout domino-portrait-layout";layout.style.position="relative";layout.style.width="100%";layout.style.height=result.height+"px";layout.style.minHeight=result.height+"px";layout.style.direction="ltr";
 result.positions.forEach(p=>{
  const node=makeTile(p.tile,!!p.vertical);node.dataset.tileId=String(p.tile.id);node.classList.add("domino-snake-piece");
  node.style.position="absolute";node.style.left=p.x+"px";node.style.top=p.y+"px";node.style.transform="translate(-50%,-50%)";node.style.zIndex=p.anchor?"4":p.horizontal?"3":"2";
  if(p.anchor)node.classList.add("domino-snake-anchor");
  if(p.chainEnd){node.dataset.chainEnd=p.chainEnd;if(p.edgeLeft)node.dataset.chainEdgeLeft=p.edgeLeft;if(p.edgeRight)node.dataset.chainEdgeRight=p.edgeRight;}
  layout.appendChild(node);
 });
 container.appendChild(layout);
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