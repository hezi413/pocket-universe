// A cutaway chamber is a second (small) physics world. Its puzzle state belongs
// to the building, so exiting early and coming back does not reset the dials.
import {canEnter} from './adventure.js'
import {bindGame} from './game.js'

const names={citadel:'王城动力厅',shrine:'神殿星室',beacon:'灯塔透镜室',forge:'熔炉机房',observatory:'星图室',
  spire:'水轮控制室',mill:'风能机房',house:'阁楼',tower:'塔顶机房',lighthouse:'灯室',windmill:'磨坊'}
function prisms(spec,o,previous){
  const state=previous?{...previous,turns:[...previous.turns]}:{
    turns:[1,2,3].map((v,i)=>1+(Math.abs(spec.seed+v*31+Math.round(o.x*5+o.z*2)+i*7)%3)),
    solved:false
  }
  const props=[[-3,0,'左棱镜'],[0,-2.18,'中棱镜'],[3,0,'右棱镜'],[0,0,'能量核心']].map(([x,z,name],i)=>({
    id:'station'+i,name,x,z,type:'prop',kind:'station',station:i===3?'hub':'lens',index:i,r:i===3?.8:.53,h:i===3?1.9:1.1,
    color:['#53dcfa','#ffba55','#ee94ff','#acffed'][i]
  }))
  const room={state,name:names[o.form||o.kind],building:o.id,paint:o.color,accent:o.accent,
    get lit(){return state.turns.filter(v=>v%4===0).length},
    turn(p,say){
      if(state.solved)return say('核心充能完毕，可以回到地面了')
      if(p.station==='hub'){
        if(room.lit<3)return say('光路还没接通 · '+room.lit+' / 3')
        state.solved=true
        say('核心已启动，出门获得一次防护')
        return
      }
      if(!(state.turns[p.index]%4))return say(p.name+'已锁定')
      state.turns[p.index]++
      if(room.lit===3)say('三束光已汇合 · 去启动能量核心')
      else say(p.name+(state.turns[p.index]%4?'已转动四分之一圈':'已对准核心！'))
    }
  }
  return {room,props,story:'转动三座棱镜，把光束对准中央的能量核心。'}
}

// Start from all nine lamps lit and apply three reversible crosses. The
// remaining parity mask always describes a solution, even after going outside.
function greenhouse(spec,o,previous){
  const props=Array.from({length:9},(_,i)=>({
    id:'key'+i,name:['左后','后排','右后','左侧','中央','右侧','左前','前排','右前'][i]+'花键',
    x:(i%3-1)*2.15,z:(Math.floor(i/3)-1)*1.79,
    type:'prop',kind:'station',station:'key',sensor:true,index:i,box:true,w:1.94,d:1.59,h:.08,r:.75
  }))
  const state=previous?{...previous}:{lights:511,pending:0,solved:false}
  function flip(index){
    state.pending^=1<<index
    const p=props[index]
    for(const q of props)if(Math.abs(q.x-p.x)+Math.abs(q.z-p.z)<2.2)state.lights^=1<<q.index
  }
  if(!previous){
    const k=(spec.seed+Math.round(Math.abs(o.x*23)))%9
    for(const i of [0,2,5])flip((k+i)%9)
  }
  const room={state,name:'花键温室',building:o.id,plant:o,
    get lit(){return props.filter(p=>state.lights&(1<<p.index)).length},
    get suggestion(){return props.find(p=>state.pending&(1<<p.index))?.name},
    turn(p,say){
      if(state.solved)return say('温室里的花都开了！')
      flip(p.index)
      state.solved=state.lights===511
      say(state.solved?'花键全亮 · 获得弹跳花粉':p.name+' · 已点亮 '+room.lit+' / 9')
    }
  }
  return {room,props,story:'按下一个花键会切换自身和上下左右的灯光。点亮九格，让温室开花。'}
}

export function chamber(spec,o,previous,session){
  if(!canEnter(o))throw Error('这里没有可以进入的房间')
  const custom=spec.game?.room?.host===o.id?spec.game.room:null
  const garden=!custom&&o.form==='garden'
  const {room,props,story}=custom?{
    room:{custom:true,state:{},name:custom.title,paint:custom.paint,frieze:custom.frieze,building:o.id},
    props:custom.props,story:session?.hint||spec.game.hint
  }:garden?greenhouse(spec,o,previous):prisms(spec,o,previous)
  // Paths and physics use the same open floor between planters and pipes.
  // The room artwork itself stays anchored to the building's origin.
  const rx=garden?3.54:4.76,back=garden?-2.83:-3.2,front=3.6
  const interior={title:o.name+' · '+room.name,story,room,
    theme:spec.theme,palette:spec.palette,seed:spec.seed,avatar:spec.avatar,actorScale:.81,colors:spec.colors,
    lands:[{type:'land',id:'floor',name:'大厅',x:0,z:0,rx,rz:(front-back)/2,outline:[[-rx,back],[rx,back],[rx,front],[-rx,front]]}],
    props,links:[],when:{},missions:[],spawn:{x:0,z:garden?3.04:2.52},water:-1.35}
  if(custom){
    bindGame(interior,spec.game)
    interior.session=session
  }
  return interior
}
