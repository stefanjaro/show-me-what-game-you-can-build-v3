/* ============================================================
   STORY SCRIPT
   Voice: deadpan corporate absurdist, with the odd moment of
   genuine human sadness hiding under the paperwork.
   ============================================================ */

export const C = {
  BEEP: 'BEEP-7',
  CANDACE: 'CANDACE, REGIONAL MANAGER',
  CHET: 'CHET, AUDITOR (INTERN)',
  COMPLIANCE: 'THE COMPLIANCE',
  KEVIN: 'KEVIN',
  SYS: 'SYSTEM',
};

export const COLOR = {
  BEEP: '#26e6ff',
  CANDACE: '#ffb020',
  CHET: '#9dff3c',
  COMPLIANCE: '#ff4d5e',
  KEVIN: '#ff2e88',
  SYS: '#a56bff',
};

/* ---------------------------------------------------------------
   PROLOGUE
   --------------------------------------------------------------- */
export const PROLOGUE = [
  { t: 'narrate', text: 'THE INTERNSHIP HANDBOOK, PAGE ONE.\nPlease note that the extinction of a solar system is a Grade 4 event.\nIt is, however, still a Form 27-B event, and Form 27-B does not care about your feelings.' },
  { t: 'narrate', text: 'It is Friday. It is 5:42 PM.\nThe sun has filed for early retirement.' },
  { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Good afternoon, Kevin N\u2019Golema. Welcome to the Department of Apocalyptic Reclamation. Please do not touch the red buttons. Please do not touch the buttons at all.' },
  { t: 'narrate', text: 'My name is Kevin. My job is to file the universe before 6:00 PM.\nThe sun is not urgent. It is, technically, already filed under PENDING, and PENDING has a forty-year backlog.' },
  { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Eighteen minutes until the auditors arrive. Your workstation is the one with the sun on it. Congrats. Do not die — paperwork is hard to replace, and you are on your first day.' },
];

/* ---------------------------------------------------------------
   CHAPTER 1 — RECEPTION
   --------------------------------------------------------------- */
export const CH1 = {
  card: { num: 'CHAPTER ONE', title: 'THE LOBBY OF ENDINGS', sub: 'Where doomed realities come to be processed.' },
  intro: [
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Chapter one: intake. Visitors will arrive at the counter. Each visitor carries a coloured folder. Take the folder. Carry it to the window of the SAME colour. Put it in.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'That is the whole job. The entire job. I have prepared three training videos and you will watch none of them.' },
    { t: 'narrate', text: 'The windows are coloured. The folders are coloured. The colours are the same colours.\nEven the handbook is impressed. Historically, this is the easy one.' },
    { t: 'tip', text: 'MOVE  ·  WASD / ARROWS / LEFT STICK', color: '#26e6ff' },
    { t: 'tip', text: 'PICK UP A FOLDER  ·  SPACE / USE', color: '#9dff3c' },
    { t: 'tip', text: 'FILE IT IN THE MATCHING WINDOW  ·  SPACE / USE', color: '#ff2e88' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'First visitor inbound. He says he is from a universe that "mostly stopped." Try not to look at his paperwork. It is worse than his universe.' },
  ],
  idle: [
    'Kevin. Stop reading the manual. The manual is for reading later.',
    'The visitor from Earth-7 has filed a complaint about the chairs. Please ignore the chairs.',
    'Reminder: doom is a filing category, not a feeling.',
  ],
  events: {
    combo3: { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Three in a row. Statistically that is luck. Emotionally, I am proud. Mechanically, keep going.' },
    combo6: { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Kevin, you are faster than the last intern. I am legally obliged to inform you that the last intern was a rock.' },
    halfway: { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Visitor advisory: the next one is molten. Please file them with respect. Or at least quickly.' },
  },
  outro: [
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Kevin. The visitor from Earth-7 has filed a complaint about your coffee.' },
    { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'I did not make coffee.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Correct. Excellent performance. Please proceed.' },
    { t: 'narrate', text: 'Then the sun resigned.\n\nNot exploded — resigned. There is a difference. The difference is a form. The form is green. The sun did not complete it; the sun sent a passive-aggressive email from inside itself.' },
    { t: 'narrate', text: 'The lobby lights flickered. The printer began to scream. This is normal. The printer has been screaming since 1994 and nobody has filed the complaint.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'An exception request has been filed against you, Kevin. Please proceed to the mailroom. Try to look busy.' },
  ],
};

/* ---------------------------------------------------------------
   CHAPTER 2 — MAILROOM
   --------------------------------------------------------------- */
export const CH2 = {
  card: { num: 'CHAPTER TWO', title: 'THE MAILROOM', sub: 'Correspondence with the damned, sorted by hand.' },
  intro: [
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Parcels arrive on the belt. Step under one, press USE to grab it, aim, press USE again to throw it into the chute of the matching colour.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Do NOT open parcels. Specifically, do not open the one addressed FROM: YESTERDAY. Yesterday is not a place. It is a rumour.' },
    { t: 'narrate', text: 'There is a belt. There are parcels. There is a stapler on the belt that has clearly achieved sentience through a combination of humidity and grievance.\nThis is going to be fine.' },
    { t: 'tip', text: 'GRAB  ·  SPACE / USE   (stand on the parcel)', color: '#9dff3c' },
    { t: 'tip', text: 'THROW  ·  SPACE / USE   (aim with mouse, auto-aim on mobile)', color: '#ff2e88' },
    { t: 'tip', text: 'KICK THE STAPLERS BACK INTO THE VOID  ·  DASH', color: '#26e6ff' },
  ],
  idle: [
    'Belt speed increased. Nobody asked for belt speed to increase.',
    'A parcel from the Tomb of Kings contains a small, screaming king. He is fine. Probably.',
    'Please do not throw parcels at me. I am load-bearing.',
  ],
  events: {
    combo4: { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Four clean throws. I am updating your file. I am also updating the fire exit. The two are related somehow.' },
    halfway: { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Incoming: LIVE. The label is red. The parcel is not red. Trust the label, not the parcel. Never trust the parcel.' },
  },
  outro: [
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Kevin. You have achieved a hundred percent routing accuracy.' },
    { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'That was twelve parcels.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Statistically, that is one hundred percent of the twelve parcels.' },
    { t: 'narrate', text: 'The belt grinds to a halt. Beyond it, a floor of endless grey cubicles stretches to a vanishing point. Somewhere in that fog, a clipboard begins tapping.' },
    { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Kevin. I\u2019m told you handled intake like a professional. Which is high praise, from me, and I once wrote a compliment about a filing cabinet.' },
    { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'However. Word is circulating that the mailroom numbers were "unverified." I\u2019ve sent a team to verify them. They have clipboards. Please don\u2019t shoot them. They\u2019re only doing their job. Aggressively.' },
  ],
};

/* ---------------------------------------------------------------
   CHAPTER 3 — THE FLOOR
   --------------------------------------------------------------- */
export const CH3 = {
  card: { num: 'CHAPTER THREE', title: 'MIDDLE MANAGEMENT HAS ARRIVED', sub: 'They have clipboards. They have standards. They have you.' },
  intro: [
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Firing is unlocked. It shoots paperwork. It is legally a weapon in four jurisdictions, all of which are fictional.' },
    { t: 'tip', text: 'AIM + FIRE  ·  MOUSE LEFT / F / FIRE BUTTON', color: '#ff2e88' },
    { t: 'tip', text: 'DASH TO DODGE  ·  SHIFT / DASH BUTTON (brief invulnerability)', color: '#26e6ff' },
    { t: 'narrate', text: 'They walk in single file. Clipboards under their arms. Nobody speaks.\nThis is the most terrifying thing that has ever happened to you, and you have once been audited by a lighthouse.' },
  ],
  idle: [
    'Reviewer incoming. They are smiling. That is the worst part.',
    'Escalation officers have shields. Aim at the side, or dash through. Both are valid. Neither is kind.',
    'Morale is not health. Morale is worse. It is health with opinions.',
  ],
  events: {
    wave1: { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Kevin, a note: we are reviewing your performance in real time. Try not to make this embarrassing for either of us.' },
    wave2: { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Two of your reviewers have requested a transfer. This is fine. I have simply reallocated them to your floor.' },
    wave3: { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Last wave, Kevin. They are the good ones. That is not a compliment. It is a eulogy with a clipboard.' },
  },
  outro: [
    { t: 'narrate', text: 'The last reviewer falls over, which is a form of resignation they were clearly rehearsing.' },
    { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Kevin. You shot fourteen of my reviewers.' },
    { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'Fifteen. One of them was already falling.' },
    { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Well. Boardroom. Now. We are calling a Town Hall.' },
    { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'A town hall? I live in a cubicle.' },
    { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'You will attend a Town Hall, Kevin. Attended by nobody. Please attend.' },
  ],
};

/* ---------------------------------------------------------------
   CHAPTER 4 — THE ARCHIVE
   --------------------------------------------------------------- */
export const CH4 = {
  card: { num: 'CHAPTER FOUR', title: 'THE ARCHIVE', sub: 'Everything is filed. That is the entire problem.' },
  intro: [
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'The archive holds every document ever produced. Your task: watch the filing pattern, then repeat it. The archive forgets fast.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'If you forget, it forgets you. It has a whole department for that. Retention policy: aggressive.' },
    { t: 'tip', text: 'WATCH THE SEQUENCE  ·  THEN TAP THE FOLDERS IN ORDER', color: '#26e6ff' },
    { t: 'narrate', text: 'The folders glow. Then you glow. Then the folder glows again.\nIt is, if you squint, a memory game. If you do not squint, it is a hostage situation with stationery.' },
  ],
  idle: [
    'Pattern length increased. Sorry. Mathematics did that, not me.',
    'Some folders are MISFILED. Filing them is a legally recognised form of treason. Do not file them.',
    'The erasure is closer than it was. That is how distance works.',
  ],
  events: {
    level3: { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Kevin, the erasure is moving. That is a filing term. It means it is removing things. Permanently. Usually you.' },
    found: { t: 'narrate', text: 'Between the shelves you find a file with your name on it.\nN\u2019GOLEMA, K. \u2014 STATUS: ON LOAN.\nFROM: HERE.\nDUE: NOW.' },
  },
  outro: [
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Kevin. Those are auditors. Actual auditors. I have been lying to you for eight hours, which I am contractually allowed to do.' },
    { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Kevin! Boardroom. Five minutes. Bring a deck. I don\u2019t know what that means either, bring it anyway.' },
    { t: 'narrate', text: 'The archive doors close behind you with the sound of a decision.' },
  ],
};

/* ---------------------------------------------------------------
   CHAPTER 5 — THE BOARDROOM
   --------------------------------------------------------------- */
export const CH5 = {
  card: { num: 'CHAPTER FIVE', title: 'OBJECTIVE SELF-ASSESSMENT', sub: 'A meeting about your meeting about the meeting.' },
  intro: [
    { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Sit. You have a performance review. You have three actions per turn. I have one, and it is always the good one.' },
    { t: 'narrate', text: 'She puts a single card face down. Her hand does not move for eleven seconds.\nYou have never felt more strongly the need for a lawyer who is also an accountant.' },
    { t: 'tip', text: 'PLAY A CARD  ·  CLICK / TAP / NUMBER KEY', color: '#ff2e88' },
    { t: 'tip', text: 'END YOUR TURN  ·  WHEN YOU ARE DONE', color: '#26e6ff' },
  ],
  idle: [
    'Candace is smiling. Candace is always smiling. It is a policy.',
    'Your deck is real. Your deck is also, technically, a weapon.',
  ],
  events: {
    lowHp: { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Kevin, you look tired. Sit down. You ARE sitting down. Look, it\u2019s a phrase, I say things.' },
    phase2: { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Fine. Fine! Let\u2019s do this the hard way. I\u2019ve been saving a card. It is called "Kevin." It is worth 30.' },
  },
  outro: [
    { t: 'narrate', text: 'Candace stares at her empty hand for a long moment.' },
    { t: 'say', who: C.CANDACE, color: COLOR.CANDACE, text: 'Fine. FINE. Take the master file. The auditors will never find it.' },
    { t: 'narrate', text: 'She hands you a small, heavy folder.\nIt is heavier than a folder should be. It is roughly the weight of a moon.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Kevin. That is not a folder.' },
    { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'I know.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'You are going to file the universe.' },
    { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'I am going to file the universe.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: '...I am going to file the universe. Okay. Great. Cool. Follow me, and do not touch the green door.' },
  ],
};

/* ---------------------------------------------------------------
   CHAPTER 6 — THE FINAL AUDIT
   --------------------------------------------------------------- */
export const CH6 = {
  card: { num: 'CHAPTER SIX', title: 'THE COMPLIANCE EVENT', sub: 'Someone must sign off on the end of everything. It will not be you. Probably.' },
  intro: [
    { t: 'narrate', text: 'The green door was not green. It was the colour of a decision made by someone who has read the manual exactly once, in a hurry.' },
    { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Kevin, that is THE COMPLIANCE. It is a filing cabinet with opinions. Do not let it stamp you. Getting stamped is technically a career-ending outcome.' },
    { t: 'tip', text: 'FIRE AT THE RED STAMP TARGET WHEN IT OPENS  ·  3x DAMAGE', color: '#ff4d5e' },
    { t: 'tip', text: 'SURVIVE THE PATTERNS  ·  DASH THROUGH THE WARNINGS', color: '#26e6ff' },
  ],
  idle: [
    'The red seal means it is about to stamp the ground where you were. It is never where you are.',
    'Compliance is not malevolent. Compliance is worse. Malevolence has hobbies.',
  ],
  events: {
    phase2: { t: 'say', who: C.COMPLIANCE, color: COLOR.COMPLIANCE, text: 'SECTION 1: YOU HAVE FAILED TO SUBMIT.\nSECTION 2: PLEASE WAIT.\nSECTION 3: YOUR TIME IN LINE IS APPROXIMATELY: EVERYTHING.' },
    phase3: { t: 'say', who: C.COMPLIANCE, color: COLOR.COMPLIANCE, text: 'SECTION 4: ADDITIONAL FORMS REQUIRED.\nSECTION 5: THERE IS NO SECTION 6.\nSECTION 6: THERE IS NO SECTION 6.' },
    lowHp: { t: 'say', who: C.BEEP, color: COLOR.BEEP, text: 'Kevin! Morale! MORALE! We are not paying for a replacement you, we barely pay for one you!' },
  },
  outro: [
    { t: 'narrate', text: 'The Compliance unfolds, sighs audibly, and turns out to be a raccoon in a tiny tie with a clipboard the size of a door.' },
    { t: 'say', who: C.CHET, color: COLOR.CHET, text: 'Oh. Hi. Sorry about all that. You had to be attacked by the auditor to pass the audit. It\u2019s in the handbook. Page four hundred.' },
    { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'You could have TOLD me.' },
    { t: 'say', who: C.CHET, color: COLOR.CHET, text: 'If I told you, the audit would have been invalid. You wouldn\u2019t have been scared. And scared interns sign considerably faster.' },
    { t: 'say', who: C.CHET, color: COLOR.CHET, text: 'Hand over the universe, Kevin. Form 27-B. I\u2019ll stamp it. You can watch. Everyone likes watching the stamp.' },
  ],
};

/* ---------------------------------------------------------------
   EPILOGUE
   --------------------------------------------------------------- */
export const EPILOGUE = [
  { t: 'narrate', text: 'The universe is filed. Filed under: RECYCLED.\nThe sun is re-hired, with a performance improvement plan. The printer finally stops screaming, which nobody notices, which is, itself, a paperwork failure.' },
  { t: 'say', who: C.CHET, color: COLOR.CHET, text: 'Great job. Genuinely. Your performance review was exceptional. Nine hours, one extinction, zero complaints from anyone who still exists.' },
  { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'And my replacement?' },
  { t: 'say', who: C.CHET, color: COLOR.CHET, text: 'Oh! Right. The replacement. Yes. Follow me.' },
  { t: 'narrate', text: 'Chet opens a door that you are certain was not there.\nBehind the door is a desk. Behind the desk is Kevin N\u2019Golema.\nBehind him is a younger Kevin N\u2019Golema, who looks up, blinks, and says:' },
  { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'Oh. Hi. You\u2019re the new intern. Weird vibe. Sorry — they said I had to say that.' },
  { t: 'say', who: C.CHET, color: COLOR.CHET, text: 'Your replacement is you, Kevin. He has been here forty minutes. You are on hour nine. Welcome to Quarter Two.' },
  { t: 'say', who: C.KEVIN, color: COLOR.KEVIN, text: 'Wait. I\u2019ve been doing this for nine hours?' },
  { t: 'say', who: C.CHET, color: COLOR.CHET, text: 'You\u2019ve been doing this for a lifetime. We just sped it up. Nobody ever notices the paperwork.' },
  { t: 'narrate', text: 'The universe goes back to being a universe. The sun is re-hired.\nAnd somewhere in a room you have not seen yet, a Kevin N\u2019Golema is handed a folder with a colour on it, and walks to a window with a colour on it, and begins again.' },
  { t: 'narrate', text: 'His name will be Kevin. It is always Kevin.' },
];

/* ---------------------------------------------------------------
   RANKS
   --------------------------------------------------------------- */
export const RANKS = [
  { min: 0, title: 'INTERN, GRADE 4', note: 'Promoted for attendance. Attendance was involuntary.' },
  { min: 1500, title: 'INTERN, GRADE 3', note: 'You filed something once. It was a wrong something.' },
  { min: 3200, title: 'INTERN, GRADE 2', note: 'Competent. Suspiciously competent. We are watching you.' },
  { min: 5200, title: 'INTERN, GRADE 1', note: 'Senior Intern. You may now approve other interns. Do not.' },
  { min: 7500, title: 'CHIEF EXISTENTIAL OFFICER', note: 'The universe has been filed. You may now file other universes. Slowly.' },
];

export function rankFor(score) {
  let r = RANKS[0];
  for (const x of RANKS) if (score >= x.min) r = x;
  return r;
}

/* ---------------------------------------------------------------
   RANDOM HANDBOOK LINES (for loading / idle screens)
   --------------------------------------------------------------- */
export const HANDBOOK = [
  'Please note that gravity is a policy decision.',
  'Section 12: the end of the world shall be logged in triplicate.',
  'Coffee is a controlled substance. So is hope. Only one is regulated.',
  'Do not, under any circumstances, open the green door.',
  'If a folder is labelled FRAGILE, it is because we dropped it.',
  'Approvals shall be granted by signature, by stamp, or by silence.',
  'An intern is a person who will do the job at the speed of a fax.',
  'Retirement is permitted for all objects, including employees.',
  'The Department does not have a mascot. The Department has a rumour of a mascot.',
  'Time is a flat circle. Paperwork is a flat circle. Same circle. Different pen.',
];
