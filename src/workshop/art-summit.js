import {dimensions} from './art-district.js'
import {tau,ink,brass,light,tint,group,tube,gem,ring,beam,shade,bake,random} from './art-forms.js'

// A tall source contributes a rock face below the original moving landmark.
// Keep the original mechanism, roof and particles uniformly scaled.
function crag(p,item,height,rng){
  const {r,color,accent}=item,hot=item.kind==='volcano'
  const deep=tint(color,ink,.82),stone=tint(color,hot?'#41203d':'#325878',.61)
  const seam=hot?'#ff7231':'#78ecfb'
  const at=(a,y,k)=>[Math.sin(a)*k*r,y*height,Math.cos(a)*k*r]
  tube(p,0,height*.5,0,.61*r,.85*r,height,deep,14)
  // Staggered vertical stone columns break the profile into a lower bluff,
  // a narrow glowing fault and an upper terrace under the caldera.
  for(let j=0;j<14;j++){
    const a=tau*j/14
    const y=.26+.46*rng()
    tube(p,...at(a,y*.5,.739),.16*r,.242*r,height*y,tint(stone,deep,rng()),6)
    gem(p,...at(a,y,.74),.164*r,tint(stone,accent,.15)).scale.y=.5
    const level=.71+.28*rng()
    tube(p,...at(a,(.38+level)*.5,.56),.15*r,.216*r,height*(level-.38),tint(stone,color,rng()*.36),6)
    if(j%2===0){
      const points=[at(a,.99,.715),at(a,.79,.751),at(a+.04,.57,.77),at(a+.03,.48,.895),at(a-.035,.15,.96)]
      for(let i=1;i<points.length;i++)beam(p,points[i-1],points[i],.03*r,seam,5,true)
    }
  }
  tube(p,0,height*.05,0,.966*r,r,height*.1,deep,14)
  tube(p,0,height*.49,0,.85*r,.94*r,height*.052,tint(color,accent,.48),14)
  tube(p,0,height*.954,0,.805*r,.68*r,height*.092,stone,14)
  tube(p,0,height*.941,0,.746*r,.726*r,height*.016,seam,14,true)
}

export function summit(item,spec,core){
  const root=group(),p=group(root)
  const {r,h,color,accent}=item
  const {height,radius}=dimensions(core)
  const tall=h>3.25*r&&item.form!=='arch'
  const scale=Math.min(r*(tall ? .795 : .96)/radius,h*.94/height)
  const rise=h-scale*height
  core.scale.multiplyScalar(scale)
  root.add(core)
  core.position.y=rise
  if(tall&&rise>r*.82){
    crag(p,item,rise,random(spec.seed+Math.round(item.x*117+item.z*937)))
  }else{
    const glaze=tint(color,ink,.38)
    tube(p,0,rise*.5,0,.913*r,.956*r,rise,glaze,16)
    tube(p,0,rise*.27,0,r,r,.2*rise,tint(color,accent,.39),16)
    tube(p,0,rise*.88,0,.96*r,.935*r,rise*.24,color,16)
    if(rise>.19){
      ring(p,0,rise*.655,0,.938*r,Math.min(.02*r,.033),brass).rotation.x=Math.PI/2
      for(let j=0;j<12;j++){
        const a=tau*(j+.5)/12
        gem(p,.937*r*Math.sin(a),rise*.53,.937*r*Math.cos(a),Math.min(.04*r,.067*rise),light,true)
      }
    }
  }
  bake(p)
  shade(root,3*r)
  if(core.userData.update)root.userData.update=s=>core.userData.update(s)
  return root
}
