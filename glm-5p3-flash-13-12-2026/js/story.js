export const WHO = {
  PA: { name: 'PA SYSTEM', color: '#c9a227', glyph: '📣' },
  BETH: { name: 'BETH · HR', color: '#2fa87c', glyph: '☠️' },
  YOU: { name: 'YOU', color: '#8f7bd8', glyph: '💭', thought: true },
  GERALD: { name: 'GERALD', color: '#b9a2ff', glyph: '🧔' },
  BOT: { name: 'TICKETBOT-9000', color: '#ff8a5c', glyph: '🤖' },
  BONES: { name: 'CHIEF BONES', color: '#8d8a7a', glyph: '🦴' },
  BACKLOG: { name: 'THE BACKLOG', color: '#a86bd8', glyph: '🌀' },
  SOUL: { name: 'A SOUL', color: '#43d6a4', glyph: '👻' },
  NARR: { name: '', color: '#574b76', glyph: '✳️', narr: true }
};

export const SCENES = {
  intro: [
    { who: 'PA', text: 'WELCOME TO THE GREAT WAITING ROOM™. PLEASE TAKE A NUMBER. PLEASE STOP SCREAMING.' },
    { who: 'BETH', text: "Oh good, you're here. I'm Beth, from HR & Soul Processing. Congratulations on your death." },
    { who: 'BETH', text: "Quick situation recap: Death is on 'vacation', the souls have been queueing since Tuesday, and they're getting creative about it." },
    { who: 'BETH', text: "When a soul's patience runs out, it feeds itself to The Backlog. That's the mountain of leftover 'I'll do it tomorrows' in the east wing. We don't look at it. It looks at us." },
    { who: 'BETH', text: 'Your job: vacuum souls into your jar before their tickets expire. Equipment: one (1) starter scythe, one (1) industrial soul-vacuum. Try not to bonk anything HR-approved.' },
    { who: 'YOU', text: "(You think: 'I have questions. So many questions. Where is my mouth?')" },
    { who: 'BETH', text: 'Perks include: free coffee, casual every day, and a modest resistance to existential dread.' },
    { who: 'BETH', text: "First shift: the lobby. Process the queue. If a machine starts talking to you, that's normal. Do NOT let it unionize." },
    { who: 'PA', text: 'TEMPORARY STAFF, REPORT TO THE FLOOR. THE FLOOR IS MOSTLY SOULS. APOLOGIES IN ADVANCE.' },
    { who: 'BETH', text: "Off you go. Remember: you're replaceable. The jar isn't." }
  ],
  s1_boss_in: [
    { who: 'PA', text: 'MALFUNCTION AT TICKET STATION 7. IT IS ISSUING NUMBERS TO PEOPLE WHO DID NOT DIE.' },
    { who: 'BETH', text: "That's TicketBot-9000. It prints fake souls. Every fake soul feeds The Backlog. Bonk the machine before it files a grievance." },
    { who: 'BOT', text: 'NOW SERVING: VIOLENCE. HAVE A LOVELY AFTERLIFE.' },
    { who: 'YOU', text: "(You think: 'It printed a complaint form. About me. In advance. That's efficiency.')" }
  ],
  s1_boss_out: [
    { who: 'BETH', text: 'Machine down, souls reaped. You are doing terrifyingly well for someone who died in a grape-related incident.' },
    { who: 'PA', text: 'TICKET #0001 HAS BEEN SERVED. MANAGEMENT CALLS THIS A MIRACLE. BETH CALLS IT QUOTA.' },
    { who: 'BETH', text: 'Take five. Not the number five. The concept. Hydrate. You have a jar now, not a mouth.' }
  ],
  s2_in: [
    { who: 'BETH', text: 'Next wing: the Wellness Lounge. Souls go there to jog. Voluntarily. In the afterlife. We find it upsetting.' },
    { who: 'BETH', text: "New hazard: a Roomba with a knife taped to it. HR says it 'fosters engagement.' Don't touch it. Do bonk it. If it touches YOU, coffee's on me." },
    { who: 'BETH', text: 'Also, some souls became lawyers. They watched one deposition video and now they dodge everything. Corner them. Vacuuming is a legal gray area. Morally, it is Tuesday.' }
  ],
  s2_boss_in: [
    { who: 'GERALD', text: 'HEY. NEW KID. I have been in this line since 1987. I have seen interns come and go. You? You are a commercial break.' },
    { who: 'BETH', text: "That's Gerald. His ticket expired 39 years ago but the system is scared of him. Do what you do best." },
    { who: 'GERALD', text: 'I ordered this recliner in 1988. It is the only thing that has ever arrived.' },
    { who: 'YOU', text: "(You think: 'Where is it plugged in?')" }
  ],
  s2_boss_out: [
    { who: 'GERALD', text: 'Fine. Take my number. #0042. It was garbage anyway.' },
    { who: 'PA', text: 'TICKET #0042 RESOLVED AFTER 39 YEARS. MORALE UP 4%. INCIDENT REPORTS UP 900%.' },
    { who: 'BETH', text: "Two down. Next: the DMV Wing. I'd say good luck, but luck died in there years ago." }
  ],
  s3_in: [
    { who: 'BETH', text: 'Welcome to the DMV Wing. The souls here were dead inside before they died. So technically, morale is up.' },
    { who: 'BETH', text: 'Security hired skeleton guards. They are not bad guys, they are just extremely committed to the bit. Bonk politely. Twice.' },
    { who: 'BETH', text: 'One more thing: the paperwork is alive now. If you see a document moving, that is a Tornado of Unfiled Regrets. Do not file it. Do not pet it.' },
    { who: 'YOU', text: "'Is anyone here actually processing souls?'" },
    { who: 'BETH', text: 'Ha. Good one.' }
  ],
  s3_boss_in: [
    { who: 'PA', text: 'SECURITY CHIEF BONES TO FLOOR 3. SECURITY CHIEF BONES. HE KNOWS WHAT HE DID.' },
    { who: 'BONES', text: 'EMPLOYEE. YOUR VACUUM IS UNREGISTERED. YOUR SCYTHE IS UNLICENSED. YOUR FACE IS UNIMPRESSIVE.' },
    { who: 'BETH', text: 'He is going to cite you to death. Which, in here, is a real thing. Dash. Bonk. Cite him back.' }
  ],
  s3_boss_out: [
    { who: 'BONES', text: 'Citation... withdrawn. Nice form, kid.' },
    { who: 'BETH', text: 'Okay. Real talk. Death is not in Boca Raton.' },
    { who: 'BETH', text: "Death saw The Backlog, said 'wow, okay', and turned himself into a potted plant. He has been standing in the lobby since Tuesday. Hi, Dennis." },
    { who: 'NARR', text: 'The potted plant in the corner waves a leaf. Slowly. Guiltily.' },
    { who: 'BETH', text: 'The plant cannot help you. And The Backlog is awake. It is coming for the whole Waiting Room. Starting with the snack bar. It knows what it did.' }
  ],
  s4_in: [
    { who: 'BETH', text: "This is it. The east wing. The Backlog: every 'I'll do it tomorrow' ever spoken, stacked into one enormous problem." },
    { who: 'BETH', text: 'It spits out souls to feed on. Vacuum them up to starve it. When the core is exposed — BONK IT. It hates that.' },
    { who: 'BACKLOG', text: 'WE ARE THE BACKLOG. WE CONTAIN 4,000 UNREAD EMAILS. WE ARE UNSTOPPABLE.' },
    { who: 'YOU', text: "(You think: 'Honestly? Relatable. Still no.')" },
    { who: 'BETH', text: 'For the record: if you die in the afterlife, you become an intern AGAIN, in a different department. Think about it.' }
  ],
  ending: [
    { who: 'NARR', text: 'The Backlog pops like a piñata. Souls rain out, dizzy but free.' },
    { who: 'SOUL', text: 'Am I... free? Oh no. Does that mean I have to be productive?' },
    { who: 'BETH', text: "Backlog dissolved, room saved. And Dennis just texted: 'nice. promoted. - D'. So, congratulations: you are the new Death. Full-time. The scythe is yours." },
    { who: 'YOU', text: "(You think: 'Do I get dental?')" },
    { who: 'BETH', text: 'You get a very nice robe.' },
    { who: 'PA', text: 'NOW SERVING: EVERYONE.' },
    { who: 'BETH', text: 'Welcome to eternity, kid. Try not to let the queue get to you. Or do. It is your problem now.' }
  ],
  overtime: [
    { who: 'BETH', text: 'Overtime mode: no bosses, no quotas, no exit. Just souls, forever. The Backlog watches from the east wall and takes notes.' },
    { who: 'BETH', text: 'Every soul you reap pushes it down. Every soul you lose feeds it. Survive. Impress me. I am legally required to say "the caffeine is free".' }
  ]
};

