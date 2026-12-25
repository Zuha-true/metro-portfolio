import { useRide } from '../store/useRide.js'
import { projects } from '../data/projects.js'

const Arrow = ({ turn, ...props }) => (
  <button className="arrow" {...props}>
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${turn}deg)` }}>
      <path d="M15 4 7 12l8 8" />
    </svg>
  </button>
)

export default function NavArrows() {
  const { stage, moving, projectIndex, setProject, nextProject, prevProject } = useRide()
  if (moving || stage !== 3) return null
  const last = projectIndex === projects.length - 1
  return (
    <nav className="arrows arrows--projects" aria-label="Projects">
      <Arrow turn={90} aria-label={projectIndex ? 'Previous project' : "Back to the driver's cabin"} onClick={prevProject} />
      <input
        className="lever" type="range" min="0" max={projects.length - 1} step="1" value={projectIndex} style={{ '--stops': projects.length }}
        aria-label="Project lever" aria-valuetext={`${projectIndex + 1} of ${projects.length}: ${projects[projectIndex].title}`}
        onChange={(e) => setProject(Number(e.target.value))}
      />
      <Arrow turn={-90} aria-label={last ? 'Continue to contact' : 'Next project'} onClick={nextProject} />
    </nav>
  )
}
