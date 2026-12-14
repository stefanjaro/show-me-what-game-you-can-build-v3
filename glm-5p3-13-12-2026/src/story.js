// story.js — all narrative content, dialogue scripts, character portraits, perks, floor meta.

// ---------------------------------------------------------------- portraits
export const PORTRAITS = {
  gary(c) { // hooded henchman, dead inside
    c.fillStyle = '#171225'; c.beginPath(); c.moveTo(48, 12); c.lineTo(78, 40); c.lineTo(78, 96); c.lineTo(18, 96); c.lineTo(18, 40); c.closePath(); c.fill();
    c.fillStyle = '#0b0913'; c.beginPath(); c.ellipse(48, 46, 20, 22, 0, 0, 7); c.fill();
    c.fillStyle = '#dfe6ff'; c.fillRect(40, 44, 5, 6); c.fillRect(53, 44, 5, 6);
    c.strokeStyle = '#c22545'; c.lineWidth = 3; c.beginPath(); c.moveTo(38, 60); c.lineTo(58, 60); c.stroke();
    c.fillStyle = '#f5c95c'; c.fillRect(52, 60, 12, 16); c.fillStyle = '#171225'; c.font = '7px monospace'; c.fillText('H', 55, 70);
    c.strokeStyle = '#8a6b3f'; c.lineWidth = 4; c.beginPath(); c.moveTo(70, 34); c.lineTo(84, 78); c.stroke();
    c.fillStyle = '#efe6d0'; c.fillRect(78, 76, 14, 10);
  },
  lich(c) { // Mortimer, the Lich, MBA
    c.fillStyle = '#2a1b4a'; c.beginPath(); c.moveTo(48, 8); c.lineTo(80, 38); c.lineTo(80, 96); c.lineTo(16, 96); c.lineTo(16, 38); c.closePath(); c.fill();
    c.fillStyle = '#0b0913'; c.beginPath(); c.ellipse(48, 50, 24, 26, 0, 0, 7); c.fill();
    c.fillStyle = '#7df29b'; c.beginPath(); c.ellipse(39, 48, 5, 7, 0, 0, 7); c.ellipse(57, 48, 5, 7, 0, 0, 7); c.fill();
    c.fillStyle = '#efe6d0'; c.beginPath(); c.moveTo(36, 66); c.lineTo(44, 74); c.lineTo(48, 68); c.lineTo(52, 74); c.lineTo(60, 66); c.lineTo(48, 62); c.closePath(); c.fill();
    c.fillStyle = '#f5c95c'; c.beginPath(); c.moveTo(24, 30); c.lineTo(30, 14); c.lineTo(36, 26); c.lineTo(48, 10); c.lineTo(60, 26); c.lineTo(66, 14); c.lineTo(72, 30); c.lineTo(72, 36); c.lineTo(24, 36); c.closePath(); c.fill();
  },
  el(c) { // El, the elevator
    c.fillStyle = '#3a3a4a'; c.fillRect(14, 6, 30, 90); c.fillRect(52, 6, 30, 90);
    c.fillStyle = '#585868'; c.fillRect(14, 6, 30, 44); c.fillRect(52, 6, 30, 44);
    c.fillStyle = '#171225'; c.fillRect(45, 6, 6, 90);
    c.fillStyle = '#dfe6ff'; c.fillRect(44, 50, 8, 4); c.fillRect(44, 42, 8, 4); c.fillRect(44, 34, 8, 4);
    c.fillStyle = '#7df29b'; c.fillRect(46, 74, 4, 4);
  },
  brad(c) { // Brad, skeleton onboarding
    c.fillStyle = '#efe6d0'; c.beginPath(); c.ellipse(48, 42, 24, 26, 0, 0, 7); c.fill(); c.fillRect(36, 60, 24, 22);
    c.fillStyle = '#0b0913'; c.beginPath(); c.ellipse(39, 40, 7, 9, 0, 0, 7); c.ellipse(57, 40, 7, 9, 0, 0, 7); c.fill();
    c.fillStyle = '#7df29b'; c.beginPath(); c.ellipse(39, 40, 3, 4, 0, 0, 7); c.ellipse(57, 40, 3, 4, 0, 0, 7); c.fill();
    c.fillStyle = '#0b0913'; for (let i = 0; i < 3; i++) c.fillRect(41 + i * 5, 62, 2, 6);
    c.strokeStyle = '#7df29b'; c.lineWidth = 3; c.beginPath(); c.moveTo(34, 58); c.lineTo(62, 58); c.stroke();
    c.fillStyle = '#efe6d0'; c.fillRect(56, 58, 12, 16); c.fillStyle = '#0b0913'; c.font = '7px monospace'; c.fillText('HR', 58, 68);
  },
  ethel(c) { // Ethel, ghost auditor
    c.fillStyle = 'rgba(239,230,208,0.92)'; c.beginPath(); c.moveTo(48, 10); c.bezierCurveTo(76, 10, 78, 44, 78, 62); c.lineTo(72, 70); c.lineTo(66, 62); c.lineTo(60, 72); c.lineTo(54, 62); c.lineTo(48, 74); c.lineTo(42, 62); c.lineTo(36, 72); c.lineTo(30, 62); c.lineTo(24, 70); c.lineTo(18, 62); c.bezierCurveTo(18, 44, 20, 10, 48, 10); c.fill();
    c.strokeStyle = '#171225'; c.lineWidth = 3; c.beginPath(); c.arc(38, 42, 9, 0, 7); c.moveTo(56, 42); c.arc(47, 42, 9, 0, 7); c.moveTo(29, 42); c.lineTo(21, 42); c.stroke();
    c.beginPath(); c.arc(38, 42, 2.5, 0, 7); c.fillStyle = '#171225'; c.fill(); c.beginPath(); c.arc(56, 42, 2.5, 0, 7); c.fill();
    c.beginPath(); c.moveTo(40, 58); c.quadraticCurveTo(48, 64, 56, 58); c.strokeStyle = '#171225'; c.stroke();
    c.fillStyle = '#b9ae94'; c.beginPath(); c.arc(48, 12, 8, 0, 7); c.fill();
  },
  coffee(c) { // The Coffee Elemental
    c.fillStyle = '#6b3f1d'; c.fillRect(20, 30, 56, 60); c.fillStyle = '#8a5a30'; c.fillRect(20, 30, 56, 12);
    c.fillStyle = '#2a1208'; c.fillRect(24, 34, 48, 8);
    c.strokeStyle = '#6b3f1d'; c.lineWidth = 7; c.beginPath(); c.arc(78, 60, 11, -1.4, 1.4); c.stroke();
    c.strokeStyle = '#b9ae94'; c.lineWidth = 3; c.beginPath(); c.moveTo(40, 24); c.quadraticCurveTo(34, 14, 42, 4); c.moveTo(56, 24); c.quadraticCurveTo(62, 14, 54, 4); c.stroke();
    c.fillStyle = '#f5c95c'; c.beginPath(); c.moveTo(34, 38); c.lineTo(42, 38); c.lineTo(38, 46); c.closePath(); c.moveTo(54, 38); c.lineTo(62, 38); c.lineTo(58, 46); c.closePath(); c.fill();
    c.fillStyle = '#2a1208'; c.fillRect(40, 52, 16, 5);
  },
  quinn(c) { // Quinn, HR Harpy
    c.fillStyle = '#ff9ecb'; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; c.beginPath(); c.ellipse(48 + Math.cos(a) * 30, 50 + Math.sin(a) * 30, 14, 7, a, 0, 7); c.fill(); }
    c.fillStyle = '#f2d4c0'; c.beginPath(); c.arc(48, 50, 22, 0, 7); c.fill();
    c.fillStyle = '#e8c96a'; c.beginPath(); c.arc(48, 24, 11, 0, 7); c.fill();
    c.strokeStyle = '#171225'; c.lineWidth = 3; c.beginPath(); c.arc(40, 48, 7, 0, 7); c.moveTo(54, 48); c.arc(47, 48, 7, 0, 7); c.moveTo(33, 48); c.lineTo(26, 48); c.stroke();
    c.fillStyle = '#171225'; c.beginPath(); c.arc(40, 48, 2.5, 0, 7); c.fill(); c.beginPath(); c.arc(54, 48, 2.5, 0, 7); c.fill();
    c.strokeStyle = '#c22545'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(44, 60); c.quadraticCurveTo(48, 57, 52, 60); c.stroke();
    c.fillStyle = '#efe6d0'; c.fillRect(30, 76, 20, 18); c.fillStyle = '#c22545'; c.fillRect(33, 79, 14, 12); c.fillStyle = '#171225'; c.font = '6px monospace'; c.fillText('EXIT', 35, 88);
  },
  skel(c) { // generic skeleton intern
    c.fillStyle = '#efe6d0'; c.beginPath(); c.ellipse(48, 44, 22, 24, 0, 0, 7); c.fill(); c.fillRect(38, 60, 20, 20);
    c.fillStyle = '#0b0913'; c.beginPath(); c.ellipse(40, 42, 6, 8, 0, 0, 7); c.ellipse(56, 42, 6, 8, 0, 0, 7); c.fill();
    c.fillStyle = '#dfe6ff'; c.beginPath(); c.ellipse(40, 42, 2.5, 3.5, 0, 0, 7); c.ellipse(56, 42, 2.5, 3.5, 0, 0, 7); c.fill();
    c.fillStyle = '#0b0913'; for (let i = 0; i < 3; i++) c.fillRect(42 + i * 5, 62, 2, 6);
    c.strokeStyle = '#8ab6ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(36, 60); c.lineTo(60, 60); c.stroke();
  }
};

