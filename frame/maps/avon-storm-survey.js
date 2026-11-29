// Survey station is east-west X; q measures horizontal cross-stream distance.
// GY is projected by .58 only at the game API boundary.
(function(){
'use strict';
const D=.58,clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,x){const u=clamp((x-a)/(b-a));return u*u*(3-2*u);}
function build(concourse,origin,roads){
  const cfg=concourse.stormChannel,rows=concourse.river,first=rows[0][0],last=rows.at(-1)[0];
  const north=Math.min(...rows.map(p=>p[1]))-770,south=Math.max(...rows.map(p=>p[1]))+770;
  const near=(x,y,r=0)=>x>=origin.x+first-r&&x<=origin.x+last+r&&y>=origin.y+north-r*D&&y<=origin.y+south+r*D;
  const grade=rows.map((p,i)=>{
    const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)];
    return (b[1]-a[1])/(D*(b[0]-a[0]));
  });
  function water(x){return cfg.datum[1]-(x-cfg.datum[0])*cfg.datum[2];}
  function section(x){
    let i=1;while(i<rows.length-1&&x>rows[i][0])i++;
    const a=rows[i-1],b=rows[i],w=b[0]-a[0],t=clamp((x-a[0])/w),t2=t*t;
    const az=a[1]/D,bz=b[1]/D,da=grade[i-1],db=grade[i];
    const z=mix(az,bz,t2*(3-2*t))+(t*t2-2*t2+t)*w*da+(t*t2-t2)*w*db;
    const dz=(bz-az)*6*t*(1-t)/w+da*(3*t2-4*t+1)+db*(3*t2-2*t);
    return {x,z,scale:Math.hypot(1,dz),half:mix(a[2],b[2],t),outer:mix(a[3],b[3],t),depth:mix(a[4],b[4],t)};
  }
  // The terrain lattice and water clipping ask repeatedly for the same surveys.
  const lattice=new Map();
  function at(x){
    if(x%100!==0)return section(x);
    if(!lattice.has(x))lattice.set(x,section(x));return lattice.get(x);
  }
  function point(x,q){const s=at(x);return {x,z:s.z+s.scale*q};}
  function offset(x,z){const s=at(x);return (z-s.z)/s.scale;}
  function shape(x,z,h){
    if(x<first||x>last||z*D<north||z*D>south)return h;
    const s=at(x),q=(z-s.z)/s.scale,a=Math.abs(q);
    const cutback=q<0?105*(1-smooth(76,203,Math.abs(x-cfg.outfall))):0;
    const border=s.outer+cutback;if(a>=border)return h;
    const across=a/(s.half+cutback),wl=water(x);
    let bed=wl-s.depth+4*Math.sin(x*.0047+q*.025)+7*Math.sin(x*.0017-q*.014);
    for(const [station,length,bank,width,rise] of cfg.bars){
      const u=(x-station)/length;if(Math.abs(u)>=1)continue;
      const span=width*Math.sqrt(1-u*u);
      bed+=rise*(1-smooth(0,1,Math.abs(q-bank)/span))*(1-u*u);
    }
    const margin=mix(bed,wl+20,smooth(.42,1.18,across));
    return mix(margin,h,smooth(.94*(s.half+cutback),border,a));
  }
  const sections=Array.from({length:96},(_,i)=>{
    const s=at(mix(first,last,i/95));
    return [origin.x+s.x,origin.y+s.z*D,s.outer,water(s.x)];
  });
  const bridges=[];
  for(const road of roads){
    const len=Math.sqrt(road.len2),ux=road.dx/len,uz=road.dz/len;
    const qAt=t=>offset(road.ax+t*road.dx,road.az+t*road.dz);
    const intervals=Math.ceil(len/240);
    let a=0,qa=qAt(a);
    for(let k=1;k<=intervals;k++){
      const b=k/intervals,qb=qAt(b);
      if((qa<0)!==(qb<0)){
        let lo=a,hi=b;
        for(let j=0;j<20;j++){const t=(lo+hi)*.5;if((qAt(t)<0)===(qa<0))lo=t;else hi=t;}
        const t=(lo+hi)*.5,x=road.ax+t*road.dx,z=road.az+t*road.dz;
        if(x>=first&&x<=last){
          const half=road.width*.5,s=at(x);
          const crossing=Math.max(.13,Math.abs((qAt(Math.min(1,t+.001))-qAt(Math.max(0,t-.001)))/(.002*len)));
          const span=(s.outer+90+half*Math.sqrt(Math.max(0,1-Math.min(1,crossing)**2)))/crossing;
          const start=Math.max(-span,-t*len),end=Math.min(span,(1-t)*len),count=Math.ceil((end-start)/92);
          const length=(end-start)/count;
          let railStart=Infinity,railEnd=-Infinity;
          for(let j=0;j<count;j++){
            const a=start+j*length;
            if(Math.abs(a+length*.5)>290)continue;
            railStart=Math.min(railStart,a);railEnd=Math.max(railEnd,a+length);
          }
          bridges.push({x,z,ux,uz,half,start,end,railStart,railEnd});
        }
      }
      a=b;qa=qb;
    }
  }
  function deck(x,y,r=0){
    if(!near(x,y,180))return null;
    const lx=x-origin.x,lz=(y-origin.y)/D;
    for(const b of bridges){
      const dx=lx-b.x,dz=lz-b.z,s=dx*b.ux+dz*b.uz;
      if(s>=b.start&&s<=b.end&&Math.abs(-dx*b.uz+dz*b.ux)<=b.half-r)return b;
    }
    return null;
  }
  function wet(x,y,ground,depth=0){
    if(!near(x,y))return false;
    const lx=x-origin.x;
    const p=at(lx),q=((y-origin.y)/D-p.z)/p.scale;
    if(Math.abs(q)>p.outer+100)return false;
    return ground(x,y)<water(lx)-depth;
  }
  function masonry(x,y,r){
    if(!near(x,y,r))return false;
    const lx=x-origin.x,lz=(y-origin.y)/D;
    if(Math.abs(lx-cfg.outfall)<162+r){
      const q=offset(lx,lz),mouth=-at(cfg.outfall).half-15;
      if(q>=mouth-95-r&&q<=mouth+15+r)return true;
    }
    if(lx>=cfg.piling[0]-r&&lx<=cfg.piling[1]+r&&Math.abs(lx-cfg.outfall)>158+r){
      const s=at(lx),q=(lz-s.z)/s.scale;
      if(Math.abs(q+s.half+25)<r+10&&!deck(x,y,r))return true;
    }
    for(const b of bridges){
      const dx=lx-b.x,dz=lz-b.z,s=dx*b.ux+dz*b.uz;
      if(s<b.railStart-r||s>b.railEnd+r)continue;
      if(Math.abs(Math.abs(-dx*b.uz+dz*b.ux)-(b.half-6))<r+2.5)return true;
    }
    return false;
  }
  function blocks(x,y,r,ground){
    if(!near(x,y,r))return false;
    const lx=x-origin.x;
    const f=at(lx),distance=Math.abs(((y-origin.y)/D-f.z)/f.scale);
    if(distance>f.outer+120+r)return false;
    if(wet(x,y,ground,cfg.wade))return true;
    return r>0&&(wet(x-r,y,ground,cfg.wade)||wet(x+r,y,ground,cfg.wade)
      ||wet(x,y-r*D,ground,cfg.wade)||wet(x,y+r*D,ground,cfg.wade));
  }
  return {cfg,first,last,sections,bridges,near,water,at,point,offset,shape,deck,wet,blocks,masonry};
}
if(typeof module!=='undefined')module.exports={build};
if(typeof window!=='undefined')window.PF.avonStormSurvey={build};
})();
