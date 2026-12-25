import { MeshLambertMaterial } from 'three'

// How much warm lamplight each large surface catches. Metal only reflects.
const CATCH = { Cream: 0.42, WallTile: 0.4, Navy: 0.7, Seat: 0.5, Floor: 0.9, Tile: 0.75, Yellow: 0.5, Grey: 0.3, Console: 0.5 }

// Where the light sits along the train: centre, reach, and the strength of the driver's cabin lamp.
const GLOW = { PlatformA: [0, 3.4, 0], PlatformB: [-8.9, 2.3, 0], Car: [-1.5, 2.5, 0.5], Outside: [0, 4.2, 0] }

/** Smooth, glossy surface with a clean warm glow that fades to dark towards both ends. No textures. */
function glowing(m, place) {
  const copy = m.clone()
  const metal = m.metalness > 0.5
  copy.envMapIntensity = metal ? 1 : 0.6
  copy.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = { value: metal ? GLOW.Outside : GLOW[place] }
    shader.uniforms.uTint = { value: metal ? [1, 0.94, 0.86] : [0.92, 0.7, 0.48] }
    shader.uniforms.uCatch = { value: CATCH[m.name] ?? 0 }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nuniform vec3 uGlow;\nuniform vec3 uTint;\nuniform float uCatch;')
      .replace('#include <opaque_fragment>', `
        float along = (vSpot.x - uGlow.x) / uGlow.y;
        float cabin = (vSpot.x + 9.0) / 1.4;
        float glow = max(exp(-along * along), uGlow.z * exp(-cabin * cabin));
        float height = mix(0.5, 1.0, smoothstep(0.0, 2.6, vSpot.y));
        outgoingLight = outgoingLight * uTint * mix(0.08, 1.0, glow) + diffuseColor.rgb * vec3(0.95, 0.5, 0.2) * uCatch * glow * height;
        #include <opaque_fragment>`)
  }
  return copy
}

/** Swaps the model's materials: glowing gloss for the large surfaces, cheap plain ones for small parts. */
export function finishMaterials(scene) {
  const made = new Map()
  const finish = (m, place) => {
    if (place) return glowing(m, place)
    if (m.metalness > 0.5) return m
    const { name, color, emissive, emissiveIntensity, transparent, opacity, depthWrite, side } = m
    return new MeshLambertMaterial({ name, color, emissive, emissiveIntensity, transparent, opacity, depthWrite, side })
  }
  scene.traverse((o) => {
    if (!o.material?.isMeshStandardMaterial) return
    // An object made of several materials arrives as a named group of unnamed ("mesh_0") pieces.
    const owner = /^[A-Z]/.test(o.name) ? o.name : o.parent.name
    const place = { Car: 'Car', Seats: 'Car', PlatformA: 'PlatformA', PlatformB: 'PlatformB' }[owner] ?? ''
    const key = o.material.uuid + place
    if (!made.has(key)) made.set(key, finish(o.material, place))
    o.material = made.get(key)
  })
}