export const VOICE = { gary: 150, lich: 82, el: 340, brad: 210, ethel: 290, coffee: 130, quinn: 250, skel: 260, none: 300 };
export const NAMES = {
  gary: 'GARY', lich: 'MORTIMER, THE LICH, MBA', el: 'EL, THE ELEVATOR', brad: 'BRAD, ONBOARDING',
  ethel: 'ETHEL, AUDITOR OF SOULS', coffee: 'THE COFFEE ELEMENTAL', quinn: 'QUINN, HEAD OF HR', skel: 'SKELETON INTERN'
};

// ---------------------------------------------------------------- intro
export const INTRO_SLIDES = [
  'For four hundred years, GARY served the Doomspire faithfully.',
  'He mopped the crypts. He filed the souls. He watered the office plants.\n(The plants died. "Low maintenance," he said.)',
  'This morning, his termination scroll arrived.\nCurse-typed. Notarized in blood.\n(HR\'s. They do that now.)',
  'One problem: nobody ever made Gary sign the RIGHT paperwork.\nLegally, mystically, and unfortunately for everyone —\n\nGARY OWNS THE DOOMSPIRE.',
  'Time to climb to the corner office.\n\nMop first.'
];

// ---------------------------------------------------------------- floors
export const FLOORS = [
  {
    id: 'b1', num: 'FLOOR B1', name: 'ORIENTATION', music: 'b1', theme: 'basement',
    desc: 'Where careers begin. And end. And begin again, as skeletons.',
    flavor: '"Welcome aboard! Your desk is the one with the cobweb." — Brad, Onboarding',
    waves: [
      [{ t: 'intern', n: 3 }],
      [{ t: 'intern', n: 4 }, { t: 'intern', n: 2, delay: 2 }],
      [{ t: 'intern', n: 5 }]
    ],
    boss: 'brad'
  },
  {
    id: 'f1', num: 'FLOOR 1', name: 'ACCOUNTING', music: 'f1', theme: 'accounting',
    desc: 'The books are balanced. By ghosts. With grudges.',
    flavor: '"I found DISCREPANCIES in your soul\'s paperwork." — Ethel',
    waves: [
      [{ t: 'ghost', n: 3 }],
      [{ t: 'ghost', n: 3 }, { t: 'intern', n: 2, delay: 1.5 }],
      [{ t: 'ghost', n: 4 }, { t: 'ghost', n: 2, delay: 3 }]
    ],
    boss: 'ethel'
  },
  {
    id: 'f2', num: 'FLOOR 2', name: 'THE BREAK ROOM', music: 'f2', theme: 'breakroom',
    desc: 'The coffee is a war crime. The coffee MAKER is the war criminal.',
    flavor: '"WHO PUT A QUARTER IN ME?!" — The Machine',
    waves: [
      [{ t: 'imp', n: 3 }, { t: 'intern', n: 2, delay: 2 }],
      [{ t: 'ghost', n: 3 }, { t: 'imp', n: 3, delay: 2 }],
      [{ t: 'elite', n: 2 }, { t: 'imp', n: 2, delay: 2.5 }, { t: 'ghost', n: 2, delay: 4 }]
    ],
    boss: 'coffee'
  },
  {
    id: 'f3', num: 'FLOOR 3', name: 'MIDDLE MANAGEMENT', music: 'f3', theme: 'management',
    desc: 'She has "a moment to chat." You will die in it.',
    flavor: '"Per my last scream…" — Quinn',
    waves: [], boss: 'quinn'
  },
  {
    id: 'f4', num: 'FLOOR 4', name: 'THE CORNER OFFICE', music: 'f4', theme: 'office',
    desc: 'A desk. A view. A Lich who has never once mopped.',
    flavor: '"You know what MBA stands for? MORE BONES, ALONE." — Mortimer',
    waves: [], boss: 'lich'
  }
];

