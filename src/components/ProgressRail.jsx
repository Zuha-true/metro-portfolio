import { STATIONS, useRide } from '../store/useRide.js'

/** The route line: each station is a stop you can ride to. The first one is gone once you leave it. */
export default function ProgressRail() {
  const { stage, moving, goTo } = useRide()
  return (
    <nav className="rail" aria-label="Stations">
      <ol>
        {STATIONS.map((name, i) => {
          const gone = i === 0 && stage > 0
          return (
            <li key={name} className={i === stage ? 'on' : gone ? 'gone' : i < stage ? 'done' : ''}>
              <button disabled={moving} aria-current={i === stage ? 'step' : undefined} aria-label={gone ? `${name} (closed)` : name} onClick={() => goTo(i)}>
                <i aria-hidden="true" /><span>{name}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
