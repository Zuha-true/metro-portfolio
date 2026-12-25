import { useEffect, useState } from 'react'
import { useRide } from '../store/useRide.js'
import { dialogue } from '../data/dialogue.js'
import { projects } from '../data/projects.js'

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** See-through storyboard box along the bottom. Taps are handled by the whole page, see App.jsx. */
export default function Dialogue() {
  const { scene, line, typing, finishTyping, endScene, stage, moving, projectIndex } = useRide()
  const [shown, setShown] = useState(0)
  const [speaker, text] = scene ? dialogue[scene][line] : []

  useEffect(() => {
    if (!scene) return
    setShown(0)
    if (reduced) return finishTyping()
    const timer = setInterval(() => setShown((n) => n + 1), 28)
    return () => clearInterval(timer)
  }, [scene, line, finishTyping])

  useEffect(() => {
    if (typing && text && shown >= text.length) finishTyping()
  }, [shown, typing, text, finishTyping])

  if (!scene) {
    // At the projects console Zuha adds one remark per project; there is nothing to tap through.
    if (stage !== 3 || moving || !projects[projectIndex].note) return null
    return (
      <div className="dialogue dialogue--note" key={projectIndex} aria-live="polite">
        <strong className="dialogue__name">ZUHA</strong>
        <p>{projects[projectIndex].note}</p>
      </div>
    )
  }
  const cut = typing ? shown : text.length
  return (
    <div className={`dialogue ${speaker === 'YOU' ? 'dialogue--you' : ''}`}>
      <strong className="dialogue__name" key={speaker} aria-hidden="true">{speaker}</strong>
      <p className="sr-only" aria-live="polite">{speaker}: {text}</p>
      {/* The untyped rest stays in place invisibly, so words never jump to the next line. */}
      <p aria-hidden="true">{text.slice(0, cut)}<span className="dialogue__rest">{text.slice(cut)}</span></p>
      <div className="dialogue__actions">
        <button onClick={(e) => { e.stopPropagation(); endScene() }}>Skip dialogue</button>
        <button className={typing ? '' : 'ready'}>Continue <span aria-hidden="true">▾</span></button>
      </div>
    </div>
  )
}