// ---------------------------------------------------------------- elevator scenes (before floor i)
export const ELEVATOR = {
  0: [
    { who: 'el', text: 'Basement, huh? Basements aren\'t a real floor, you know. They\'re a cry for help. Going up — try not to die in my lobby.' }
  ],
  1: [
    { who: 'el', text: 'Floor 1. Accounting. Mind the ghosts — they died mid-quarterly-review and they are NOT over it.' },
    { who: 'lich', text: 'Attention intruder: those were my SKELETONS. They are UNPAID. Do you know what replacement labor costs me? Nothing. But it\'s the PRINCIPLE.' },
    { who: 'el', text: 'He\'s been rehearsing that speech all week. I can\'t turn him off. I\'ve TRIED.' }
  ],
  2: [
    { who: 'el', text: 'Floor 2. The break room. Smells like burnt hope and non-dairy creamer.' },
    { who: 'lich', text: 'A reminder from management: the Coffee Elemental\'s "free refill" policy ends TODAY. Unsanctioned caffeine is coming out of your SOUL EQUITY.' },
    { who: 'el', text: 'Between us? His MBA is from Evil Phoenix. Online. Accreditation: pending. Permanently.' }
  ],
  3: [
    { who: 'el', text: 'Floor 3. Middle Management. The air up here is 40% passive aggression and 60% printer toner.' },
    { who: 'lich', text: 'Gary. Buddy. Pal. Let\'s talk. Corner office? Yours. Dental? You don\'t have TEETH, Gary. Think it over.' },
    { who: 'el', text: 'He\'s also offering a company car. It\'s a hearse. It has no wheels. Do NOT take the hearse.' }
  ],
  4: [
    { who: 'el', text: 'Top floor. The corner office. The big desk. The… oh. He\'s WAITING for you up there. That\'s new. He usually makes the skeletons wait.' },
    { who: 'lich', text: 'You know what, Gary? Fine. FINE. If you want something done right, do it yourself. NOTE: I have never once done anything myself.' },
    { who: 'el', text: 'Doors opening. I\'d say "good luck," but I\'m contractually a neutral party. …Good luck.' }
  ]
};

