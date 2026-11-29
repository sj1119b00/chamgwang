// Laboratory wings occupy the surveyed back bank. The lower plant has a high service
// gallery with lit windows, exterior columns, ventilation louvers and an insulated roof.
export function researchHalls(T,surface,config,batch,materials){
  const {iron,trim,bronze,white,blue,wall,glass}=materials;
  const o=surface.origin;
  for(const [cx,cy,w,d,height,level] of config.wings){
    const x=o.x+cx,y=surface.height(x,o.y+cy),z=(o.y+cy)/.58;
    const at=(u,h,v)=>[x+u,y+h,z+v];
    const plan=[[-.78,-1],[.78,-1],[1,-.67],[1,.67],[.78,1],[-.78,1],[-1,.67],[-1,-.67]];
    const ring=(i,h,k)=>at(w*k*plan[i][0],h,d*k*plan[i][1]);
    const belts=[[-25,1,iron],[19,1,trim],[26,.96,iron],[height*.36,.96,wall],
      [height*.38,1,bronze],[height*.40,1,trim],[height*.44,.93,iron],
      [height*.80,.93,glass],[height*.83,.98,trim],[height*.90,.98,wall],[height,.87,trim]];
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      for(let k=1;k<belts.length;k++){
        const [a,s]=belts[k-1],[b,q,m]=belts[k];
        batch.face(m,[ring(i,a,s),ring(j,a,s),ring(j,b,q),ring(i,b,q)]);
      }
      batch.face(wall,[at(0,height+6,0),ring(i,height,.87),ring(j,height,.87)]);
    }
    const bays=Math.max(3,Math.floor(w/74));
    for(let i=0;i<=bays;i++){
      const u=w*(i/bays*1.54-.77),v=d*.94;
      batch.bar(iron,at(u,height*.4,v),at(u,height*.82,v),11,11);
      batch.bar(white,at(u+8,height*.46,v+3),at(u+8,height*.76,v+3),3,4);
      if(i%2===0){
        batch.bar(trim,at(u,15,d+7),at(u,height*.41,d*.99),22,23);
        batch.bar(bronze,at(u,height*.18,d+12),at(u,height*.23,d+12),25,23);
      }
    }
    for(let k=0;k<4;k++)batch.bar(iron,at(-w*.61,height+8,(-.56+k*.32)*d),at(w*.61,height+8,(-.56+k*.32)*d),13,13);
    if(level){
      const m=level===2?white:blue;
      for(const a of [-1,1]){
        const u=w*.66*a;
        batch.bar(iron,at(u,height-4,0),at(u,height+height*.31,0),31,31,8);
        batch.bar(m,at(u,height+height*.24,0),at(u,height+height*.31,0),33,33,8);
      }
    }
  }
}
