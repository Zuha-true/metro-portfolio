// Every scene is a list of [speaker, line]. 'ADMIN' turns out to be Zuha in the cabin.
export const dialogue = {
  boarding: [['ADMIN', "Once you enter, there's no going back."]],
  train: [
    ['ADMIN', 'The journey gives you more than the destination ever will. So take your time.'],
    ['ADMIN', "Oh, and that phone buzzing on the seat? It's for you."],
  ],
  cabin: [
    ['YOU', "Wait. Who's been driving this thing?"],
    ['ADMIN', 'A final-year student. Try to stay calm.'],
    ['ZUHA', "I'm Zuha. I build things that work. Usually on the first try."],
    ['YOU', '"Usually."'],
  ],
  contact: [['ZUHA', 'You read to the end. Few do. Thank you.']],
  locked: [['ADMIN', 'That station is gone. I did warn you.']],
}
