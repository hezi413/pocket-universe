import {local,clamp,low,high,mix,dist} from './map.js'

export const deckHeight = .34
export const otherBank = bank => bank === 'L' ? 'R' : 'L'

// The berth sits in the channel in front of the pencil. Rotated photo maps
// need the same clearance between the hull and the book edge.
export function berth(map, bank) {
  const sign = bank === 'L' ? 1 : -1
  const shore = local(map[bank], sign * 2.26, 1.24)
  const dock = local(map[bank], sign * 2.54, 1.62)
  return {shore, x:dock.x + sign * .94, z:dock.z + .3}
}

export function crossing(s, bank, startTime) {
  const from = berth(s.map, bank)
  const to = berth(s.map, otherBank(bank))
  const travel = dist(from, to) / s.map.boat.speed
  let time = startTime
  function segment(kind, a, b, duration) {
    const water = clamp(s.water + s.rate * time, low, high)
    const leg = {kind, a, b, duration, water, rate:s.rate, len:dist(a,b)}
    time += duration
    return leg
  }
  return [
    segment('board', from.shore, from, .68),
    segment('sail', from, to, travel),
    segment('land', to, to.shore, .73)
  ]
}

export function ferryPosition(leg, time, level) {
  const k = clamp(time / leg.duration, 0, 1)
  const deck = (level ?? clamp(leg.water + leg.rate * time, low, high)) + deckHeight
  if (leg.kind === 'sail') return {x:leg.a.x+(leg.b.x-leg.a.x)*k, z:leg.a.z+(leg.b.z-leg.a.z)*k, y:deck}
  if (leg.kind === 'land' && k === 1) return {...leg.b}
  const a = leg.kind === 'board' ? leg.a : {...leg.a, y:deck}
  const b = leg.kind === 'land' ? leg.b : {...leg.b, y:deck}
  const p = mix(a, b, k)
  p.y += .48 * Math.sin(Math.PI*k)
  return p
}
