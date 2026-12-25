import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { MeshLambertMaterial } from 'three'
import gsap from 'gsap'
import Multiverse from './Multiverse.jsx'
import { finishMaterials } from './materials.js'
import Signs from './Signs.jsx'
import { projects } from '../data/projects.js'
import { useRide } from '../store/useRide.js'

const MODEL = `${import.meta.env.BASE_URL}metro.glb`
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
gsap.ticker.lagSmoothing(0) // slow devices drop frames instead of riding in slow motion
const LEFT = Math.PI / 2 // the train drives toward -x, which is a left turn after boarding

// Where the camera rests at each stage.
const STOPS = [
  { x: 0, y: 1.5, z: 6.2, yaw: 0, pitch: 0 },
  { x: 0.25, y: 1.5, z: 0.32, yaw: LEFT, pitch: -0.05 },
  { x: -8.05, y: 1.55, z: 0, yaw: LEFT, pitch: -0.03 },
  { x: -8.4, y: 1.55, z: 0, yaw: LEFT, pitch: -0.2 },
  { x: -8.9, y: 1.5, z: -1.6, yaw: 0, pitch: -0.02 },
]

// At the doors the camera looks dead level, at eye height, so upright lines stay upright. Like an
// architect's lens, the picture is shifted down instead of tilted, to keep the painted warning in view.
const LENS_SHIFT = 0.1

const LAMP_OFF = new MeshLambertMaterial({ color: '#33506b' })
const LAMP_ON = new MeshLambertMaterial({ color: '#ffb02e', emissive: '#ffb02e', emissiveIntensity: 0.6 })

