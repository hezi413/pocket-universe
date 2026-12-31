import test from 'node:test'
import assert from 'node:assert/strict'
import {pointCommand,reshape} from '../src/workshop/point-command.js'
import {compile} from '../src/workshop/program.js'
import ember from '../examples/workshop/ember.json' with {type:'json'}

test('指代和简短追问锁定当前部件，明确点名或否定时交回原解析器',()=>{
  const world=[{id:'a',name:'蓝色',type:'prop'},{id:'b',type:'prop',selected:true,selectedPart:'core'}]
  for(const q of ['把它改成蓝色','换成蓝色','再高一点','把这个变成一座火山。'])
    assert.equal(pointCommand(q,world).target,'b')
  assert.equal(pointCommand('再高一点',world).height,1.25)
  assert.equal(pointCommand('把这个变成火山',[]).op,'selectFirst')
  for(const q of ['把水杯改成红色','不要把它变成火山','把这个变成火山然后下雨'])
    assert.equal(pointCommand(q,world),undefined)
})

test('变换造型保留实物定位，原世界不变，重新编译后可继续操作同一物件',()=>{
  const {program,seed}=ember
  const {sources}=compile(program,seed).projection
  const copy=structuredClone(program)
  const i=sources.findIndex(o=>o.type==='prop'&&o.form!=='volcano')
  const next=reshape(program,sources,sources[i].id,'volcano')
  assert.deepEqual(program,copy)
  assert.equal(next.game,undefined)
  assert.deepEqual(next.objects[i].slice(0,9),program.objects[i].slice(0,9))
  const changed=compile(next,seed).projection.sources[i]
  assert.equal(changed.sourceName,sources[i].sourceName)
  assert.equal(changed.form,'volcano')
})
