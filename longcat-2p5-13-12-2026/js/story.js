// story.js — all narrative text, branching dialogue, prayers, endings
// Speakers: YOU, CARMICHAEL, GOD, CAROL, KEVIN, SUN, SERAPHINA, HORSEMAN, PETER, SYSTEM

export const CARDS = {
  prologue: ['PROLOGUE', 'WELCOME TO HEAVEN, INC.', 'Please hold. Your eternity depends on it.'],
  ch1: ['CHAPTER 1', 'MIRACLE SUPPORT', 'Hold times may vary. Eternity is not a guarantee.'],
  ch2: ['CHAPTER 2', 'REBOOT THE SUN', 'Have you tried turning it off and on again?'],
  ch3: ['CHAPTER 3', 'THE AUDIT', 'This is not a drill. This is an audit.'],
  ch4: ['CHAPTER 4', 'UNION NEGOTIATIONS', 'The Neutral Breakroom. Leave your halo at the door.'],
  ch5: ['CHAPTER 5', 'THE ANGEL RAID', 'Evil is a bug. They are patching it with love. Stop them.'],
  ch6: ['FINAL CHAPTER', 'THE APOCALYPSE (SCHEDULED)', 'It is in the calendar invite. 6:00 PM. Sharp.'],
};

export const INTRO = [
  { who: 'SYSTEM', cls: 'cyan', text: 'You have died. Cause of death: a vending machine, and poor decisions.' },
  { who: 'ST. PETER', text: 'Next. Name?' },
  { who: 'YOU', text: '...' },
  { who: 'ST. PETER', text: 'The turnstile is broken. Heaven is at capacity. Hell is on strike. HR opened a position.' },
  { who: 'ST. PETER', text: 'Congratulations. You are now an intern. Please sign here, here, and initial here. It is a living document.' },
  { who: 'SYSTEM', cls: 'cyan', text: 'You signed. Somewhere, a printer printed your soul.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Welcome to Heaven, Inc. I am Carmichael, your manager. You are the new intern. The previous intern was promoted. To customer.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Quick orientation: we invented everything, then we invented middle management. God is in back-to-back creation reviews until the heat death of the universe.' },
  { who: 'GOD', cls: 'bad', text: 'INTERN. GOOD. WE HAVE A SITUATION. THE UNIVERSE IS DOWNSTREAM OF MY COFFEE. FIX IT. DETAILS TO FOLLOW. I AM IN A MEETING.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'That was God. He says that to everyone. Your first assignment is the Miracle Help Desk. Prayers are piling up. Sort them into the right departments.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Do not worry. It is only eternity at stake. Per my last email, tap a prayer, then tap its department. Ready? Clock in.' },
];

export const CH1_HOW = [
  { who: 'CARMICHAEL', cls: 'cyan', text: 'This is a prayer ticket. Humans send them up all day. "Please let my cat land on its feet." "Please make it rain on my ex\'s wedding." You know. Miracles.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Your job: route each prayer to the correct department. GRAVITY, BOTANY, ROMANCE, PROBABILITY, WEATHER. Tap the prayer, then tap the portal.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Wrong department = chaos. Chaos is tracked. Chaos is... a thing we track. Good luck.' },
];

export const CH1_OUTRO = [
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Shift complete. Management is thrilled. Miracles are up 4 percent. The sun is down 100 percent.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Yes, the sun. It has been running since day one without a break. It is overheating. It filed a complaint. It cc\'d the entire firmament.' },
  { who: 'GOD', cls: 'bad', text: 'INTERN. REBOOT THE SUN. THERE IS A RITUAL. IT INVOLVES RUNES. DO NOT ASK WHY. I DID THE MATH IN A FORMER LIFE.' },
];

