const palettes=[['#51efff','#156995','#ffb992'],['#ff62ae','#6c376f','#95e7ee'],['#72e4c4','#2e6577','#ebd891']];
function surface(T,w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export function facades(T){
  return palettes.map(([signal,frame,warm],style)=>{
    const tex=surface(T,384,384,g=>{
      g.fillStyle='#172633';g.fillRect(0,0,384,384);
      let n=53+style*41;const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
      for(let row=0;row<8;row++)for(let col=0;col<6;col++){
        const x=col*64,y=row*48,lit=rand(),c=lit>.78?warm:lit>.45?signal:frame;
        const grad=g.createLinearGradient(x,y,x+39,y+42);
        grad.addColorStop(0,c);grad.addColorStop(.66,lit>.63?'#48667a':'#1c374a');grad.addColorStop(1,'#162335');
        g.fillStyle=grad;g.fillRect(x+4,y+4,56,36);
        g.fillStyle='rgba(11,23,33,.68)';g.fillRect(x+3,y+33,58,6);
        g.fillRect(x+29,y+5,3,35);
        for(let k=0;k<3;k++){const bh=4+rand()*10;g.fillRect(x+8+rand()*42,y+34-bh,4+rand()*11,bh);}
        g.fillStyle=lit>.81?'#d8fbff':'#536e79';g.fillRect(x+5,y+5,53,2);
        g.fillStyle='#445662';g.fillRect(x,y+42,64,2);
        g.fillStyle='#0b151f';g.fillRect(x,y+45,64,3);
      }
    });
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    return new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.52,roughness:.27,metalness:.51});
  });
}
export function boards(T){
  const designs=[['EXIT','RIVER EVACUATION','피난 보행교 · 서쪽 출구','#e2c4ab','#715950'],
    ['BELL','EVACUATION LINE','대피 종을 따라 이동하세요','#d2b1cc','#584052'],
    ['HALL','ASSEMBLY POINT','시민 광장 · 피난 집결지','#c4c9ad','#4e5b51']];
  return designs.map(([title,sub,korean,ink,dark],i)=>{
    const t=surface(T,768,320,g=>{
      const bg=g.createLinearGradient(0,0,768,320);bg.addColorStop(0,'#0d2636');bg.addColorStop(.58,dark);bg.addColorStop(1,'#172431');g.fillStyle=bg;g.fillRect(0,0,768,320);
      g.strokeStyle=ink;g.globalAlpha=.34;g.lineWidth=1.4;
      for(let k=0;k<21;k++){g.beginPath();for(let j=0;j<=32;j++){const x=j*24,y=145+8*k+58*Math.sin(j*.17+k*.045)+9*Math.sin(j*.58);if(j)g.lineTo(x,y);else g.moveTo(x,y);}g.stroke();}
      g.globalAlpha=1;
      if(i===1){
        g.strokeStyle=ink;g.lineWidth=9;g.lineJoin='round';
        g.beginPath();g.moveTo(516,179);g.quadraticCurveTo(549,162,551,109);
        g.bezierCurveTo(552,47,643,47,649,109);g.quadraticCurveTo(651,159,684,179);g.closePath();g.stroke();
        g.beginPath();g.arc(600,178,21,0,Math.PI);g.stroke();
      }else{
        g.strokeStyle=ink;g.lineWidth=4;
        for(let r=0;r<3;r++){g.beginPath();g.ellipse(598,140,106-r*19,55-r*6,-.45,0,Math.PI*2);g.stroke();}
        g.fillStyle=ink;g.fillRect(501,130,198,9);
      }
      g.fillStyle=ink;g.fillRect(27,27,52,5);g.font='700 19px Arial';g.fillText('A V O N   /   0 7',95,39);
      g.fillStyle='#f1fdff';g.font='900 103px Arial';g.fillText(title,24,154);
      g.font='700 26px Arial';g.fillText(sub,29,197);g.font='700 21px "Malgun Gothic", sans-serif';g.fillText(korean,29,263);
      g.fillStyle=ink;for(let k=0;k<9;k++)g.fillRect(29+k*16,288,10,4);
      g.fillStyle='rgba(3,16,25,.15)';for(let y=0;y<320;y+=5)g.fillRect(0,y,768,1);
    });
    return new T.MeshBasicMaterial({map:t,color:0xd8f7ff,toneMapped:false});
  });
}
// Each storey follows a chamfered footprint. Separate rings form podium setbacks,
// curtain-wall bays and cornices without smoothing the normals over the corners.
export function shell(T,w,d,rings,sides=8,round=false){
  const points=[],uv=[],indices=[];
  const room=round?Array.from({length:sides},(_,i)=>[.5*Math.cos(i*2*Math.PI/sides),.5*Math.sin(i*2*Math.PI/sides)]):
    [[-.38,-.5],[.38,-.5],[.5,-.34],[.5,.34],[.38,.5],[-.38,.5],[-.5,.34],[-.5,-.34]];
  let offset=0;
  for(let j=0;j<room.length;j++){
    const [a,b]=room[j],[c,e]=room[(j+1)%room.length],length=Math.hypot((c-a)*w,(e-b)*d);
    for(let k=1;k<rings.length;k++){
      const [by,bs,bd=bs]=rings[k-1],[ty,ts,td=ts]=rings[k],i=points.length/3;
      points.push(a*w*bs,by,b*d*bd,c*w*bs,by,e*d*bd,c*w*ts,ty,e*d*td,a*w*ts,ty,b*d*td);
      uv.push(offset/320,by/320,(offset+length)/320,by/320,(offset+length)/320,ty/320,offset/320,ty/320);
      indices.push(i,i+2,i+1,i,i+3,i+2);
    }
    offset+=length;
  }
  const last=rings.at(-1),begin=points.length/3;
  for(const [a,b] of room){points.push(a*w*last[1],last[0],b*d*(last[2]??last[1]));uv.push(a+.5,b+.5);}
  for(let j=1;j<room.length-1;j++)indices.push(begin,begin+j+1,begin+j);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
