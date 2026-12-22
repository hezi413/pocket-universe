export const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
export const half=2.43
// The playable strip stays clear of the trees and the goal pedestal.
export function supports(x,z,angle){
  const dx=half*Math.cos(angle),dz=half*Math.sin(angle)
  const onBook=(u,v)=>u>=1.72 && u<=3.65 && Math.abs(v)<=1.34
  return [onBook(dx-x,z-dz),onBook(dx+x,z+dz)]
}

export class Journey {
  constructor(){this.reset()}
  reset(){this.state='approach';this.t=0;this.stable=0;this.cover=0;this.lost=0}
  set(s){this.t=0;this.state=s}
  update(dt,seen){
    if(this.state==='won')return
    // An uncertain reading never advances the robot on a possibly missing bridge.
    this.stable=seen===true?this.stable+dt:0
    this.lost=seen===true?0:this.lost+dt
    if(this.state==='approach'){
      this.t+=dt
      if(this.t>=1.65)this.set('waiting')
    }else if(this.state==='waiting'){
      if(this.stable>=0.65)this.set('lighting')
    }else if(this.state==='lighting'||this.state==='crossing'){
      if(seen!==true){
        this.cover=1
        if(this.lost>0.65)this.set('return')
        return
      }
      if(this.cover && this.stable<0.32)return
      this.cover=0;this.t+=dt
      if(this.state==='lighting' && this.t>=1.05)this.set('crossing')
      if(this.state==='crossing' && this.t>=4.4)this.set('celebrate')
    }else{
      this.t+=dt
      if(this.state==='return' && this.t>=.86){this.cover=0;this.set('waiting')}
      if(this.state==='celebrate' && this.t>=1.25)this.set('won')
    }
  }
}
