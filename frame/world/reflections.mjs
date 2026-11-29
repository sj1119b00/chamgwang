// Compact scene-linear reflection probe. The bright banks correspond to overhead service lights
// indoors and the broad sky outdoors. Three prefilters it for each PBR roughness level.
export function reflectionProbe(T,biome){
  const w=96,h=48,data=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat;
  const top=new T.Color(biome.skylight),bottom=new T.Color(biome.bounce),key=new T.Color(biome.sun);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const lat=((j+.5)/h-.5)*Math.PI,y=Math.sin(lat);
    const lon=((i+.5)/w-.5)*Math.PI*2,x=Math.cos(lat)*Math.cos(lon),z=Math.cos(lat)*Math.sin(lon);
    const mix=Math.max(0,Math.min(1,y*.96+.33));
    const c=bottom.clone().multiplyScalar(.10).lerp(top,mix);
    if(biome.indoor){
      c.multiplyScalar(.12);
      if(y>.35&&y<.78&&Math.abs(x)>.38&&Math.abs(z)<.31)c.add(key.clone().multiplyScalar(2.9));
      else if(y>.65&&Math.abs(z)>.42&&Math.abs(x)<.22)c.add(top.clone().multiplyScalar(1.8));
    }else{
      const sun=Math.pow(Math.max(0,-.53*x+.76*y-.36*z),74);
      c.r+=sun*4*key.r;c.g+=sun*4*key.g;c.b+=sun*4*key.b;
    }
    const a=(j*w+i)*4;
    data[a]=half(c.r);data[a+1]=half(c.g);data[a+2]=half(c.b);data[a+3]=half(1);
  }
  const texture=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
  texture.mapping=T.EquirectangularReflectionMapping;
  texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
  return texture;
}
