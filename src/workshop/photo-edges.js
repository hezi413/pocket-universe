// A vision model sometimes returns 0° for every real object. Only revise a
// fresh observation when two parallel, contrasting edges agree with its box.
const flat=new Set(['book','tissue','keyboard','calculator','phone','eraser','box','pen','tube'])
const thin=new Set(['pen','tube'])

function edgeAngle([kind,,l,t,r,b,angle],{width,height,data}){
  if(!flat.has(kind))return
  const w=(r-l)*width/1000,h=(b-t)*height/1000,portrait=h>w
  if(angle!==0&&!(thin.has(kind)&&h>1.6*w&&Math.abs(angle)<30))return
  const long=Math.max(w,h),short=Math.min(w,h)
  if(long<42||short<12||long>1300)return
  // Sample across the middle of the long side. Each scan line votes for
  // edges in both halves. Thin horizontal grain or a single shadow should
  // not rotate a whole building. Exchange x/y for portrait objects.
  const cx=(l+r)*width/2000,cy=(t+b)*height/2000
  const rows=Math.ceil(short*.55),stride=2*rows+1
  const cols=41,step=.67*long/(cols-1)
  const edges=new Float32Array(cols*stride)
  for(let i=0;i<cols;i++){
    const u=(i-(cols-1)/2)*step
    for(let j=-rows;j<=rows;j++){
      const x=Math.round(cx+(portrait?j:u)),y=Math.round(cy+(portrait?u:j))
      if(x<2||x>=width-2||y<2||y>=height-2)continue
      const k=(x+y*width)*4,off=portrait?4:4*width
      let contrast=0
      for(let c=k;c<k+3;c++)contrast=Math.max(contrast,Math.abs(data[c+off]-data[c-off]))
      edges[i*stride+j+rows]=Math.min(1,Math.max(0,(contrast-18)/46))
    }
  }
  let best=0,level=0,tilt
  const line=new Float32Array(stride)
  for(let a=-43;a<=43;a++){
    const radians=a*Math.PI/180,slope=Math.tan(radians)
    if(Math.abs(slope)*long>short*1.05)continue
    line.fill(0)
    for(let i=0;i<cols;i++){
      const shift=Math.round(slope*(i-(cols-1)/2)*step)
      for(let j=Math.max(0,-shift);j<Math.min(stride,stride-shift);j++)
        line[j]+=edges[i*stride+j+shift]
    }
    // For a rotated rectangle, H = W*|tan(a)| + interceptGap*cos(2a).
    // Allow for perspective, a visible front face and imperfect detections.
    const factor=Math.cos(2*radians)
    const votes=side=>{
      let max=0
      for(let j=Math.max(2,Math.round(.09*short));j<=rows;j++){
        const error=Math.abs(long*Math.abs(slope)+2*j*factor-short)/short
        if(error>.39)continue
        max=Math.max(max,line[rows+side*j]*(1-error*.7))
      }
      return max/cols
    }
    const left=votes(-1),right=votes(1)
    const score=Math.min(left,right)*.68+Math.max(left,right)*.32
    if(a===0)level=score
    if(Math.min(left,right)>.29&&score>best){best=score;tilt=a}
  }
  if(best<.48||best<level+.13||Math.abs(tilt)<2&&!portrait)return
  return portrait?(tilt<0?-90:90)-tilt:tilt
}

export function alignEdges(objects,pixels){
  return objects.map(row=>{
    const angle=edgeAngle(row,pixels)
    if(angle===undefined)return row
    const updated=row.slice()
    updated[6]=angle
    return updated
  })
}