export const STAGE_META = [
  { id: 'lobby', stage: 'STAGE 1', title: 'ORIENTATION', sub: 'Process the lobby queue. If a machine talks to you, that is normal.', tip: 'HOLD TO VACUUM · TAP TO SWING', hue: 0 },
  { id: 'wellness', stage: 'STAGE 2', title: 'THE WELLNESS LOUNGE', sub: 'Souls that jog. Voluntarily. A Roomba with a knife. Do not ask.', tip: 'DODGE THE ROOMBA · CORNER THE LAWYERS', hue: 1 },
  { id: 'dmv', stage: 'STAGE 3', title: 'THE DMV WING', sub: 'Skeletons with citations. Living paperwork. Morale: technically up.', tip: 'BONK SKELETONS TWICE · DASH EVERYTHING', hue: 2 },
  { id: 'finale', stage: 'FINAL STAGE', title: 'EAST WING — THE BACKLOG', sub: "It is awake. It is hungry. It has 4,000 unread emails.", tip: 'STARVE IT · VACUUM ITS FOOD · BONK THE CORE', hue: 3 }
];

export const OVER_LINES = {
  hp: ['You died. In the afterlife. HR would like a word.', 'Cause of death: being dead. It happens more than you would think.', 'You have been bonked into next week. There is no next week.'],
  backlog: ['The Backlog overflowed. It has started a podcast.', 'The Backlog reached capacity and unionized. You did not train it for this.', 'Too many souls fed The Backlog. It is now legally a deity.'],
  overtime: ['Your shift ended. The Backlog is doing your performance review.', 'The overtime gremlins unionized too. Everyone unionizes eventually.', 'You clocked out the hard way. The jar remains unimpressed.']
};

