import {position,waterAt} from './sim.js'
import {clamp} from './map.js'

export const endTime=route=>route.riskTime??route.cost

export function forecastAt(route,time){
  let t=clamp(time,0,endTime(route))
  for(const leg of route.legs){
    if(t<=leg.duration||leg===route.legs.at(-1)){
      const failed=!!route.risk&&time>=endTime(route)
      const point=failed?route.risk:position(leg,t)
      return {point,leg,failed,done:time>=endTime(route)}
    }
    t-=leg.duration
  }
}

// All paths share a plan-relative time. A replay may show past movement,
// but the overlay must never show the real water moving backwards.
export function forecastClock(s,routes,seconds){
  const duration=Math.max(...routes.map(endTime),.01)
  const period=clamp(duration*.55,2.8,6.6)
  const phase=seconds%(period+1)
  const time=Math.min(1,phase/period)*duration
  const ahead=Math.max(0,time-(s.clock-s.plan.start))
  return {time,ahead,hold:Math.max(0,phase-period),level:waterAt(s,ahead),speed:duration/period,
    alpha:clamp((period+1-phase)/.44,0,1)}
}
