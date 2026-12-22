// Fixed overhead camera. Each calibrated book is a rectangle in image space.
// Require a single continuous, slender colour component and two supported ends.
export function hue(r,g,b){
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo
  if(d<42||d<hi*.33||hi<69)return -1
  return ((hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)+6)%6*60
}
export function matches(r,g,b,target){
  const h=hue(r,g,b)
  if(h<0)return false
  const diff=Math.abs(h-target)
  return Math.min(diff,360-diff)<19
}
export function detect(pixels,w,h,books,target){
  const empty={seen:false}
  if(books.length!==2||target==null)return {seen:null}
  const mask=new Uint8Array(w*h),queue=new Int32Array(w*h)
  const [l,r]=books
  const gap=r.x-l.x-l.w
  if(gap<8)return empty
  for(let i=0;i<mask.length;i++){
    let j=i*4
    if(matches(pixels[j],pixels[j+1],pixels[j+2],target))mask[i]=1
  }
  const inside=({x,y,w,h},a,b)=>a>=x+2&&a<=x+w-2&&b>=y+2&&b<=y+h-2
  let best=empty,len=0
  for(let idx=0;idx<mask.length;idx++){
    if(!mask[idx])continue
    let n=1,x0=w,x1=0,sx=0,sy=0,sxx=0,sxy=0,syy=0
    queue[0]=idx;mask[idx]=0
    for(let k=0;k<n;k++){
      const i=queue[k],x=i%w,y=Math.floor(i/w)
      sx+=x;sy+=y;sxx+=x*x;sxy+=x*y;syy+=y*y
      x0=Math.min(x0,x);x1=Math.max(x1,x)
      for(let a=Math.max(0,y-1);a<=Math.min(h-1,y+1);a++){
        for(let b=Math.max(0,x-1);b<=Math.min(w-1,x+1);b++){
          const j=a*w+b
          if(mask[j]){mask[j]=0;queue[n++]=j}
        }
      }
    }
    const dx=x1-x0
    if(dx<Math.max(len,22)||n<dx*1.45||n>dx*dx*.23)continue
    const xx=sxx-sx*sx/n,xy=sxy-sx*sy/n,m=xy/xx,c=(sy-m*sx)/n
    const err=Math.sqrt(Math.max(0,(syy-sy*sy/n-m*xy)/n))
    if(Math.abs(m)>.85||err>dx*.063)continue
    const y0=m*x0+c,y1=m*x1+c
    const seen=inside(l,x0,y0)&&inside(r,x1,y1)
    best={seen,x0,y0,x1,y1};len=dx
    if(seen)return best
  }
  return best
}
