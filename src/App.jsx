import { Component } from 'react'
import Scene from './components/Scene.jsx'
import Dialogue from './components/Dialogue.jsx'
import NavArrows from './components/NavArrows.jsx'
import ProgressRail from './components/ProgressRail.jsx'
import { useRide } from './store/useRide.js'
import { projects } from './data/projects.js'
import { profile } from './data/profile.js'

// Without WebGL (or if the model fails to load) visitors still get the content.
class PlainFallback extends Component {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="plain">
        <h1>{profile.name}</h1>
        <ul>{[...profile.about, ...profile.skills, ['Open to', profile.openTo]].map(([label, value]) => <li key={label}>{label}: {value}</li>)}</ul>
        <ul>{projects.map((p) => <li key={p.code}>{p.link ? <a href={p.link}>{p.title}</a> : p.title} ({p.work}{p.isPrivate && ', repository private for now'}): {p.description}</li>)}</ul>
        <p><a href={`mailto:${profile.email}`}>Email</a>{profile.github && <> · <a href={profile.github}>GitHub</a></>}{profile.linkedin && <> · <a href={profile.linkedin}>LinkedIn</a></>}</p>
      </main>
    )
  }
}

function Ride() {
  const { stage, moving, scene, phoneOpen, muted, tap, skipToContact, toggleMuted } = useRide()
  return (
    // Taps on the scene move the story on; every action also has a real button for keyboards.
    <div className="ride" onClick={tap}>
      <Scene />
      {stage === 0 && !scene && (moving ? <p className="loading">Train approaching…</p> : <button className="doors" aria-label="Do not cross the line, portfolio ahead. Tap to enter." />)}
      {stage === 1 && !moving && !scene && !phoneOpen && <button className="hint">Tap to enter the driver's cabin</button>}
      {stage === 2 && !moving && !scene && <button className="hint">Tap to see projects</button>}
      <Dialogue />
      <div onClick={(e) => e.stopPropagation()}>
        <ProgressRail />
        <NavArrows />
        <button className="mute" aria-pressed={muted} aria-label="Mute sound" onClick={toggleMuted}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9z" />
            <path d={muted ? 'm16.5 9.5 5 5m0-5-5 5' : 'M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11'} />
          </svg>
        </button>
        {stage < 3 && !scene && <button className={`skip ${stage === 0 ? 'skip--platform' : ''}`} disabled={moving} onClick={skipToContact}>Skip to contact</button>}
      </div>
    </div>
  )
}

export default function App() {
  return <PlainFallback><Ride /></PlainFallback>
}
