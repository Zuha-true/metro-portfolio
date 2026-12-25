import { create } from 'zustand'
import { projects } from '../data/projects.js'
import { dialogue } from '../data/dialogue.js'

export const STATIONS = ['Platform', 'Train', 'Cabin', 'Projects', 'Contact']
const CONTACT = 4
const ON_ARRIVAL = { 1: 'train', 2: 'cabin', 4: 'contact' }

// `moving` locks navigation while the camera travels; it starts true until the model has loaded.
export const useRide = create((set, get) => ({
  stage: 0,
  projectIndex: 0,
  muted: true,
  moving: true,
  scene: null, // key into `dialogue` while characters are talking
  line: 0,
  typing: false,
  seen: {}, // scenes already played are not repeated
  phoneOpen: false,

  arrive: () => {
    set({ moving: false })
    const scene = ON_ARRIVAL[get().stage]
    if (scene && !get().seen[scene]) get().say(scene)
  },
  goTo: (stage) => {
    if (get().moving || stage === get().stage) return
    if (stage === 0) return get().say('locked')
    const { scene, seen } = get()
    set({ stage, moving: true, scene: null, phoneOpen: false, seen: { ...seen, [scene]: true } })
  },

  say: (scene) => set({ scene, line: 0, typing: true }),
  finishTyping: () => set({ typing: false }),
  endScene: () => {
    const { scene, seen, goTo } = get()
    set({ scene: null, typing: false, seen: { ...seen, [scene]: true } })
    if (scene === 'boarding') goTo(1)
  },

  // A tap anywhere: finish the line, then next line, then whatever this stop does.
  tap: () => {
    const { moving, scene, line, typing, phoneOpen, stage, say, endScene, goTo } = get()
    if (moving) return
    if (typing) return set({ typing: false })
    if (scene) return line < dialogue[scene].length - 1 ? set({ line: line + 1, typing: true }) : endScene()
    if (phoneOpen) return set({ phoneOpen: false })
    if (stage === 0) return say('boarding')
    if (stage < 3) goTo(stage + 1)
  },
  openPhone: () => set({ phoneOpen: true, seen: { ...get().seen, phone: true } }), // `seen` stops the buzzing

  skipToContact: () => get().goTo(CONTACT),
  setProject: (projectIndex) => {
    if (!get().moving) set({ projectIndex })
  },
  nextProject: () => {
    const { projectIndex, setProject, goTo } = get()
    if (projectIndex < projects.length - 1) setProject(projectIndex + 1)
    else goTo(CONTACT)
  },
  // Up on the first project steps back to the cabin.
  prevProject: () => {
    const { projectIndex, setProject, goTo } = get()
    if (projectIndex > 0) setProject(projectIndex - 1)
    else goTo(2)
  },
  toggleMuted: () => set({ muted: !get().muted }),
}))
