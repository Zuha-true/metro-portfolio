import { useEffect, useMemo } from 'react'
import { createPortal } from '@react-three/fiber'
import { canvasTexture } from './canvasTexture.js'

const centre = (ctx, font, color) => Object.assign(ctx, { font, fillStyle: color, textAlign: 'center', textBaseline: 'middle' })

function useSign(width, height, draw) {
  const sign = useMemo(() => canvasTexture(width, height, draw), [width, height, draw])
  useEffect(() => {
    // Redraw once the web fonts have arrived; if they fail, the fallback font stays.
    Promise.all([document.fonts.load('40px "Archivo Black"'), document.fonts.load('700 40px "Space Mono"')]).then(sign.paint, () => {})
  }, [sign])
  return sign.texture
}

function drawFloor(ctx, w) {
  centre(ctx, '150px "Archivo Black", Arial, sans-serif', '#f7b500')
  ctx.fillText('DO NOT', w / 2, 100, w)
  ctx.fillText('CROSS', w / 2, 265, w)
  ctx.fillText('THE LINE', w / 2, 430, w)
  centre(ctx, '58px "Archivo Black", Arial, sans-serif', '#ffffff')
  ctx.fillText('PORTFOLIO AHEAD', w / 2, 560, w)
}

function drawLed(ctx, w, h) {
  ctx.fillStyle = '#07090e'
  ctx.fillRect(0, 0, w, h)
  centre(ctx, '700 84px "Space Mono", monospace', '#ffb02e')
  ctx.shadowColor = '#ff8a00'
  ctx.shadowBlur = 14
  ctx.fillText('TAP TO ENTER', w / 2, h / 2 + 4, w - 40)
}

function drawLastStop(ctx, w, h) {
  ctx.fillStyle = '#14161a'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#f7b500'
  ctx.fillRect(0, h - 14, w, 14)
  centre(ctx, '110px "Archivo Black", Arial, sans-serif', '#ffffff')
  ctx.fillText('LAST STOP', w / 2, h / 2 - 4, w - 40)
}

/** Warning painted on the platform at the foot of the doors, the lit display above them, and the last station's name. */
export default function Signs({ departure, arrival }) {
  const floor = useSign(768, 620, drawFloor)
  const led = useSign(768, 140, drawLed)
  const lastStop = useSign(768, 190, drawLastStop)
  return (
    <>
      {createPortal(
        <mesh position={[0, 0.012, 3.12]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[1.5, 1.3]} />
          <meshBasicMaterial map={floor} transparent opacity={0.92} depthWrite={false} />
        </mesh>,
        departure,
      )}
      {createPortal(
        <mesh position={[-8.9, 2.35, -6.3]}>
          <planeGeometry args={[2.4, 0.59]} />
          <meshBasicMaterial map={lastStop} />
        </mesh>,
        arrival,
      )}
      <mesh position={[0, 2.37, 1.53]}>
        <planeGeometry args={[1.32, 0.24]} />
        <meshBasicMaterial map={led} toneMapped={false} />
      </mesh>
    </>
  )
}
