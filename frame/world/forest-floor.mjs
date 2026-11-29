// The canopy drip lines use the same tree positions and physical horizontal units as the trunks.
export function litterfall(wetland) {
  const trees=[...(wetland?.forest||[]),...(wetland?.foreground||[])].map(([x,y,height])=>({
    x,z:y/.58,inverseRadiusSquared:1/(height*.85)**2
  }));
  return (x,z)=>{
    let cover=0;
    for(const tree of trees){
      const dx=x-tree.x,dz=z-tree.z;
      const inside=1-(dx*dx+dz*dz)*tree.inverseRadiusSquared;
      if(inside>cover)cover=inside;
    }
    return cover*cover*(3-2*cover);
  };
}

// The moss/leaf scan breaks through on the raised bank and under crowns. Flooded
// mud retains a wet margin after drawdown. All three lighting channels use the same blend.
export const forestFloorColor=`
  vec2 leafUv=uv*.72+vec2(.36,.71);
  vec3 leaves=texture2D(leafColor,leafUv).rgb;
  vec4 leafProperties=texture2D(leafRelief,leafUv);
  float litterEdge=.46*sin(wp.x*.0031+sin(wp.z*.0041))+.33*cos(wp.z*.0047-wp.x*.0016);
  float deposition=.29+.65*dripCover+.30*shore+.23*litterEdge+.14*(coarse.g-.15);
  float cover=smoothstep(.18,.79,deposition)*(1.-.82*road)*(1.-smoothstep(.13,.52,slope));
  cover*=1.-shore*(1.-smoothstep(line+9.,line+91.,wp.y));
  // Water collects below the drip line. Damp leaf litter darkens, while raised
  // moss still catches the light. Preserve the photographed stems and dry leaves.
  float moss=smoothstep(.45,.90,leaves.g/max(.018,leaves.r));
  float damp=clamp(.24+.60*dripCover+.27*shore,0.,1.);
  leaves*=mix(vec3(.82,.79,.74),vec3(.46,1.02,.75),moss)*mix(1.,.55,damp);
  leafProperties.a=mix(leafProperties.a,.58,damp*(1.-.52*moss));
  albedo=mix(albedo,leaves,cover);
  orm.rg=mix(orm.rg,leafProperties.ba,cover);`;

export const forestFloorNormal=`
  vec2 leafXY=leafProperties.rg*2.-1.;
  vec3 leafNormal=vec3(leafXY,sqrt(max(.001,1.-dot(leafXY,leafXY))));
  normal=normalize(mix(normal,normalize(tbn*leafNormal),cover));`;