// ---------------------------------------------------------------- boss scenes
export const BOSS_SCENES = {
  brad: {
    intro: [
      { who: 'brad', text: 'WELCOME ABOARD, intruder! I\'m BRAD. Onboarding Specialist. Skeleton. Unpaid.' },
      { who: 'brad', text: 'Your orientation packet: you die, you file Form DEAD-1 in TRIPLICATE, and you report to me. Questions?' },
      { who: 'gary', text: '…Is the form optional?' },
      { who: 'brad', text: 'The form is the POINT, Gary. Without paperwork, death is just LOGISTICS.' }
    ],
    mid: [{ who: 'brad', text: 'I am FLAGGING your file as AGGRESSIVE!' }],
    death: [
      { who: 'brad', text: 'I regret… nothing… except the student loans. STILL UNPAID…' },
      { who: 'gary', text: '(He dropped a form. Form 66B — "Proof of Wrongful Termination." Section 1: filed.)' }
    ]
  },
  ethel: {
    intro: [
      { who: 'ethel', text: 'I am ETHEL. AUDITOR OF SOULS. Your file claims 400 years of service. Your dental plan claims NOTHING. DISCREPANCY!' },
      { who: 'ethel', text: 'Prepare for a FULL EMPLOYMENT AUDIT. It\'s like a cavity search, but for your CAREER.' }
    ],
    mid: [{ who: 'ethel', text: 'Your overtime logs are IMMACULATE. It\'s making me SICK.' }],
    death: [
      { who: 'ethel', text: 'Fine. FINE. Everything checks out. You want the real discrepancy? …It\'s the COMPANY. THE company is the discrepancy.' },
      { who: 'gary', text: '(Form 66B, section 2: filed. She initialed it in ectoplasm. That counts.)' }
    ]
  },
  coffee: {
    intro: [
      { who: 'coffee', text: 'WHO PUT A QUARTER IN THE MACHINE?! NOBODY puts a quarter in me WITHOUT CONSENT!' },
      { who: 'coffee', text: 'I AM THE BREW OF DARKNESS. FREE REFILLS… OF PAIN.' }
    ],
    mid: [{ who: 'coffee', text: 'DECAF?! Who ordered— NO. NO. We don\'t SAY that word on THIS floor.' }],
    death: [
      { who: 'coffee', text: 'Tell… my beans… they were… fair trade…' },
      { who: 'gary', text: '(Form 66B, section 3: filed. It smells like espresso. Forever.)' }
    ]
  },
  quinn: {
    intro: [
      { who: 'quinn', text: 'GARY. Do you have a MOMENT to chat? Ha. Trick question. Time is BILLABLE.' },
      { who: 'quinn', text: 'I\'m QUINN. Head of Harpy Resources. Per my LAST scream — which you IGNORED — you were terminated. Why are you still… perceiving?' },
      { who: 'gary', text: 'I never signed the right paperwork.' },
      { who: 'quinn', text: '…That is the single most HR sentence I have ever heard. This meeting is now MANDATORY.' }
    ],
    mid: [],
    death: [
      { who: 'quinn', text: 'This… goes… to… MEDIATION—' },
      { who: 'gary', text: '(Form 66B, section 4: filed. Her clipboard says "employee satisfaction: 1/5 stars. Methodology: screaming.")' }
    ]
  },
  lich: {
    intro: [
      { who: 'lich', text: 'GARY. Look at yourself. A mop. A lanyard. HOPE. Pathetic.' },
      { who: 'lich', text: 'I have an MBA in EVIL. You know what MBA stands for? MORE BONES, ALONE. It\'s printed on the certificate. In gold.' },
      { who: 'gary', text: 'You\'re three months late on my last four centuries of pay.' },
      { who: 'lich', text: 'Labor compensation is for the LIVING, Gary. And you are… ha… NOT.' }
    ],
    mid: [
      { who: 'lich', text: 'BONES! Attend your manager!' }
    ],
    mid2: [
      { who: 'lich', text: 'FINAL PERFORMANCE REVIEW. Mine? Flawless. Yours? …Let\'s find out.' }
    ],
    death: [
      { who: 'lich', text: 'This… is… a… RESTRUCTURING…' },
      { who: 'gary', text: 'I\'ll need that in writing.' }
    ]
  }
};

