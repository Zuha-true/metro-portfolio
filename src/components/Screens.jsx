import { useState } from 'react'
import { Html } from '@react-three/drei'
import GlowScreen from './GlowScreen.jsx'
import { useRide } from '../store/useRide.js'
import { projects } from '../data/projects.js'
import { profile } from '../data/profile.js'

const facing = (yaw, pitch = 0) => [pitch, yaw, 0, 'YXZ']
const LEFT = Math.PI / 2
const own = (action) => (e) => { e.stopPropagation(); action() }

/** Which floating screen is showing. Hidden while the camera travels. */
export default function Screens() {
  const { stage, moving, scene, phoneOpen, projectIndex, goTo, openPhone, nextProject, tap } = useRide()
  const [skills, setSkills] = useState(false)
  if (moving) return null

  if (stage === 0 && scene === 'boarding') {
    return (
      <GlowScreen
        compact position={[0, 1.72, 4]} distance={2.2}
        title="Notice"
        rows={[['Warning', 'This train does not return to this station'], ['Condition', 'Keep reading'], ['Reward', 'Unknown']]}
      />
    )
  }
  if (stage === 1 && phoneOpen) {
    return (
      <GlowScreen
        compact position={[-1.25, 1.62, 0.32]} rotation={facing(LEFT)} distance={1.5}
        title="1 new message"
        rows={[
          ['To', 'You, the one reading this'],
          ['Message', 'You could be anywhere else right now, and you chose to spend a few minutes here. Thank you. It means more than you think.'],
          ['Readers right now', "1 (that's you)"],
        ]}
      >
        <button className="glow-screen__back" onClick={own(tap)}>Put it back</button>
      </GlowScreen>
    )
  }
  if (stage === 1 && !scene) {
    return (
      <Html position={[-3.83, 0.62, 0.95]} center zIndexRange={[5, 0]}>
        <button className="spot" onClick={own(openPhone)}><i aria-hidden="true" />New message for you</button>
      </Html>
    )
  }
  if (stage === 2 && !scene) {
    return (
      <GlowScreen
        key={skills} dense position={[-9.45, 1.5, 0]} rotation={facing(LEFT)} distance={1.4}
        title={skills ? 'Skills' : 'Meet the developer'} rows={skills ? profile.skills : [['Name', profile.name], ...profile.about, ['Open to', profile.openTo]]}
      >
        <button className="glow-screen__flip" onClick={own(() => setSkills(!skills))}>{skills ? 'Back to about me' : 'See my skills'}</button>
      </GlowScreen>
    )
  }
  if (stage === 3) {
    const { code, title, type, work, description, stackLabel = 'Tech', stack, link, isPrivate } = projects[projectIndex]
    return (
      <>
        <GlowScreen
          key={code}
          position={[-9.58, 1.42, 0]} rotation={facing(LEFT, -0.2)} distance={1.2}
          title={`${code}/${projects.length} — ${title}`}
          rows={[['Type', type], ['Work', work], [stackLabel, stack.join(', ')], ['About', description]]}
          links={link ? [{ label: isPrivate ? 'GitHub (private for now)' : 'View on GitHub', href: link }] : []}
        />
        <Html position={[-9.85, 1.33, 0.79]} center zIndexRange={[4, 0]}>
          <button className="spot spot--lever" onClick={own(nextProject)}><i aria-hidden="true" />Pull lever</button>
        </Html>
      </>
    )
  }
  if (stage === 4 && !scene) {
    return (
      <GlowScreen
        position={[-8.9, 1.48, -4]} distance={2.4}
        title="End of the line — Let's connect"
        rows={[['Open to', profile.openTo]]}
        links={[
          { label: 'Email', href: `mailto:${profile.email}` },
          { label: 'GitHub', href: profile.github },
          { label: 'LinkedIn', href: profile.linkedin },
        ].filter((l) => l.href)}
      >
        <button className="glow-screen__back" onClick={own(() => goTo(3))}>Back to projects</button>
      </GlowScreen>
    )
  }
  return null
}
