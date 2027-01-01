import {resolve} from 'node:path'
// Gizmo's 0.3.4 core deep imports are confined to gizmo.js, so an upgrade
// cannot silently replace the headless runtime with the full editor.
export const alias={
  gizmo:resolve('node_modules/@gizmo3d/engine/dist/src'),
  'three/addons/misc/Timer.js':resolve('node_modules/three/build/three.module.js'),
  'three/addons':resolve('node_modules/three/examples/jsm'),
  'three/examples':resolve('node_modules/three/examples'),
  three:resolve('node_modules/three/build/three.module.js')
}
