import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import Metro from './Metro.jsx'
import Screens from './Screens.jsx'

export default function Scene() {
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, 1.5))
  return (
    <Canvas dpr={dpr} camera={{ fov: 55, near: 0.05, far: 70, position: [0, 1.5, 6.2] }}>
      {/* Slow device: draw the 3D at a lower resolution. Text is HTML, so it stays sharp. */}
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} />
      <color attach="background" args={['#07090e']} />
      {/* Drawn once in code, so the steel has something to reflect without downloading a texture. */}
      <Environment resolution={64} frames={1} environmentIntensity={0.7}>
        <color attach="background" args={['#14161c']} />
        <Lightformer position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[6, 3, 1]} intensity={2.5} color="#ffd2a2" />
        {/* warm panels in front of the doors only: steel further along reflects darkness */}
        {[[-3.2, 0.5], [-1, 2.3], [1.4, 2], [3.6, 0.35]].map(([x, power]) => (
          <Lightformer key={x} position={[x, 1, 6]} scale={[1, 8, 1]} intensity={power} color="#ffd9b0" />
        ))}
        {/* soft panels at both ends of the car, for the poles and the cabin door */}
        {[7, -7].map((x) => <Lightformer key={x} position={[x, 1.5, 0]} target={[0, 0, 0]} scale={[5, 6, 1]} intensity={0.6} color="#ffb87a" />)}
        <Lightformer position={[0, -4, 3]} rotation-x={-Math.PI / 2} scale={[12, 4, 1]} intensity={0.8} color="#ff9a3a" />
      </Environment>
      <Suspense fallback={null}>
        <Metro />
      </Suspense>
      <Screens />
    </Canvas>
  )
}