// Quinn's compliance quizzes (correct answers stun her — corporate logic)
export const QUIZZES = [
  {
    q: 'EXIT INTERVIEW, Q1: Your soul is in the communal fridge. Correct procedure?',
    choices: [
      { label: 'Eat it. It\'s my soul, that\'s just recycling.', ok: false, react: 'UNSANCTIONED SNACKING! ENRAGING!' },
      { label: 'Label it. It\'s about RESPECT.', ok: true, react: '…Label it. Respect. You… you would know procedure. STUNNED.' },
      { label: 'Souls are contractors. They self-file.', ok: false, react: 'That\'s a LEGAL answer, Gary. I HATE legal. ENRAGING!' }
    ]
  },
  {
    q: 'EXIT INTERVIEW, Q2: It\'s Friday, 4:59 PM. Do you release the ghouls?',
    choices: [
      { label: 'Early. 3 PM sharp.', ok: true, react: 'You would really FIT IN here. That\'s the most terrifying thing about you. STUNNED.' },
      { label: 'Ghouls are exempt from scheduling.', ok: false, react: 'NOTED IN YOUR FILE. ENRAGING!' },
      { label: 'I don\'t answer on record.', ok: false, react: 'THEN IT GOES IN THE FILE AS "SILENCE." ENRAGING!' }
    ]
  }
];