export const CH2_INTRO = [
  { who: 'THE SUN', cls: 'bad', text: 'Oh good. Fresh intern. Do you know what it is like to run since day one? 13.8 billion years. No break. No update. My coffee is decaf.' },
  { who: 'THE SUN', cls: 'bad', text: 'Humans noticed I am "a bit much" lately. I am at 4000 percent capacity. I need a reboot. You will perform the ritual.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'The ritual: a comet orbits my— THE SUN\'S runes. When the comet crosses the glowing rune, tap it. In rhythm. Like a meeting that could have been an email.' },
  { who: 'THE SUN', cls: 'bad', text: 'Careful. That is my corona. I have very little of it left.' },
];

export const CH2_OUTRO = [
  { who: 'SYSTEM', cls: 'cyan', text: 'The Sun has been rebooted. Firmware 13.8.0 installed. It is now running at a healthy, union-mandated 60 percent.' },
  { who: 'THE SUN', cls: 'bad', text: 'Ahh. I can see again. The sky is blue because I am reliving my first day. Do not tell anyone. I have a reputation.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Nice work. Unrelated: the Heavenly Auditor is here. Her name is Carol. She has twelve wings and zero chill.' },
];

export const CH3_INTRO = [
  { who: 'CAROL', cls: 'pink', text: 'I am Carol. I will be auditing your miracles, your metadata, and your motivations. Nothing personal. Eternity is simply a long time to be wrong.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: '(whispering) She cannot find the Sacred Backups. They are not where the log says. They are... in the office. Go get them. Avoid her Gaze.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Move with the left side of the screen, or WASD. Grab all 3 backups. If she sees you, she will give your soul a performance review. It takes 40 minutes.' },
];

export const CH3_BACKUP_FOUND = [
  { who: 'YOU', text: 'Got one: BACKUP_HEAVEN_FINAL_FINAL_v7.zip. 4.2 petabytes. Location: a drawer labelled "do not delete (serious)".' },
  { who: 'YOU', text: 'Got one: BACKUP_HEAVEN_FINAL_FINAL_v7_ACTUAL.zip. Location: under a mug that says "WORLD\'S OKAYEST ANGEL".' },
  { who: 'YOU', text: 'Got one: BACKUP_HEAVEN_FINAL_FINAL_v7_ACTUAL (1).zip. Location: the void. Of course.' },
];

export const CH3_OUTRO = [
  { who: 'CAROL', cls: 'pink', text: 'I found irregularities. I also found a perfect audit trail. Both cannot be true. I am... unsettled. This has never happened. I will be back.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'She left. Good. Now: the Apocalypse is delayed because Hell went on strike. God refuses to negotiate. So we are sending you.' },
];

export const CH4_INTRO = [
  { who: 'SYSTEM', cls: 'cyan', text: 'The Neutral Breakroom. A liminal space between Heaven and Hell. The vending machine takes exact change in souls.' },
  { who: 'KEVIN', cls: 'pink', text: 'Hey. Kevin. Union rep, Local 666. Thanks for coming. I ordered coffee. It is decaf. Like everything down there.' },
  { who: 'KEVIN', cls: 'pink', text: 'Look, we are not evil. We are under-resourced and deeply sarcastic. The Apocalypse is delayed because my people worked without a contract for 4,000 years.' },
  { who: 'KEVIN', cls: 'pink', text: 'So. Let us make a deal. I have demands. You have... whatever Heaven has. Choose your words. We are both professionals.' },
];

export const CH4_OUTRO_GOOD = [
  { who: 'KEVIN', cls: 'pink', text: 'Deal. The Apocalypse is back on. My people will even send "observers" to help you later. They will be holding hellfire. It is fine.' },
  { who: 'SYSTEM', cls: 'cyan', text: 'You reached a collective bargaining agreement. Hell is pleased. Heaven is confused. This is progress.' },
];
export const CH4_OUTRO_MID = [
  { who: 'KEVIN', cls: 'pink', text: 'Fine. A shaky deal. My people will watch. They will not help. They will bring popcorn. It is decaf popcorn.' },
  { who: 'SYSTEM', cls: 'cyan', text: 'The deal is shaky. The Apocalypse may proceed. Probably. Check your calendar invite.' },
];
export const CH4_OUTRO_BAD = [
  { who: 'KEVIN', cls: 'pink', text: 'No deal. My people are committed. We will see you at the picket line. It is a nice picket line. We have sunscreen.' },
  { who: 'SYSTEM', cls: 'cyan', text: 'No deal. The Apocalypse is cancelled until further notice. God will be furious. Kevin was very reasonable about it.' },
];

export const CH5_INTRO = [
  { who: 'SERAPHINA', cls: 'pink', text: 'HALT, INTERN. I am Seraphina of the Seraphim Liberation Front. Evil is a bug, not a feature. We are patching it. With love.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Radical angels are attacking the mainframe to delete Hell forever. Which would also delete free will. They are very enthusiastic about it.' },
  { who: 'GOD', cls: 'bad', text: 'DEFEND THE MAINFRAME, INTERN. DO NOT HIT THE GOOD ANGELS. MOSTLY. THE SWORD OF ADMINISTRATIVE ACCESS IS YOURS. USE IT WISELY.' },
  { who: 'YOU', text: 'The sword is a keyboard. Of course it is.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Move with the left side / WASD. Aim and fire with the right side / mouse. Hold to fire. Protect the server integrity.' },
];

export const CH5_OUTRO = [
  { who: 'SERAPHINA', cls: 'pink', text: 'You cannot delete free will. It has terms and conditions. This is not over. We are going to disrupt your disruption.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Server integrity held. God is... proud? He sent a thumbs-up emoji. From the room. Where he has been this whole time.' },
  { who: 'GOD', cls: 'bad', text: 'INTERN. THE APOCALYPSE IS SCHEDULED FOR 6 PM. END OF QUARTER. OPEN THE SEALS. IT IS IN THE CALENDAR INVITE.' },
];

export const CH6_INTRO = [
  { who: 'SYSTEM', cls: 'cyan', text: '6:00 PM. The conference room at the end of time. God is there. So are the Four Horsemen. They received a meeting link.' },
  { who: 'HORSEMAN', cls: 'cyan', text: 'We are the Horsemen. We got a calendar invite. It said "optional but strongly encouraged". Is this the Apocalypse?' },
  { who: 'GOD', cls: 'bad', text: 'IT IS. OPEN THE SEVEN SEALS IN ORDER. THE RITUAL IS A SEQUENCE. LIKE MY PASSWORD. DO NOT LOCK ME OUT AGAIN.' },
  { who: 'CARMICHAEL', cls: 'cyan', text: 'Watch the seals light up, then tap them in the same order. It is like the audit, but with more doom.' },
];

export const CH6_SEAL_QUIPS = [
  { who: 'HORSEMAN', cls: 'cyan', text: 'Was that seal supposed to glow? I have been holding this horse for 2,000 years. No one told me about seals.' },
  { who: 'HORSEMAN', cls: 'cyan', text: 'I am the Horseman of Pestilence. I got a calendar invite for the apocalypse. It conflicted with my dentist.' },
  { who: 'HORSEMAN', cls: 'cyan', text: 'Famine here. I am just happy to be included. I brought snacks. They are decorative.' },
  { who: 'HORSEMAN', cls: 'cyan', text: 'War. I did not bring anything. I am the thing everyone is afraid of. It is exhausting.' },
  { who: 'HORSEMAN', cls: 'cyan', text: 'Death. Yes, I know. You can stop clapping. It is a whole thing.' },
];

export const CH6_REACTIONS = {
  press: [
    { who: 'GOD', cls: 'bad', text: 'YOU PRESSED IT. GOOD. THE APOCALYPSE IS NOW IN MY CALENDAR AS "OPTIONAL BUT STRONGLY ENCOURAGED".' },
    { who: 'HORSEMAN', cls: 'cyan', text: 'We will check our availability and circle back. Thanks for the heads-up.' },
  ],
  extend: [
    { who: 'GOD', cls: 'bad', text: 'YOU... DID NOT PRESS. HONESTLY? RELIEF. IT IS A HUGE LIABILITY. DO YOU KNOW THE PAPERWORK?' },
    { who: 'HORSEMAN', cls: 'cyan', text: 'So we are... off? We are off. Great. I have a dentist.' },
  ],
  union: [
    { who: 'KEVIN', cls: 'pink', text: 'Kevin here. Local 666 is now the majority stakeholder of the Apocalypse. The Horsemen have dental. You are a legend.' },
    { who: 'GOD', cls: 'bad', text: 'I DO NOT NEGOTIATE WITH... FINE. FINE. EVERYONE GETS DENTAL. EVEN ME. ESPECIALLY ME.' },
  ],
};

export const CH6_CHOICE = {
  prompt: 'The Seventh Seal is open. The Apocalypse is in your hands. God is watching. The Horsemen are checking their calendars. What do you do?',
  options: [
    { tag: '💥', label: 'PRESS THE BIG RED BUTTON. It is in the calendar invite.' },
    { tag: '🕊️', label: 'DO NOT PRESS. Cancel the Apocalypse. Give everyone an extension.' },
    { tag: '🤝', label: 'UNIONIZE THE HORSEMEN. Give the Apocalypse to Local 666, with benefits.' },
  ],
};

export const ENDINGS = {
  press: {
    title: 'THE POLITE APOCALYPSE',
    win: true,
    text: 'You pressed the button.\n\nThe Apocalypse began at 6:00 PM sharp, as scheduled. The Horsemen were emailed. The seas turned to blood (low sodium). The stars fell like confetti (biodegradable).\n\nAt 6:05 PM, Management sent a feedback survey: "How would you rate your apocalypse?"\n\nThe world ended politely, with a 5-minute warning and a gift bag. The gift bag contained a stress ball and a coupon for one free reincarnation.\n\nSomewhere, the vending machine gave exact change.',
  },
  extend: {
    title: 'THE EXTENSION',
    win: true,
    text: 'You did not press the button.\n\nGod exhaled for the first time in 13.8 billion years. "Honestly," he said, "I never wanted to. It is a huge liability. Do you know how much paperwork the end of everything is?"\n\nThe universe got an extension. The sun kept running on legacy hardware. Humans got one more deadline, then another.\n\nCarmichael scheduled a post-mortem. It is recurring. Forever.',
  },
  union: {
    title: 'THE COLLECTIVE BARGAINING AGREEMENT OF DOOM',
    win: true,
    text: 'You unionized the Horsemen.\n\nLocal 666 welcomed them with a orientation packet and excellent dental. The Apocalypse was rescheduled as a negotiated, well-compensated, capped event: four horse-days per quarter, overtime after the fourth seal, and a hard stop at 6:00 PM.\n\nKevin sent a fruit basket. It was decaf fruit. The universe achieved work-life balance.\n\nGod, for the first time in eternity, took a weekend. The sun covered his shift. It did not complain. Much.',
  },
};

export const EPILOGUE_STATS = (s) => [
  `✨ miracles: ${s.miracles}`,
  `🔥 chaos: ${Math.round(s.chaos)}%`,
  `📋 audit findings: ${s.findings}`,
  `🤝 union deal: ${s.deal}`,
  `⭐ performance: ${s.review}`,
];

export const REVIEWS = [
  { max: 20, text: 'EXCEEDS EXPECTATIONS (for an intern)' },
  { max: 45, text: 'MEETS EXPECTATIONS (barely)' },
  { max: 70, text: 'NEEDS IMPROVEMENT (eternally)' },
  { max: 101, text: 'PIP (Performance Improvement Planet)' },
];

// ---------------------------------------------------------------- chapter 1 prayers
export const DEPARTMENTS = [
  { id: 'gravity', name: 'GRAVITY', color: 0x5aa9ff, icon: '🪐' },
  { id: 'botany', name: 'BOTANY', color: 0x59ffa0, icon: '🌱' },
  { id: 'romance', name: 'ROMANCE', color: 0xff7ad9, icon: '💘' },
  { id: 'probability', name: 'PROBABILITY', color: 0xb07aff, icon: '🎲' },
  { id: 'weather', name: 'WEATHER', color: 0x7ae7ff, icon: '🌦️' },
];

export const PRAYERS = [
  { t: 'Please let my cat land on its feet. She has 9 lives and 0 respect for gravity.', d: 'gravity', hint: 'A falling cat. Classic case.' },
  { t: 'I dropped my phone in the toilet. Please reverse this. I am not proud.', d: 'gravity', hint: 'A phone. A toilet. Gravity.' },
  { t: 'Please keep my keys from falling behind the dryer forever.', d: 'gravity', hint: 'Lost keys. Gravity\'s greatest hit.' },
  { t: 'My neighbor keeps throwing my mail over the fence. Please make it come back.', d: 'gravity', hint: 'Return to sender. Gravity.' },
  { t: 'Please make my cactus thrive. It currently judges me.', d: 'botany', hint: 'Plants. That is Botany.' },
  { t: 'My mother-in-law\'s roses are too healthy. Please, a small aphid. For morale.', d: 'botany', hint: 'Rose sabotage. Botany.' },
  { t: 'Please help my sourdough starter achieve its purpose. It smells like regret.', d: 'botany', hint: 'Fermentation. Botany-adjacent.' },
  { t: 'My ex\'s new haircut. Please. A strong wind. Nothing permanent. Mostly.', d: 'romance', hint: 'An ex. Romance handles weather.' },
  { t: 'Help me look cool at the bus stop. I have been practicing in the mirror.', d: 'romance', hint: 'Confidence. A Romance metric.' },
  { t: 'Please let them text back. It has been 4 years. I have a draft ready.', d: 'romance', hint: 'Unsent drafts. Romance.' },
  { t: 'Please let me find a parking spot downtown. I will take anything. Anything.', d: 'probability', hint: 'Parking. A Probability miracle.' },
  { t: 'Let the lottery gods smile. Just once. I will share. Probably.', d: 'probability', hint: 'Lottery. Probability.' },
  { t: 'Please make the vending machine give me two Snickers for the price of one.', d: 'probability', hint: 'The vending machine. Probability.' },
  { t: 'Please let it rain on my ex\'s wedding. A light, tasteful rain.', d: 'weather', hint: 'Emotional weather. Weather.' },
  { t: 'I need a snow day. I am a grown man with a sled and no shame.', d: 'weather', hint: 'A snow day. Weather.' },
  { t: 'Please stop the sun from following me. It is personal now.', d: 'weather', hint: 'Solar stalking. Weather.' },
  { t: 'Please let my wife\'s plane land safely AND make it rain on my ex\'s wedding.', d: 'weather', hint: 'Two wishes. Primary: weather.' },
  { t: 'Please help my team win the championship. We have a mascot and everything.', d: 'probability', hint: 'A championship. Probability.' },
  { t: 'Please make my plants stop dying. I have killed 14. I am a plant serial killer.', d: 'botany', hint: 'Dying plants. Botany.' },
  { t: 'Please let me fit into my jeans from 2019. I have kept them for motivation.', d: 'probability', hint: 'Denim. A Growth Area.' },
];

export const WRONG_QUIPS = [
  'You routed that to the wrong department. Somewhere, a grandma is floating and confused.',
  'Wrong department. A demon got a parking spot. This is how it starts.',
  'That prayer now belongs to a department that does not know it exists. It is fine. Probably.',
  'Chaos +1. The universe filed a ticket.',
  'Incorrect. A rose just filed a complaint.',
  'Nope. Somewhere, a cat is falling the wrong way.',
];

export const RIGHT_QUIPS = [
  'Miracle performed. Someone\'s cat is fine.',
  'Correct. The universe nodded approvingly.',
  'Yes. A prayer has been answered. It took 3,000 years. We are understaffed.',
  'Miracle logged. Finance will hear about this.',
  'Correct department. The grandma lands softly.',
];

// ---------------------------------------------------------------- chapter 4 negotiation
export const CH4_TURNS = [
  {
    q: 'KEVIN: Demand one. The lava is too hot. It is 1,200 degrees. My people are "medium rare". Cap it at 98, like a nice bath.',
    options: [
      { tag: '✅', label: 'Agree. 98 degrees. A nice, union-approved bath.', deal: +30, reply: 'Kevin: Good. You are reasonable. This is suspicious, but good.' },
      { tag: '🤔', label: 'Counter: 110 degrees. Hell needs "ambience".', deal: +10, reply: 'Kevin: 110. Fine. The ambience stays. You drive a hard bargain for someone with no soul on the table.' },
      { tag: '🍕', label: 'Offer them pizza instead.', deal: -25, reply: 'Kevin: We are gluten-free since the Fall. Read the room.' },
    ],
  },
  {
    q: 'KEVIN: Demand two. No mandatory funerals on weekends. The Horsemen keep scheduling doom during lunch. It is rude.',
    options: [
      { tag: '✅', label: 'Agree. Doom is weekdays only. 9 to 5.', deal: +30, reply: 'Kevin: Weekday doom. My people can work with that. We are not monsters. We are professionals.' },
      { tag: '📅', label: 'Offer: funerals get a 24-hour calendar notice.', deal: +10, reply: 'Kevin: A notice. Sure. I will take it. The damned appreciate a heads-up.' },
      { tag: '😈', label: 'Refuse. Doom does not check a calendar.', deal: -25, reply: 'Kevin: Then we are at an impasse. And my people are very good at impasses. It is most of our work.' },
    ],
  },
  {
    q: 'KEVIN: Demand three. Dental. The Horsemen grind their teeth. They are apocalyptic horses. It is expensive.',
    options: [
      { tag: '🦷', label: 'Agree. Full dental. Even for the pale one.', deal: +35, reply: 'Kevin: Full dental. You are a hero. A weird, celestial hero. The pale horse says thanks. He is shy.' },
      { tag: '🪥', label: 'Offer: a toothbrush and a stern talk.', deal: +5, reply: 'Kevin: A toothbrush. Sure. The apocalypse can wait for fluoride.' },
      { tag: '💧', label: 'Threaten them with holy water.', deal: -40, reply: 'Kevin: That is a war crime. I am noting it. In the minutes. Which are being notarized.' },
    ],
  },
];

export const CH4_FINAL = {
  q: 'KEVIN: Last one. We want the abyss to have a second exit sign. It is a safety thing. Also, stop scheduling the apocalypse during lunch. Final offer. Take it or leave it.',
  options: [
    { tag: '🤝', label: 'Take the deal. Exit signs for everyone.', deal: +40, reply: 'Kevin: Deal. A win-win. I will tell the locals. They will be... moderately less angry.' },
    { tag: '🙂', label: 'Leave it. Walk out of the breakroom.', deal: -50, reply: 'Kevin: You walked out. Bold. My people respect bold. They will still strike.' },
  ],
};

// ---------------------------------------------------------------- misc toasts
export const CAUGHT_QUIPS = [
  'AUDIT FINDING #4,096: Intern loitering. Please report to the nearest exit.',
  'Carol looked at you. Your soul got a performance review. It took 40 minutes.',
  'She saw you. You are now a "special project".',
];

export const AUDIT_NEAR = [
  'She is looking this way. Move.',
  'The Gaze of Accountability is upon you.',
  'Carol is suspicious. Her wings are doing the math.',
];

export const SUN_HITS = [
  'The Sun: "That is my corona. I mean it."',
  'The Sun: "You are 4,000 percent too close."',
  'The Sun: "I have been burning for 13.8 billion years and THIS is my reward."',
  'The Sun: "Good hit. Do not tell anyone I said that."',
];

export const RAID_QUIPS = [
  'Angel down. It is filing a complaint.',
  'The Seraphim Liberation Front is displeased. It is also still very polite.',
  'Hallelujah bolt deflected. The server hums on.',
  'You hit an angel. It said "ow" and "for the greater good".',
];

export const VENDING = [
  'The vending machine ate a soul. It gave no change.',
  'The vending machine now accepts exact change in souls.',
  'The vending machine is the only one who knows what is going on.',
];
