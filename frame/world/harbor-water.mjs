export function harborWater(T){
  return new T.ShaderMaterial({uniforms:{clock:{value:0},quayVessels:{value:new T.Vector4(1e6,1e6,1e6,1e6)}},vertexShader:`
    varying vec2 uvw;varying vec3 wp;
    void main(){uvw=uv;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec2 uvw;varying vec3 wp;uniform float clock;uniform vec4 quayVessels;
    float wash(vec2 p,vec2 halfSize,float seed){
      vec2 a=abs(p)/halfSize;
      if(a.x>1.27||a.y>1.9)return 0.;
      float shoulder=mix(1.,.055,smoothstep(.62,1.,a.x));
      float edge=max((a.x-1.)*halfSize.x,(a.y-shoulder)*halfSize.y);
      float lobe=sin(edge*.52-clock*1.15+1.2*sin(p.x*.041+seed))*.5+.5;
      return exp(-abs(edge-5.)*.058)*(.16+.84*lobe)*(.68+.32*sin(p.x*.075+seed));
    }
    void main(){vec2 p=wp.xz*.026;float a=sin(p.x*.82+p.y*1.42+clock*1.7+sin(p.y*.32))*.5+.5;
    float b=sin(p.x*.39-p.y*2.4+clock*1.23+sin(p.x*.61))*.5+.5;
    float ripple=.5+.5*sin(p.y*7.6+p.x*2.3+clock*2.+sin(p.x*4.13+clock));
    float shore=min(min(uvw.x,1.-uvw.x),min(uvw.y,1.-uvw.y));
    vec3 c=mix(vec3(.016,.072,.099),vec3(.096,.27,.30),a*.41+b*.21+exp(-shore*12.)*.34);
    float filament=smoothstep(.77,.96,ripple)*(.18+.82*a)*pow(b,3.);
    c+=vec3(.65,.67,.49)*filament*.26+vec3(.71,.62,.35)*pow(a*b,10.)*.29+vec3(.16,.34,.33)*filament*exp(-shore*18.);
    float contact=wash(wp.xz-quayVessels.xy,vec2(281.,40.),.9)+wash(wp.xz-quayVessels.zw,vec2(105.,58.),3.);
    c=mix(c,vec3(.32,.49,.43),min(contact*.51,.52));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`});
}