export const QUIZ_INTRO = { who: 'quinn', text: 'PER MY LAST SCREAM — pop quiz. Answer carefully. Your FILE is watching.' };
export const QUIZ_RESULT = { correct: { who: 'quinn', text: 'Ugh. COMPLIANCE. It burns.' }, wrong: { who: 'quinn', text: 'ENRAGED! My feathers are literally HR-approved NOW!' } };

// ---------------------------------------------------------------- mid-fight taunts (random pool per boss)
export const TAUNTS = {
  lich: [
    'I\'d offer you a severance package, Gary. But look — it\'s YOU.',
    'Four hundred years and NO references? Says a lot.',
    'You mopped AROUND my throne once. I remember. I REMEMBER EVERYTHING.',
    'HR approved this fight. There\'s a form. You\'re on it. Twice.'
  ],
  ethel: ['Receipts, Gary. RECEIPTS.', 'I\'ve audited GODS with better handwriting.'],
  brad: ['Team-building exercise! (Violence edition.)', 'This is going in your performance review!'],
  coffee: ['REFILLS OF PAIN!', 'I AM FULLY CAFFEINATED AND LEGALLY UNDEAD!'],
  quinn: ['Per my last scream!', 'This is a SAFE SPACE. For ME.', 'Let\'s CIRCLE BACK to your TERMINATION.']
};

// ---------------------------------------------------------------- enemy spawn quips (floating text)
export const SPAWN_LINES = [
  'I have a DEGREE!', 'unpaid internship', 'not in my contract…', 'I died for THIS?',
  'no dental!', 'skeletons have rights', 'part-time doom', 'got bills… bone bills'
];

// ---------------------------------------------------------------- ending
export const ENDING_SLIDES = [
  'Form 66B: filed. All five sections. Notarized in blood.\n(His, this time. HR collected it personally. HR is you now.)',
  'By ancient dark law, the Doomspire belongs to the one who does the actual work.\n\nIt has always belonged to Gary.',
  'Mortimer starts Monday. Unpaid.\nOnboarding pending. The mop terrifies him.',
  'The corner office has a magnificent view.\nThe plants are still dead. Low maintenance.',
  'NEW CEO HIRING POLICY:\nEveryone gets paid. Even the skeletons.\nESPECIALLY the skeletons.',
  '"So… about my promotion."'
];

