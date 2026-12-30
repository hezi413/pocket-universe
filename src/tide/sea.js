import * as T from 'three'
import {put} from '../art.js'
import {high,low} from './map.js'

// Measure shore distance in book-local coordinates. All lengths are world units.
export function sea(parent){
  const uniforms={
    clock:{value:0},tide:{value:0},level:{value:low},ridge:{value:1},a:{value:new T.Vector4()},
    b:{value:new T.Vector4()},isle:{value:new T.Vector4()},cliffs:{value:new T.Vector4()}
  }
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 point;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        point=world.xz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec2 point;
      uniform vec4 a,b,isle,cliffs;
      uniform float clock,tide,level,ridge;
      float coast(vec4 book,float side){
        vec2 p=point-book.xy;
        float c=cos(book.z),s=sin(book.z);
        p=mat2(c,-s,s,c)*p;
        vec2 edge=abs(p)-vec2(2.415,1.92);
        float d=length(max(edge,0.))+min(max(edge.x,edge.y),0.)-.076;
        d=max(d,level-book.w);
        if(ridge>.92){
          p.x*=side;
          float deck=side<0.?.06:.63;
          vec2 quay=abs(p-vec2(3.39,1.11))-vec2(.86,1.20);
          float dock=max(length(max(quay,0.))-.07,level-deck+.27);
          float headland=length(p-vec2(4.56,-1.19))-1.27;
          float rocks=max(length(p-vec2(3.49,4.56))-.59,level+.69);
          rocks=min(rocks,max(length(p-vec2(3.91,4.09))-.4,level+.94));
          rocks=min(rocks,max(length(p-vec2(2.92,4.64))-.29,level+1.08));
          d=min(d,min(rocks,min(dock,headland)));
        }
        return d;
      }
      float hash(vec2 p){return fract(sin(dot(p,vec2(17.13,71.77)))*15487.17);}
      void main(){
        vec2 p=point;
        float t=clock*.83;
        float d=min(coast(a,-1.),coast(b,1.));
        d=min(d,length(p-isle.xy)-isle.z);
        if(ridge>0.)d=min(d,min(length(p-cliffs.xy),length(p-cliffs.zw))-ridge);
        float ripple=sin(p.x*4.6+t*1.4+sin(p.y*7.))*.016+sin(10.*p.y+2.*t)*.024;
        float w=d+ripple;
        vec3 deep=mix(vec3(.285,.705,.763),vec3(.15,.528,.626),tide);
        vec3 color=mix(deep,vec3(.74,.888,.89),smoothstep(-2.,16.,-p.y)*.87);
        color+=vec3(.048,.071,.057)*(1.-smoothstep(.0,1.65,w));
        color*=1.-.21*(1.-smoothstep(.0,.32,w));
        // Small broken horizontal reflections, quiet enough to see route dots.
        vec2 grid=p*vec2(1.48,6.3);
        grid.x+=sin(floor(grid.y)*76.)+.15*sin(t+grid.y*.23);
        float seed=hash(floor(grid));
        float flicker=sin(t*1.58+seed*32.);
        vec2 q=fract(grid)-.5;
        q.y+=.095*sin(p.x*4.+t);
        float shine=1.-smoothstep(.04,.146,abs(q.y)+.52*abs(q.x));
        color+=vec3(.245,.203,.183)*shine*smoothstep(.37,.88,seed)*(.63+.37*flicker);
        float phase=fract((w-.068*t)*3.5);
        float foam=(1.-smoothstep(.021,.075,abs(w-.07)))+
          (1.-smoothstep(.015,.19,abs(phase-.5)))*(1.-smoothstep(.1,.41,w))*.7;
        color=mix(color,vec3(.94,1.,.956),clamp(foam*(.64+.31*sin(p.x*6.+p.y*5.+t)),0.,1.));
        gl_FragColor=vec4(color,1.);
      }`
  })
  const plane=new T.PlaneGeometry(260,260)
  const surface=put(parent,new T.Mesh(plane,material))
  surface.rotation.x=-Math.PI/2
  const shadow=put(surface,new T.Mesh(plane,new T.ShadowMaterial({
    color:0x12465e,opacity:.22,depthWrite:false
  })),0,0,.006)
  shadow.receiveShadow=true
  return (m,land,water,t,stage)=>{
    surface.position.y=water
    uniforms.level.value=water
    uniforms.clock.value=t
    uniforms.tide.value=(water-low)/(high-low)
    for(const [i,book] of [m.L,m.R].entries())
      (i?uniforms.b:uniforms.a).value.set(book.x,book.z,book.a,book.y+stage.books[i].lift)
    const island=m.island
    if(island)uniforms.isle.value.set(island.x,island.z,island.r,0)
    else uniforms.isle.value.set(0,0,-10,0)
    const [,l,,r]=land.ridge
    uniforms.ridge.value=stage.bridge
    uniforms.cliffs.value.set(l.x-.23,l.z,r.x+.23,r.z)
  }
}
