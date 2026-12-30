import * as T from 'three'
import {group,box,ball,tube,batch,shape} from '../art.js'

// The 1.745-unit rig stands about a quarter as tall as the waterfront houses.
export const ROBOT_SCALE = 0.44

// A single enamel cabin on two articulated boots. The preview shares the
// silhouette and leg anchors but skips details that vanish at ghost scale.
export function biped(parent,preview=false){
  const base=group(parent),body=group(base,0,.2,0),head=group(body,0,.8,0)
  const gold='#ffaf19',orange='#ec6419',rubber='#20394b',ivory='#fff5d9'
  const cabin=group(head)
  box(cabin,0,0,0,1.15,.9,.93,gold,.285)
  const feet=[],eyes=[],legs=[]
  for(const side of [-1,1]){
    const foot=group(base,side*.286,.225,0)
    box(foot,0,-.043,.045,.48,.295,.592,gold,.135)
    if(!preview){
      box(foot,0,-.16,.04,.492,.13,.612,rubber,.06)
      box(foot,0,-.10,.05,.491,.055,.60,ivory,.026)
      tube(foot,0,.08,0,.147,.166,.122,orange,16)
      tube(foot,0,.15,0,.128,.138,.05,ivory,16)
      box(foot,0,.072,.202,.203,.052,.106,ivory,.024)
      batch(foot)
    }
    feet.push(foot)
    legs.push(tube(base,0,0,0,.102,.091,1,rubber,12))
  }
  // Telescopic legs stay attached during turns, take-off and deep crouches.
  const hip=new T.Vector3(),ankle=new T.Vector3(),up=new T.Vector3(0,1,0)
  function connect(){
    legs.forEach((leg,i)=>{
      hip.set(i?.245:-.245,-.345,0).applyQuaternion(head.quaternion)
        .add(head.position).applyQuaternion(body.quaternion).add(body.position)
      ankle.set(0,.048,0).applyQuaternion(feet[i].quaternion).add(feet[i].position)
      leg.position.lerpVectors(ankle,hip,.5)
      hip.sub(ankle)
      leg.scale.y=hip.length()
      leg.quaternion.setFromUnitVectors(up,hip.normalize())
    })
  }
  connect()
  if(preview){
    return {base,move(time,walk,yaw,jumping,failed){
      const step=Math.sin(time*11)*walk
      base.rotation.y=yaw
      body.rotation.z=.12*step+(failed?.52:0)
      body.rotation.x=jumping?-.18:.08*walk
      feet.forEach((foot,i)=>{
        const side=i?1:-1
        foot.position.z=side*(.21*step+(jumping?.19:0))
        foot.position.y=.225+(jumping?.135:.14*Math.max(0,side*Math.cos(time*11))*walk)
        foot.rotation.x=jumping?-.51*side:.28*side*step
      })
      connect()
    }}
  }
  // Raised gasket, inset display and white crown stripe.
  box(cabin,0,.002,.251,1.085,.809,.525,ivory,.24)
  box(cabin,0,.005,.306,1.008,.74,.49,rubber,.22)
  box(cabin,0,.01,.347,.965,.704,.45,'#0a2034',.214)
  box(cabin,0,.448,-.018,.242,.012,.416,ivory,.006)
  box(cabin,0,0,-.427,.7,.502,.172,orange,.08)
  box(cabin,0,.015,-.49,.56,.353,.093,rubber,.043)
  for(const side of [-1,1]){
    for(const [x,r,len,c] of [[.558,.218,.063,orange],[.595,.169,.047,ivory],[.625,.105,.035,rubber],[.646,.055,.016,'#64c8c2']])
      tube(cabin,side*x,0,0,r,r,len,c,24).rotation.z=Math.PI/2
    for(let j=0;j<3;j++)
      box(cabin,side*(.235+j*.068),.446,-.05,.031,.018,.163,orange,.008)
  }
  tube(cabin,0,.474,-.1,.098,.115,.078,rubber,16)
  tube(cabin,0,.552,-.1,.023,.028,.123,ivory)
  batch(cabin)
  const beacon=ball(head,0,.652,-.1,.093,'#ffce39',true)
  const cell=box(head,0,.015,-.544,.407,.103,.023,'#69fff6',.011,true)
  for(const sign of [-1,1])
    eyes.push(box(head,.19*sign,.072,.576,.112,.244,.048,'#69fffa',.05,true))
  const arc=new T.CatmullRomCurve3([new T.Vector3(-.072,0,0),new T.Vector3(0,-.041,0),new T.Vector3(.072,0,0)])
  const mouth=shape(head,new T.TubeGeometry(arc,10,.016,6),'#69fffa',0,-.087,.58,true)
  return {base,parts:{body,head,eyes,mouth,feet,legs,beacon,cell},connect}
}
