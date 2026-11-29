export function capillaryNormals(T){
  const size=128,bytes=new Uint8Array(size*size*4),tau=Math.PI*2;
  // Integer frequencies keep both slope channels periodic across the tile seam.
  const modes=[[2,5,1],[5,-3,.60],[1,9,.35],[-5,7,.38],[8,3,.27],[-7,11,.19],[9,14,.16],[3,17,.14]];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i*tau/size,y=j*tau/size;
    let sx=0,sz=0;
    for(const [u,v,a] of modes){
      const wave=a*Math.cos(x*u+y*v+u*.83+.48*Math.sin(x+y*2+v));
      sx+=u*wave;sz+=v*wave;
    }
    const k=4*(j*size+i);bytes[k]=128+sx*5.2;bytes[k+1]=128+sz*4.2;bytes[k+2]=127;bytes[k+3]=255;
  }
  const tex=new T.DataTexture(bytes,size,size);tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  return tex;
}
