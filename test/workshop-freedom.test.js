import test from 'node:test'
import assert from 'node:assert/strict'
import {compile,validateCommand} from '../src/workshop/program.js'
import {command} from '../src/workshop/commands.js'
import {artDirection,direct,themeFrom} from '../src/workshop/direction.js'
import {partsOf,revise,reviseMany,retargetSource} from '../src/workshop/edits.js'
import {triggered} from '../src/workshop/reactions.js'
import {formCode} from '../server/desk-prompt.mjs'
import ember from '../examples/workshop/ember.json' with {type:'json'}

const copy=()=>structuredClone(ember.program)
const find=(spec,kind)=>spec.props.find(o=>o.sourceKind===kind)
const brief=s=>s.props.map(p=>({...p,selected:p.sourceKind==='keyboard',selectedPart:p.sourceKind==='keyboard'?'flower':undefined}))
const roundTrip=p=>compile(JSON.parse(JSON.stringify(p)),ember.seed)
test('compound edits address both the stem and the buildings, or change nothing',()=>{
  const p=copy(),s=roundTrip(p),k=find(s,'keyboard'),items=brief(s),original=JSON.stringify(p)
  assert.ok(partsOf(k).includes('houses'))
  for(const q of ['把花变高，房子也变高','把花和房子都变高','把键盘上的花变高，旁边房子也变高',
    '让花变高再让房子变高','把花变高 房子也变高','把花和房子同时变高']){
    const plan=validateCommand(command(q,items),items)
    assert.equal(plan.op,'plan',q)
    assert.deepEqual(plan.steps.map(c=>[c.target,c.part,c.height,c.factor]),[[k.id,'flower',1.65,undefined],[k.id,'houses',1.65,undefined]])
    const r=reviseMany(p,s,plan.steps)
    assert.deepEqual([...r.targets],[k])
    const copy=find(roundTrip(r.program),'keyboard')
    assert.equal(copy.edits.houses.height,1.65)
    assert.equal(copy.edits.flower.height,1.65)
    assert.equal(copy.edits.flower.scale,k.edits?.flower?.scale??1)
    assert.equal(copy.w,k.w)
    assert.throws(()=>reviseMany(p,s,[plan.steps[0],{...plan.steps[1],part:'typo'}]),/部件/)
    assert.equal(k.edits?.houses,undefined)
    assert.equal(JSON.stringify(p),original)
  }
})
test('explicit mood, photo roles and requested weather survive conflicting model defaults',()=>{
  const p=copy(),boxes=p.objects.map(o=>o.slice(0,9))
  p.theme='sakura';p.rain=true
  const kb=p.objects.find(o=>o[0]==='keyboard')
  kb[9]='mill'
  p.when.push([kb[10],'rain'])
  direct(p,'我想要一个末日的世界，不要下雨。把白色键盘变成一座长着巨大蓝色花朵的花园')
  assert.deepEqual(p.objects.map(o=>o.slice(0,9)),boxes)
  const s=roundTrip(p),o=find(s,'keyboard')
  assert.equal(s.theme,'ash')
  assert.equal(s.rain,false)
  assert.equal(o.form,'garden')
  assert.equal(o.edits.flower.color,'#2187ff')
  assert.ok(o.edits.flower.scale>1)
  assert.equal(s.when[o.id],'rain')
  assert.ok(s.missions.some(m=>m.to===o.id&&m.kind==='grow'))
  assert.equal(themeFrom('不要末日，换成深海世界').theme,'abyss')
  assert.equal(themeFrom('我想要霓虹都市').theme,'neon')
  assert.equal(formCode('district'),'citadel')
  assert.throws(()=>formCode('eval()'))
})
test('conditional instructions do not also install permanent weather or scaling',()=>{
  const p=direct(copy(),'下雨时白色键盘上的花变大')
  assert.equal(p.edits,undefined)
  assert.equal(p.rain,undefined)
  assert.equal(artDirection({theme:'custom',palette:['url(foo)']}).theme,'forest')
  const palette=['#fff0ff','#bb0033','#fdd434','#ebebeb','#55afaf']
  assert.deepEqual(artDirection({theme:'custom',palette}),{theme:'custom',palette})
})
test('a player can override individual colors while retaining world style and layout',()=>{
  const p=direct(copy(),'一个末日世界，夜晚，天空灰色，地面深棕色，海水暗红色。让机器人小一点')
  const s=roundTrip(p)
  assert.equal(s.theme,'ash')
  assert.equal(s.palette[1],'#8993ae')
  assert.equal(s.palette[3],'#82242e')
  assert.ok(s.actorScale<.66)
  const c=command('天顶#221133，地面改成深紫色',brief(s))
  const altered=roundTrip(revise(p,s,c).program)
  assert.deepEqual(altered.palette,['#221133','#8993ae','#4f2f7c','#82242e','#ffc452'])
  assert.deepEqual(altered.projection,s.projection)
  assert.equal(roundTrip(revise(p,s,command('切换到深海世界',s.props)).program).palette[1],'#058da3')
  assert.throws(()=>validateCommand({op:'tint',tints:{1:'url(script)'}},s.props))
  assert.throws(()=>validateCommand({op:'tint',tints:{6:'#000000'}},s.props))
  assert.equal(command('白色键盘上的花改成天蓝色',brief(s)).op,'edit')
  assert.equal(command('点击计算器时下雨',brief(s)).target,find(s,'calculator').id)
  assert.deepEqual(roundTrip(direct(copy(),'只要自由探索，不要任务')).missions,[])
})
test('a selected flower can grow, shrink, recolor, reset and survive a save without moving anything',()=>{
  let program=copy()
  const original=roundTrip(program)
  const act=q=>{
    const s=roundTrip(program),c=command(q,brief(s))
    assert.equal(c.op,'edit')
    validateCommand(c,s.props)
    program=revise(program,s,c).program
    const next=roundTrip(program)
    assert.deepEqual(next.projection,original.projection)
    assert.deepEqual(next.links,original.links)
    return find(next,'keyboard').edits?.flower
  }
  const edit=act('白色键盘上那朵花变的更大')
  assert.equal(edit.scale,1.62)
  assert.equal(act('再大一点').scale,1.62*1.24)
  assert.equal(act('把它改成蓝色').color,'#2187ff')
  assert.equal(act('缩小一半').scale,1.62*1.24/2)
  assert.equal(act('还原花朵'),undefined)
  const items=brief(original)
  assert.equal(command('把显示器上的旗子变红',items).part,'flag')
  assert.equal(command('让风叶转得更快',original.props).speed,2)
  assert.equal(command('不要放大花朵',items).op,'none')
  assert.equal(command('切换到赛博朋克世界',items).theme,'neon')
  assert.equal(command('撤销',items).op,'undo')
  assert.equal(command('进入最后的避难城',items).op,'enter')
})
test('weather, switch and proximity rules use real names and turn off when the condition ends',()=>{
  let program=copy()
  for(const [q,on,mode] of [
    ['下雨的时候，白色键盘上的花变大','rain','grow'],
    ['点击计算器时让白色键盘的花旋转','active','spin'],
    ['靠近水瓶时让白色键盘上的花发光','near','glow']
  ]){
    const s=roundTrip(program)
    const c=command(q,s.props)
    assert.deepEqual([c.op,c.on,c.mode],['react',on,mode])
    program=revise(program,s,c).program
  }
  const s=roundTrip(program),o=find(s,'keyboard')
  const state={active:new Set(),actor:{x:100,z:100},rain:false}
  assert.equal(o.reactions.length,3)
  for(const r of o.reactions)assert.ok(!triggered(r,state))
  state.active.add(find(s,'calculator').id)
  state.actor=find(s,'bottle')
  state.rain=true
  for(const r of o.reactions)assert.ok(triggered(r,state))
  const clear=command('清除部件联动',brief(s))
  const next=roundTrip(revise(program,s,clear).program)
  assert.equal(find(next,'keyboard').reactions,undefined)
  assert.equal(find(next,'speaker').reactions.length,1)
})
test('custom additions are bounded data, not executable scene changes',()=>{
  const p=copy(),s=roundTrip(p),o=find(s,'keyboard')
  const base={op:'edit',target:o.id,part:'flower'}
  for(const c of [{part:'constructor',factor:2},{factor:Infinity},{color:'url(file)'},{factor:-1},{speed:-.1},
    {op:'decorate',form:'sculpt',parts:[['script','alert(0)']]},{op:'enter',target:find(s,'figure').id},{op:'react',on:'active',mode:'float',source:'ghost'}])
    assert.throws(()=>validateCommand({...base,...c},s.props))
  const extra=revise(p,s,{op:'decorate',target:o.id,form:'sculpt',parts:[
    ['ball',0,1,0,.6,.6,.6,'#0a1a5c','still',1],['ring',0,1,0,1.2,.04,1.2,'#76cffa','spin',1]
  ]})
  const edited=find(roundTrip(extra.program),'keyboard')
  assert.ok(partsOf(edited).includes('extra'))
  assert.equal(edited.extra.parts.length,2)
  assert.equal(edited.extra.parts[1].motion,'spin')
})
test('generated components can be called by label and receive reversible effects',()=>{
  let program=copy()
  let spec=roundTrip(program)
  const o=find(spec,'keyboard')
  program=revise(program,spec,{op:'decorate',target:o.id,form:'sculpt',parts:[
    ['ball',0,.5,0,.6,.6,.6,'#2266cc','still',1,'行星体'],
    ['ring',0,.5,0,1,.05,1,'#4488ee','spin',1,'内环'],
    ['ring',0,.5,0,1.4,.05,1.4,'#5599ff','spin',1,'外环']
  ]}).program
  for(const [q,part] of [['把外环变成金色','add2'],['下雨时让内环发光','add1'],['让行星体浮起来','add0'],['下雨时让花朵发光','flower']]){
    spec=roundTrip(program)
    const c=command(q,brief(spec))
    assert.equal(c.part,part,q)
    program=revise(program,spec,c).program
  }
  const edited=find(roundTrip(program),'keyboard')
  assert.equal(edited.extra.parts[2].label,'外环')
  assert.equal(edited.edits.add2.color,'#ffc531')
  assert.deepEqual(edited.reactions.map(r=>r.mode),['grow','glow','float','glow'])
  assert.equal(command('机器人再小一点',brief(spec)).op,'resize')
  assert.equal(command('让机器人把花朵变大',brief(spec)).part,'flower')
  assert.throws(()=>validateCommand({op:'resize',factor:-4},spec.props))
})

