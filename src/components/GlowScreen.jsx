import { Html } from '@react-three/drei'
import { useThree } from '@react-three/fiber'

const stopTap = (e) => e.stopPropagation()

// `distance` is how far the camera rests from the screen. It is used to size the panel so
// that one CSS pixel is one real pixel at rest: sharp text, and normal CSS fits it to phones.
export default function GlowScreen({ position, rotation, distance, title, rows = [], links = [], compact, dense, children }) {
  const { camera, size } = useThree()
  const visibleHeight = 2 * distance * Math.tan((camera.fov * Math.PI) / 360)
  return (
    <Html position={position} rotation={rotation} transform distanceFactor={(400 * visibleHeight) / size.height} zIndexRange={[5, 0]}>
      <section className={`glow-screen ${compact ? 'glow-screen--compact' : ''} ${dense ? 'glow-screen--dense' : ''}`} aria-live="polite">
        <div className="glow-screen__frame" />
        <div className="glow-screen__chrome" aria-hidden="true"><i>–</i><i>□</i><i>×</i></div>
        <div className="glow-screen__content">
          <h2 className="glow-screen__title">&lt;{title}&gt;</h2>
          {rows.map(([label, value]) => (
            <p key={label}><span>{label}:</span> {value}</p>
          ))}
          {links.map(({ label, href }) => (
            <a key={label} href={href} onClick={stopTap} {...(href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>{label}</a>
          ))}
          {children}
        </div>
      </section>
    </Html>
  )
}
