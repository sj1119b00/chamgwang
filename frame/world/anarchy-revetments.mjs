// Battered masonry retaining the casting courts. The fenestrated south and
// west faces have actual vaulted openings with interior jambs and flue tiles.
export function foundryRevetments(T,yard,rockMap,ironMap){
  const root=new T.Group(),resources=[],lod=[];
  root.name='Ashchain · retaining vaults';
  const stone=new T.MeshStandardMaterial({map:rockMap,vertexColors:true,roughness:.93,metalness:.08,side:T.DoubleSide});
  stone.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec3 grain=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=vec3(.40,.38,.36)+.59*grain;
    `);
  };
  const ties=new T.MeshStandardMaterial({map:ironMap,vertexColors:true,roughness:.70,metalness:.49,side:T.DoubleSide});
  const heat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  resources.push(stone,ties,heat);
  const color=new T.Color();
  const palette=[0x80695f,0x8e7365,0x9c7462,0x846d64,0x9b8272,0x87746b];
  const hash=(i,j)=>{const a=Math.sin(i*47.31+j*271.65)*43758.5453;return a-Math.floor(a);};
  for(const [deckID,id] of [['O',0],['F',1],['D',2]]){
    const p=yard.decks.find(q=>q.id===deckID);if(!p)continue;
    const rows=[stone,ties,heat].map(mat=>({mat,p:[],uv:[],c:[],n:[],shared:[],detailed:[],coarse:[]}));
    const miters=p.polygon.map(([x,z],j,points)=>{
      const [px,pz]=points[(j+points.length-1)%points.length],[qx,qz]=points[(j+1)%points.length];
      const back=Math.hypot(x-px,z-pz),ahead=Math.hypot(qx-x,qz-z);
      const nx=(z-pz)/back,nz=(px-x)/back,mx=(qz-z)/ahead,mz=(x-qx)/ahead;
      const d=1+nx*mx+nz*mz;return [(nx+mx)/d,(nz+mz)/d];
    });
    for(let edge=0;edge<p.polygon.length;edge++){
      const [a,b]=[p.polygon[edge],p.polygon[(edge+1)%p.polygon.length]];
      const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L;
      const ma=miters[edge],mb=miters[(edge+1)%miters.length];
      const world=([s,y,out])=>[p.x+a[0]+ux*s+(ma[0]+(mb[0]-ma[0])*s/L)*out,
        p.h+y,p.z+a[1]+uz*s+(ma[1]+(mb[1]-ma[1])*s/L)*out];
      function patch(batch,points,tint,gain=1,indices=batch.shared){
        color.setHex(tint).multiplyScalar(gain);
        const red=Math.round(color.r*65535),green=Math.round(color.g*65535),blue=Math.round(color.b*65535);
        const coords=points.map(point=>world(point).map(Math.fround)),ids=new Array(points.length);
        const origin=coords[0];
        for(let k=1;k<points.length-1;k++){
          const b=coords[k],c=coords[k+1];
          const ax=b[0]-origin[0],ay=b[1]-origin[1],az=b[2]-origin[2];
          const bx=c[0]-origin[0],by=c[1]-origin[1],bz=c[2]-origin[2];
          const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
          const scale=32767/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
          const x=Math.round(nx*scale),y=Math.round(ny*scale),z=Math.round(nz*scale);
          for(const j of [0,k,k+1]){
            let i=ids[j];
            // Share corners within a flat patch. A twisted mitre retains its
            // per-triangle normals, as in the original non-indexed brickwork.
            if(i===undefined||batch.n[i*3]!==x||batch.n[i*3+1]!==y||batch.n[i*3+2]!==z){
              ids[j]=i=batch.p.length/3;batch.p.push(...coords[j]);batch.n.push(x,y,z);batch.c.push(red,green,blue);
              const [s,h,d]=points[j];batch.uv.push((s+d*.35)/184,(-h+d*.46)/184);
            }
            indices.push(i);
          }
        }
      }
      const front=(y)=>4+Math.min(66,Math.max(0,-y)*.18);
      // Leave the drain barrel open in the brickwork. Fan-shaped voussoirs
      // bear on genuine springers and terminate against the next full course.
      const vault=(deckID==='O'&&[0,1,2].includes(edge))||(deckID==='F'&&[1,2,3].includes(edge))||(deckID==='D'&&edge===1);
      const c=L*.51,inner=Math.min(67,L*.15),outer=inner+25,spring=-175;
      const block=(sa,sb,top,bot,depth,tint)=>{
        if(sb-sa<4)return;
        const bevel=Math.min(4,(sb-sa)/5),f=front(top)+depth,g=front(bot)+depth;
        const outline=[[sa+bevel,top],[sb-bevel,top],[sb,top-bevel],[sb,bot+bevel],
          [sb-bevel,bot],[sa+bevel,bot],[sa,bot+bevel],[sa,top-bevel]];
        const row=rows[0];
        function shell(near,indices){
          patch(row,near,tint,1,indices);
          for(let j=0;j<near.length;j++){
            const k=(j+1)%near.length;
            patch(row,[near[j],near[k],[near[k][0],near[k][1],near[k][2]-9],[near[j][0],near[j][1],near[j][2]-9]],tint,j===0?.91:.74,indices);
          }
        }
        shell(outline.map(([s,y])=>[s,y,y>=top-bevel?f:g]),row.detailed);
        shell([[sa,top,f],[sb,top,f],[sb,bot,g],[sa,bot,g]],row.coarse);
      };
      const levels=[-2,-30,-76,-128,-176,-229,-285,-350];
      for(let row=0;row<levels.length-1;row++){
        const hi=levels[row],lo=levels[row+1],seed=12*id+edge;
        const count=Math.max(3,Math.ceil(L/(row===0?131:111))),pitch=L/count;
        const half=vault&&lo<spring+outer&&hi> -263?outer:0;
        for(let j=-1;j<count;j++){
          const sa=Math.max(0,(j+(row%2)*.5)*pitch+.95);
          const sb=Math.min(L,(j+1+(row%2)*.5)*pitch-1);
          const v=hash(j+row*17,seed+3),depth=2+5*v;
          const tint=palette[Math.floor(v*palette.length)%palette.length];
          if(half){
            block(sa,Math.min(sb,c-half),hi,lo+1.4,depth,tint);
            block(Math.max(sa,c+half),sb,hi,lo+1.4,depth,tint);
          }else block(sa,sb,hi,lo+1.4,depth,tint);
        }
      }
      if(vault){
        const f=front(spring)+12,back=-48,bottom=-262;
        // A recessed soot-black flue and thin apertures in its refractory baffle.
        patch(rows[1],[[c-outer,bottom,back],[c+outer,bottom,back],[c+outer,spring+outer,back],[c-outer,spring+outer,back]],0x2c201f);
        for(const side of [-1,1]){
          const x=c+side*inner;
          patch(rows[0],[[x,bottom,back],[x,bottom,f],[x,spring,f],[x,spring,back]],0x5e473c);
          block(Math.min(x,c+side*outer),Math.max(x,c+side*outer),spring,bottom,11,0x887564);
        }
        for(let j=0;j<11;j++){
          const alpha0=j*Math.PI/11+.009,alpha1=(j+1)*Math.PI/11-.009;
          const at=(a,r,d)=>[c+r*Math.cos(a),spring+r*Math.sin(a),d];
          patch(rows[0],[at(alpha0,inner,f),at(alpha1,inner,f),at(alpha1,outer,f+2),at(alpha0,outer,f+2)],palette[(j+edge)%6]);
          patch(rows[0],[at(alpha0,inner,f),at(alpha1,inner,f),at(alpha1,inner,back),at(alpha0,inner,back)],0x51443e);
          // Narrow spandrel outside the arch but inside the rectangular masonry opening.
          const left=at(alpha0,outer,f-8),right=at(alpha1,outer,f-8);
          patch(rows[0],[left,right,[right[0],-76,f-8],[left[0],-76,f-8]],0x827066);
        }
        for(let j=0;j<6;j++){
          const x=c+(j-2.5)*inner*.225,y=bottom+16;
          patch(rows[2],[[x,y,back+1],[x+3,y,back+1],[x+3,y+41,back+1],[x,y+41,back+1]],j%3?0xc35326:0xe47a37);
        }
      }
      // Iron tie plates sit over buttress ends independently of the walk rails.
      for(const at of [.105,.90]){
        const s=L*at,w=10;
        for(let j=0;j<3;j++){
          const y=-56-j*89,out=front(y)+12;
          patch(rows[1],[[s-w,y+19,out],[s+w,y+19,out],[s+w,y-18,out+5],[s-w,y-18,out+5]],0x6f625a);
          patch(rows[1],[[s-4,y+5,out+4],[s,y+9,out+4],[s+5,y+5,out+4],[s+5,y-1,out+4],[s,y-5,out+4],[s-4,y-1,out+4]],0x918074);
        }
      }
    }
    rows.forEach(row=>{
      if(!row.p.length)return;
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(row.p,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(row.uv,2));g.setAttribute('color',new T.Uint16BufferAttribute(row.c,3,true));
      g.setAttribute('normal',new T.Int16BufferAttribute(row.n,3,true));
      // Both views draw the original vaults and jambs from the same indices.
      // Only the 4-unit dressing on ordinary masonry corners changes.
      g.setIndex(row.detailed.concat(row.shared,row.coarse));g.computeBoundingSphere();resources.push(g);
      if(row.coarse.length){
        const high=row.detailed.length+row.shared.length,offset=row.detailed.length,low=row.shared.length+row.coarse.length;
        g.setDrawRange(0,high);lod.push({g,high,offset,low});
      }
      const m=new T.Mesh(g,row.mat);m.name=deckID+' / '+(row.mat===stone?'Battered ashlar and barrel vaults':row.mat===ties?'Iron bond plates':'Flue baffle light');
      m.castShadow=row.mat!==heat;m.receiveShadow=m.castShadow;root.add(m);
    });
  }
  let coarse=false;
  function update(pixelsPerUnit){
    if(!(pixelsPerUnit>0))return false;
    const pixels=4*pixelsPerUnit,next=coarse?pixels<.90:pixels<.72;
    if(next===coarse)return false;
    coarse=next;
    for(const {g,high,offset,low} of lod)g.setDrawRange(coarse?offset:0,coarse?low:high);
    return true;
  }
  return {root,update,dispose(){resources.forEach(r=>r.dispose());resources.length=lod.length=0;root.clear();}};
}