test('an accessory takes its own color and shape, and replacing it retires only its own rules',()=>{
  let p=copy(),s=roundTrip(p)
  const kb=find(s,'keyboard')
  const c=command('在白色键盘的花园上加一座深蓝色风车',s.props)
  assert.equal(c.target,kb.id)
  assert.equal(c.form,'mill')
  assert.equal(c.color,'#293ca3')
  assert.equal(command('在白色键盘的花园上加一颗特别大的三环行星',s.props),null)
  assert.equal(command('把键盘上的花改得特别大',s.props).part,'flower')
  p=revise(p,s,c).program
  s=roundTrip(p)
  p=revise(p,s,command('把白色键盘上的风车挪到左边',s.props)).program
  s=roundTrip(p)
  assert.equal(find(s,'keyboard').extra.anchor,'left')
  assert.equal(find(s,'keyboard').extra.color,c.color)
  assert.throws(()=>validateCommand({...c,anchor:'outside'},s.props))
  assert.throws(()=>validateCommand({...c,target:find(s,'bottle').id,anchor:'left'},s.props))
  p=revise(p,s,command('下雨时让键盘的装饰浮起来',s.props)).program
  s=roundTrip(p)
  assert.equal(find(s,'keyboard').reactions.length,2)
  p=revise(p,s,command('移除键盘上的风车',s.props)).program
  const o=find(roundTrip(p),'keyboard')
  assert.equal(o.extra,undefined)
  assert.deepEqual(o.reactions.map(r=>r.part),['flower'])
})
test('correcting the name of a photo keeps edits while deleting the object forgets its rules',()=>{
  let p=copy(),s=roundTrip(p)
  const kb=find(s,'keyboard')
  p=revise(p,s,command('白色键盘上那朵花变的更大',s.props)).program
  p.when.push([kb.sourceName,'rain'])
  p.missions[0][1]=kb.sourceName
  p.reactions.push(['near',kb.sourceName,'@player','body','dash'])
  retargetSource(p,kb,'米色小键盘')
  p.objects.find(o=>o[0]==='keyboard')[1]='米色小键盘'
  s=roundTrip(p)
  const renamed=find(s,'keyboard')
  assert.equal(renamed.edits.flower.scale,1.62)
  assert.equal(s.when[renamed.id],'rain')
  assert.equal(s.missions[0].to,renamed.id)
  assert.equal(s.playerRules.at(-1).source.id,renamed.id)
  retargetSource(p,renamed,null)
  assert.equal(p.edits.length,0)
  assert.equal(p.reactions.length,4)
  assert.equal(p.missions.length,2)
  assert.equal(p.when.length,2)
})
