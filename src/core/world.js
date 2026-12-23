// Positions are in scene units. Angles increase from +x towards +z.
export function sampleLayout(){
  return {g:12,objects:[
    {id:'book-1',type:'book',x:-4.2,z:0,a:.085},
    {id:'book-2',type:'book',x:4.2,z:0,a:-.085}
  ]}
}

// Keep source observations independent from the mutable state of a simulation.
export function worldFromLayout({objects,g=12}){
  if(!Array.isArray(objects)||!Number.isFinite(g)||g<=0)throw new TypeError('Invalid scene or gravity')
  const pose=({x,z,a=0})=>{
    if(![x,z,a].every(Number.isFinite))throw new TypeError('Invalid object pose')
    return {x,z,a}
  }
  const books=objects.filter(o=>o.type==='book').map(pose).sort((a,b)=>a.x-b.x)
  const pens=objects.filter(o=>o.type==='pencil')
  if(books.length!==2||books[0].x===books[1].x||pens.length>1)throw new RangeError('Expected two distinct banks and at most one pencil')
  return {left:books[0],right:books[1],pen:pens.length?pose(pens[0]):null,g}
}

export const initial=()=>worldFromLayout(sampleLayout())