/** The Blender model plus everything that moves: camera, doors, platforms, small idle loops. */
export default function Metro() {
  const { scene } = useGLTF(MODEL, false)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const stage = useRide((s) => s.stage)
  const projectIndex = useRide((s) => s.projectIndex)
  const hemisphere = useRef()
  const from = useRef(0)
  const departure = useRef()
  const view = useRef({ ...STOPS[0], speed: 0, light: 1, shift: LENS_SHIFT }).current

  const part = useMemo(() => {
    finishMaterials(scene)
    const get = (name) => scene.getObjectByName(name)
    const list = (name, n) => Array.from({ length: n }, (_, i) => get(name + i))
    // One lamp per project, spread over the desk panel however many there are. The model comes with 12.
    const lamps = projects.map((_, i) => {
      const lamp = get(`Stop${i}`) ?? get('Stop0').clone()
      if (!lamp.parent) get('Stop0').parent.add(Object.assign(lamp, { name: `Stop${i}` }))
      lamp.position.z = 0.352 - (0.704 * i) / Math.max(1, projects.length - 1)
      return lamp
    })
    for (let i = projects.length; get(`Stop${i}`); i++) get(`Stop${i}`).visible = false
    return {
      ...Object.fromEntries(
        ['DoorL', 'DoorR', 'ArriveL', 'ArriveR', 'CabDoor', 'PlatformA', 'PlatformB', 'Lever', 'Phone'].map((n) => [n, get(n)]),
      ),
      handles: list('Handle', 16),
      blinks: list('Blink', 3),
      lamps,
    }
  }, [scene])

  useEffect(() => {
    part.PlatformB.visible = false
    useRide.getState().arrive()
  }, [part])

  useEffect(() => {
    part.lamps.forEach((lamp, i) => { lamp.material = i === projectIndex ? LAMP_ON : LAMP_OFF })
    const tilt = (projectIndex / Math.max(1, projects.length - 1) - 0.5) * -0.9 // away from you at first, towards you at the last
    gsap.to(part.Lever.rotation, { z: tilt, duration: reduced ? 0 : 0.45, ease: 'back.out(2)' })
  }, [part, projectIndex])

  useEffect(() => {
    const start = from.current
    if (start === stage) return
    from.current = stage
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: useRide.getState().arrive })
    const travel = (to, at, turnDelay = 0) => {
      const { yaw, pitch, ...position } = STOPS[to]
      tl.to(view, { ...position, duration: 1.4 }, at)
      tl.to(view, { yaw, pitch, duration: 1.4 - turnDelay }, `<${turnDelay}`)
    }
    const slide = (l, r, by, at) => {
      tl.to(l.position, { x: `-=${by}`, duration: 1.1 }, at)
      tl.to(r.position, { x: `+=${by}`, duration: 1.1 }, '<')
    }

    // "Skip to contact" rides through every stop in between, only faster.
    const step = Math.sign(stage - start)
    for (let to = start + step; to !== stage + step; to += step) {
      if (to === 1 && step > 0) {
        slide(part.DoorL, part.DoorR, 0.62)
        travel(1, '<0.7', 0.5)
        tl.to(view, { shift: 0, duration: 1 }, '<')
        slide(part.DoorL, part.DoorR, -0.62)
        // The rest is scenery outside the windows, so it never holds up the visitor.
        departure.current = gsap.timeline({ delay: tl.duration() })
          .to(part.PlatformA.position, { x: 40, duration: 3, ease: 'power2.in' })
          .to(view, { speed: 1, light: 0.9, duration: 3 }, '<') // dimmer inside, so the sky stands out
          .set(part.PlatformA, { visible: false })
        departure.current.timeScale(reduced ? 50 : 1)
      } else if (to === 2 && step > 0) {
        tl.to(part.CabDoor.position, { z: 0.9, duration: 0.8 })
        travel(2, '<0.2')
      } else if (to === 4) {
        tl.call(() => departure.current.progress(1)) // a quick skip can get here before it has finished
        tl.set(part.PlatformB, { visible: true }).set(part.PlatformB.position, { x: -45 })
        tl.to(part.PlatformB.position, { x: 0, duration: 2, ease: 'power2.out' })
        tl.to(view, { speed: 0, light: 1, duration: 2 }, '<')
        tl.to(view, { x: STOPS[4].x, z: 0.3, yaw: 0, pitch: 0, duration: 1.4 }, '<0.5') // face the doors
        slide(part.ArriveL, part.ArriveR, 0.62)
        travel(4, '<0.6')
      } else if (start === 4 && to === 3) {
        travel(3)
        slide(part.ArriveL, part.ArriveR, -0.62, '-=0.7')
        tl.to(part.PlatformB.position, { x: 40, duration: 1.8, ease: 'power2.in' })
        tl.to(view, { speed: 1, light: 0.9, duration: 1.8 }, '<')
        tl.set(part.PlatformB, { visible: false })
      } else travel(to)
    }
    tl.timeScale(reduced ? 50 : Math.abs(stage - start) > 1 ? 3 : 1)
  }, [stage, part, view])

  useFrame(({ clock }) => {
    camera.position.set(view.x, view.y, view.z)
    camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ')
    if (view.shift || camera.view) {
      if (view.shift) camera.setViewOffset(size.width, size.height, 0, view.shift * size.height, size.width, size.height)
      else camera.clearViewOffset()
    }
    hemisphere.current.intensity = view.light * 0.55
    if (reduced) return
    const t = clock.elapsedTime
    part.handles.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.9 + i * 0.35) * (0.02 + 0.09 * view.speed) })
    // The phone buzzes in short bursts until its message has been read.
    const buzzing = !useRide.getState().seen.phone && t % 2.4 < 0.5
    part.Phone.rotation.y = buzzing ? Math.sin(t * 70) * 0.09 : 0
    part.blinks.forEach((b, i) => { b.visible = Math.sin(t * 1.6 + i * 2.1) > -0.3 })
  })

  return (
    <>
      <primitive object={scene} />
      <hemisphereLight ref={hemisphere} args={['#ffc793', '#3d2a20', 0.55]} />
      <Signs departure={part.PlatformA} arrival={part.PlatformB} />
      {stage > 0 && <Multiverse view={view} still={reduced} />}
    </>
  )
}

useGLTF.preload(MODEL, false)
