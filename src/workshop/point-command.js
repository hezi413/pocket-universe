import {forms} from './projection.js'
import {editCommand,retargetSource} from './edits.js'

const shapes=new Map(Object.entries(forms).filter(([key])=>!['book','mesa','ridge','atoll','bridge','sculpt'].includes(key)).map(([key,name])=>[name,key]))
for(const [name,key] of Object.entries({灯塔:'beacon',水塔:'spire',花园:'garden',风车:'mill',城堡:'citadel'}))shapes.set(name,key)

// Restrict only short, unambiguous follow-ups. Named targets and compound
// instructions still go through the full world command parser.
export function pointCommand(text,world){
  const q=text.replace(/\s+/g,'').replace(/[。！!]+$/,'')
  const match=q.match(/^(?:请|帮我)?(?:(?:把|将|让)?(这个物件|这个东西|这个|它|选中的物件|选中的这个))?[,，]?(?:再)?(.+)$/)
  if(!match)return
  const [,reference,change]=match
  const target=world.find(o=>o.type==='prop'&&o.selected)
  const shape=change.match(/^(?:变成|改成|换成|变为|改为)(?:一[个座片])?(.+)$/)
  const form=shape&&shapes.get(shape[1])
  const edit=/^(?:(?:变成|改成|换成|改为|换为|涂成|染成|变为).{1,3}色|(?:变|更)?[高矮大小](?:一点|一些|点)?|放大|缩小|恢复原样)$/.test(change)
  if(!form&&!edit)return
  if(!target)return reference||form?{op:'selectFirst'}:undefined
  if(form)return {op:'reshape',target:target.id,form}
  const action=editCommand(change.replace(/^(换为|涂成|染成|变为)/,'改成'),[target])
  if(action?.op==='edit')return action
}

export function reshape(program,sources,id,form){
  const index=sources.findIndex(o=>o.type==='prop'&&o.id===id)
  if(index<0||!shapes.has(forms[form]))throw Error('请先选中映射中的可编辑物件')
  const next=structuredClone(program)
  retargetSource(next,sources[index],null)
  next.objects[index]=[...next.objects[index].slice(0,9),form,forms[form]]
  delete next.story
  return next
}
