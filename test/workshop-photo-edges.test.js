import test from 'node:test'
import assert from 'node:assert/strict'
import {alignEdges} from '../src/workshop/photo-edges.js'

// Known parallel edges with either sign and no platform image dependencies.
function fixture(degrees,contrast=200,oneSide=false){
  const theta=degrees*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta)
  const width=200,height=160,data=new Uint8ClampedArray(width*height*4)
  const w=120,h=42
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=i-width/2,y=j-height/2
    const u=x*c+y*s,v=y*c-x*s
    if(Math.abs(u)<w/2&&v<h/2&&(oneSide||v>-h/2))data[(j*width+i)*4]=contrast
  }
  const dx=500*(w*Math.abs(c)+h*Math.abs(s))/width
  const dy=500*(w*Math.abs(s)+h*Math.abs(c))/height
  const row=['tissue','纸巾包',500-dx,500-dy,500+dx,500+dy,0,'#ffffff','#ff00ff','mesa','云谷']
  return {row,pixels:{width,height,data}}
}

test('two strong borders can recover a flattened model angle in either orientation',()=>{
  for(const degrees of [-72,-20,3,19,66]){
    const {row,pixels}=fixture(degrees)
    const [observed]=alignEdges([Object.freeze(row)],pixels)
    assert.ok(Math.abs(observed[6]-degrees)<=1,[degrees,observed[6]].join(' vs '))
    assert.deepEqual([...observed.slice(0,6),0,...observed.slice(7)],row)
  }
})

test('a single border, faint grain, upright objects, and existing angles stay unchanged',()=>{
  for(const sample of [fixture(20,200,true),fixture(20,12),fixture(0)]){
    assert.equal(alignEdges([sample.row],sample.pixels)[0],sample.row)
  }
  const {row,pixels}=fixture(22)
  const standing=['bottle',...row.slice(1)]
  row[6]=13
  const result=alignEdges([standing,row],pixels)
  assert.equal(result[0],standing)
  assert.equal(result[1],row)
})