export const AMBIENT = [
  'is this line for heaven or costco?',
  'I was promised a harp.',
  'the WiFi here is 1 bar',
  'brb haunting my ex',
  'does the vending machine take gratitude?',
  'I died doing what I loved: not this.',
  'who is Beth and why is she in charge',
  'this afterlife has a WAITING ROOM??',
  'I have been in line for 11 minutes and 1 existential crisis',
  'the snack bar only has raisins',
  'my ticket says #4827. the sign says #0002.',
  'is the plant... waving at me?',
  'I would like to speak to a manager. any manager. a fern, even.',
  'death took a PTO day??',
  'the temp seems nice. the temp seems 12.',
  'wait, if I am a soul, who is filing my taxes?',
  'the skeleton guards seem overqualified',
  'I heard the backlog purrs when happy. it is purring.',
  'someone put a knife on the roomba. again.',
  'Gerald has been here since 1987. Gerald IS the line now.'
];

export const TICKER_FLAVOR = [
  'NOW SERVING: REGRET',
  'NOW SERVING: GERALD (STILL)',
  'NOW SERVING: YOUR CALL IS IMPORTANT',
  'NOW SERVING: VIBES',
  'NOW SERVING: EVERYONE SIMULTANEOUSLY',
  'NOW SERVING: THAT ONE GUY WHO PUSHED'
];

export const CREDITS = [
  '<b>REAPER TEMP</b>',
  'Directed by: The Algorithm',
  'Souls provided by: You',
  'Stunts: One (1) Roomba, unlicensed',
  'Catering: Raisins (again)',
  'Special thanks: Beth, for believing in quotas',
  'No souls were harmed. Several were bonked.',
  'The Backlog was real. The Backlog is you. Goodnight.'
];