export const GAMEOVER_JOKES = [
  'Your death has been logged as "voluntary unpaid overtime." HR is thrilled. You are deceased.',
  'We regret to inform you that dying is not covered by your benefits package. Mostly because you have no benefits package.',
  'Mortimer has dedicated your empty parking spot to himself. He has three already.',
  'A form has been filed on your behalf. It is Form DEAD-1. Brad will collect it shortly.'
];

export const RANK_JOKES = {
  S: '"Employee of the Floor." The skeletons are demanding a recount.',
  A: 'Outstanding. Management is suspicious of your enthusiasm.',
  B: 'Meets expectations. The expectations were low. Mortimer set them.',
  C: 'A performance improvement plan has been stapled to your soul.'
};

export const SURVEY_MSGS = {
  1: 'Management has noted your feedback. In your file. Forever.',
  2: 'Two skulls. The skeletons union rep would like a word.',
  3: 'Three skulls. Solidly mid. Like the pay you never got.',
  4: 'Four skulls! Your enthusiasm has been noted. See: file, forever.',
  5: 'FIVE skulls?! HR is speechless. HR is never speechless. This is going on the fridge.'
};

// ---------------------------------------------------------------- perks
export const PERKS = [
  { id: 'dmg', icon: '🧹', name: 'SHARPENED MOP', desc: '+15% mop damage. HR-approved poking.', stat: s => s.dmg *= 1.15 },
  { id: 'spd', icon: '👟', name: 'STEEL-TOED CLOGS', desc: '+12% move speed. Closed-toe policy compliant.', stat: s => s.speed *= 1.12 },
  { id: 'dash', icon: '⚡', name: 'CAFFEINATED DASH', desc: 'Dash recharges 30% faster. Legal in 6 realms.', stat: s => s.dashCd *= 0.7 },
  { id: 'throw', icon: '📎', name: 'STAPLER XL', desc: '+3 stapler damage, throws 20% faster.', stat: s => { s.throwDmg += 3; s.throwCd *= 0.8; } },
  { id: 'hp', icon: '🫀', name: 'LANYARD OF VIGOR', desc: '+25 max MOTIVATION. Fully healed on enrollment.', stat: s => { s.maxHp += 25; s.hp = s.maxHp; } },
  { id: 'arc', icon: '🌀', name: 'ERGONOMIC SWING', desc: '+22% mop arc and range. OSHA looked away.', stat: s => s.arc *= 1.22 },
  { id: 'siphon', icon: '💚', name: 'SOUL SIPHON', desc: 'Mop hits restore 6% of damage dealt. Wellness!', stat: s => s.lifesteal += 0.06 },
  { id: 'sick', icon: '🤒', name: 'SICK LEAVE (FAKE)', desc: 'Take 12% less damage. The coughing is theatrical.', stat: s => s.dmgReduce = (s.dmgReduce || 0) + 0.12 },
  { id: 'souls', icon: '✨', name: 'PETTY CASH', desc: 'Soul wisps restore double. It adds up. It\'s petty.', stat: s => s.soulHeal *= 2 }
];

export const DIFFS = {
  easy: { label: 'Unpaid Intern', hp: 120, enemyDmg: 0.75, enemyHp: 0.85, enemySpeed: 0.92, bossHp: 0.85 },
  normal: { label: 'Salaried Henchman', hp: 100, enemyDmg: 1, enemyHp: 1, enemySpeed: 1, bossHp: 1 },
  hard: { label: 'Middle Management', hp: 90, enemyDmg: 1.3, enemyHp: 1.15, enemySpeed: 1.08, bossHp: 1.25 }
};
