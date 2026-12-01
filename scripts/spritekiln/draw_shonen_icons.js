/** Original hand-authored pixel geometry; no external model or asset. */
const fs=require('fs');
const path=require('path');
const {encodePNG}=require('./png_utils');
function drawIcon(name){
 const d=new Uint8Array(32*32*4);
 const c={o:"30252b",s:"633e26",b:"9c6d42",l:"d9bb8a",h:"fff2c9",g:"3a7a34",G:"74b548",L:"c7e371",r:"9e2835",R:"d94646",P:"e8969e",y:"de9733",Y:"f2cc5c",n:"3e454f",N:"808c96",q:"226391",Q:"58c2e0",w:"9ee8f5",u:"733c78"};
 function px(x,y,k){if(x<0||y<0||x>=32||y>=32)return; const v=parseInt(c[k]||k,16),i=4*(y*32+x);d[i]=v>>16;d[i+1]=(v>>8)&255;d[i+2]=v&255;d[i+3]=255}
 function rect(x,y,w,h,k){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)px(i,j,k)}
 function poly(a,k){for(let y=0;y<32;y++)for(let x=0;x<32;x++){let q=false;for(let i=0,j=a.length-1;i<a.length;j=i++){const [xi,yi]=a[i],[xj,yj]=a[j];if((yi>y+.5)!=(yj>y+.5)&&x+.5<(xj-xi)*(y+.5-yi)/(yj-yi)+xi)q=!q}if(q)px(x,y,k)}}
 function ell(x,y,rx,ry,k){for(let j=0;j<32;j++)for(let i=0;i<32;i++)if(((i+.5-x)/rx)**2+((j+.5-y)/ry)**2<=1)px(i,j,k)}
 function line(x0,y0,x1,y1,k,w=1){let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,e=dx+dy;while(true){rect(x0,y0,w,w,k);if(x0===x1&&y0===y1)break;const e2=e*2;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}}
 if(name==="potion"){
  poly([[11,4],[21,4],[21,10],[19,12],[19,14],[25,18],[28,23],[26,28],[22,30],[10,30],[5,26],[4,21],[8,16],[13,13],[13,10],[11,9]],"o");
  rect(12,5,8,4,"s");rect(13,5,6,2,"l");rect(14,9,5,5,"Q");rect(14,9,2,4,"w");
  poly([[14,14],[19,14],[24,18],[26,22],[25,26],[21,28],[11,28],[7,25],[6,21],[10,17]],"q");
  poly([[8,20],[12,18],[19,19],[24,19],[26,23],[24,26],[21,28],[11,28],[7,24]],"r");
  poly([[8,20],[13,19],[18,20],[23,20],[22,24],[19,26],[11,26],[8,24]],"R");
  rect(9,20,3,4,"P");rect(10,17,3,2,"w");rect(8,19,1,3,"w");rect(21,26,3,1,"P");rect(13,6,2,1,"h");
 }else if(name==="crystal"){
  poly([[3,19],[8,11],[13,13],[17,2],[23,5],[27,14],[25,18],[30,22],[27,28],[17,30],[6,28]],"o");
  poly([[5,19],[9,13],[13,15],[15,26],[9,26]],"Q");poly([[9,14],[13,16],[15,26],[11,25]],"q");line(7,19,9,15,"w");
  poly([[14,13],[18,4],[22,6],[25,14],[22,22],[17,27]],"Q");poly([[18,4],[19,15],[17,27],[14,13]],"w");poly([[22,6],[25,14],[22,22],[17,27],[20,15]],"q");line(19,6,20,13,"h");
  poly([[24,18],[28,22],[26,26],[18,28],[21,23]],"Q");poly([[24,19],[25,23],[19,27],[21,23]],"w");poly([[25,23],[28,22],[26,26],[19,28]],"q");rect(5,7,1,5,"w");rect(3,9,5,1,"w");
 }else if(name==="mushroom"){
  poly([[10,16],[22,16],[21,21],[24,27],[22,30],[10,30],[7,27],[11,21]],"o");
  poly([[12,17],[20,17],[19,22],[22,27],[20,28],[11,28],[9,26],[13,21]],"l");poly([[16,19],[20,18],[19,23],[22,27],[20,28],[16,27]],"b");rect(12,24,2,3,"h");
  poly([[2,14],[5,8],[10,4],[17,3],[24,6],[28,11],[30,17],[27,20],[5,20],[2,18]],"o");
  poly([[4,14],[7,9],[11,6],[17,5],[23,8],[26,12],[28,17],[25,18],[7,18],[4,17]],"r");
  poly([[4,14],[7,9],[11,6],[17,5],[23,8],[25,12],[22,15],[9,16],[5,16]],"R");
  rect(9,9,4,3,"h");rect(10,8,2,1,"h");rect(18,7,3,2,"l");rect(20,12,4,3,"l");rect(7,14,2,2,"P");rect(12,6,3,1,"P");rect(7,18,18,1,"s");
 }else if(name==="berry"){
  poly([[15,12],[7,10],[4,4],[12,4],[17,8],[22,3],[29,4],[27,11],[20,14]],"o");
  poly([[6,5],[12,5],[16,9],[15,11],[9,9]],"G");line(7,6,15,10,"L");poly([[18,10],[22,5],[27,5],[25,10],[20,12]],"g");line(19,10,25,6,"G");
  for(const [x,y] of [[11,16],[21,17],[16,24]]){ell(x,y,8,8,"o");ell(x,y,6.8,6.8,"r");ell(x-1,y-1,5.6,5.5,"R");rect(x-4,y-4,3,2,"P");px(x-4,y-4,"h");rect(x+2,y+3,2,1,"s")}
 }else if(name==="coins"){
  for(const [x,y] of [[10,24],[10,20],[10,16],[21,25],[21,21],[21,17],[21,13]]){
   ell(x,y,9,5,"o");rect(x-8,y-2,16,3,"s");ell(x,y-2,8,4,"y");ell(x,y-3,7,3,"Y");ell(x,y-3,4,1.8,"y");rect(x-6,y-4,3,1,"h");rect(x+5,y,2,1,"Y");
  }
  rect(20,10,2,2,"h");rect(25,4,1,5,"h");rect(23,6,5,1,"h");
 }else if(name==="wood"){
  for(const [x,y] of [[3,19],[9,9],[14,17]]){
   poly([[x,y],[x+14,y-7],[x+19,y-4],[x+19,y+3],[x+5,y+10],[x,y+7]],"o");
   poly([[x+2,y],[x+14,y-5],[x+17,y-3],[x+5,y+3]],"b");
   poly([[x+5,y+3],[x+17,y-3],[x+17,y+2],[x+5,y+8]],"s");
   ell(x+3,y+4,3,4,"l");ell(x+3,y+4,1.7,2.4,"b");px(x+3,y+3,"h");
   line(x+6,y+3,x+15,y-2,"l");line(x+8,y+6,x+16,y+2,"b");
  }
  line(17,9,21,21,"o",3);line(18,9,22,20,"l",2);line(19,9,23,20,"b");
 }
 return d;
}
const names=["potion","crystal","mushroom","berry","coins","wood"];
if(require.main===module){for(const name of names){const d=drawIcon(name);fs.writeFileSync(path.resolve(__dirname,'../../assets/items',name+'.png'),encodePNG(32,32,Buffer.from(d)));}}
module.exports={drawIcon,names};
