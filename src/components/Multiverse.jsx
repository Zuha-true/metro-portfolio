import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, BufferAttribute, BufferGeometry, Color, MirroredRepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import { canvasTexture } from './canvasTexture.js'

const LOOP = 120 // passing stars repeat every 120 m
const TINTS = ['#ffffff', '#cfe4ff', '#9ecbff', '#ffe2b8', '#d9c2ff'].map((c) => new Color(c))
const between = (a, b) => a + Math.random() * (b - a)

// Painted by blender/make_sky.py. It covers the half of the sky ahead and to the sides;
// the half behind the train is its mirror image. Loading it never blocks the page.
const sky = new TextureLoader().load(`${import.meta.env.BASE_URL}sky.webp`)
sky.colorSpace = SRGBColorSpace
sky.wrapS = MirroredRepeatWrapping
sky.repeat.x = -2
sky.offset.x = 1
sky.anisotropy = 4

/** Nearby stars that drift past the windows, so the train feels like it is moving. */
function passingStars(count) {
  const one = Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2
    const r = between(6, 26)
    return [between(-LOOP / 2, LOOP / 2), 1.5 + Math.sin(a) * r, Math.cos(a) * r]
  })
  const points = [...one, ...one.map(([x, y, z]) => [x - LOOP, y, z])] // second copy hides the loop
  const colors = points.flatMap(() => TINTS[Math.floor(Math.random() * TINTS.length)].toArray())
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flat()), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  return geometry
}

/** Another train, far away: every window dark but one. */
const farTrain = () => canvasTexture(512, 32, (ctx) => {
  ctx.fillStyle = '#0d1320'
  ctx.roundRect(0, 2, 512, 28, 10)
  ctx.fill()
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i === 10 ? '#ffd25e' : '#1f2b40'
    ctx.fillRect(12 + i * 31, 9, 20, 11)
  }
}).texture

const TRAINS = [[2.6, -24, 3.2, 0], [-1.5, 28, -2.4, 40], [6, -36, 1.8, 75]] // y, z, speed, start

/** The sky outside the train. `view.speed` is 0 at a platform and 1 while riding. */
export default function Multiverse({ view, still }) {
  const dome = useRef()
  const passing = useRef()
  const trains = useRef()
  const made = useMemo(() => ({ near: passingStars(360), train: farTrain() }), [])

  useFrame(({ clock }, delta) => {
    if (still) return
    const step = Math.min(delta, 0.1)
    dome.current.rotation.y = Math.sin(clock.elapsedTime * 0.04) * 0.05
    passing.current.position.x = (passing.current.position.x + step * 9 * view.speed) % LOOP
    trains.current.children.forEach((t, i) => {
      t.position.x += step * TRAINS[i][2]
      if (Math.abs(t.position.x) > 60) t.position.x = -60 * Math.sign(TRAINS[i][2])
    })
  })

  return (
    <group>
      <mesh ref={dome} position={[-4, 1.5, 0]} renderOrder={-1}>
        <sphereGeometry args={[60, 48, 20, -Math.PI / 2, Math.PI * 2, (Math.PI * 40) / 180, (Math.PI * 100) / 180]} />
        <meshBasicMaterial map={sky} side={BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={passing}>
        <points geometry={made.near} frustumCulled={false}><pointsMaterial vertexColors size={0.07} toneMapped={false} /></points>
      </group>
      <group ref={trains}>
        {TRAINS.map(([y, z, , x], i) => (
          <mesh key={i} position={[x - 40, y, z]} rotation-y={z > 0 ? Math.PI : 0}>
            <planeGeometry args={[14, 0.9]} />
            <meshBasicMaterial map={made.train} transparent toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
