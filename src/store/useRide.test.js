import test from 'node:test'
import assert from 'node:assert/strict'
import { useRide } from './useRide.js'
import { projects } from '../data/projects.js'
import { dialogue } from '../data/dialogue.js'

const ride = () => useRide.getState()
const playScene = (name) => {
  assert.equal(ride().scene, name)
  for (let i = 0; i < dialogue[name].length; i++) {
    assert.equal(ride().line, i)
    ride().tap() // finish typing
    ride().tap() // next line
  }
  assert.equal(ride().scene, null)
}

test('full story: platform to contact, and back', () => {
  ride().tap()
  assert.equal(ride().scene, null, 'locked until the model has loaded')
  ride().arrive()

  ride().tap()
  playScene('boarding')
  assert.equal(ride().stage, 1, 'boarding dialogue opens the doors')
  ride().tap()
  assert.equal(ride().stage, 1, 'taps are ignored while travelling')
  ride().arrive()

  playScene('train')
  ride().openPhone()
  assert.deepEqual([ride().phoneOpen, ride().scene], [true, null], 'the phone shows its message, without dialogue')
  ride().tap()
  assert.deepEqual([ride().phoneOpen, ride().stage], [false, 1], 'first tap only closes the phone')
  ride().tap()
  ride().arrive()
  playScene('cabin')
  ride().tap()
  ride().arrive()
  assert.equal(ride().stage, 3)
  ride().tap()
  assert.equal(ride().stage, 3, 'background taps do nothing at the projects console')

  for (let i = 1; i < projects.length; i++) {
    ride().nextProject()
    assert.equal(ride().projectIndex, i)
  }
  ride().nextProject()
  assert.equal(ride().stage, 4)
  ride().arrive()
  playScene('contact')

  ride().goTo(0)
  assert.deepEqual([ride().stage, ride().scene], [4, 'locked'], 'the first station is gone')
  ride().endScene()

  ride().goTo(3)
  ride().arrive()
  ride().setProject(0)
  ride().prevProject()
  assert.equal(ride().stage, 2, 'up on the first project returns to the cabin')
  ride().arrive()
  assert.equal(ride().scene, null, 'scenes play once')
})

test('every project has the fields the screens show', () => {
  for (const p of projects) {
    for (const k of ['code', 'title', 'type', 'work', 'description', 'stack']) assert.ok(p[k]?.length, `${p.code} ${k}`)
    if ('link' in p) assert.match(p.link, /^https:\/\//)
  }
  assert.equal(new Set(projects.map((p) => p.code)).size, projects.length)
})
