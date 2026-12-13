import { CHAPTERS } from './story.js';

const rationalLines = [
  'DRAFT.', 'OLD PIPES.', 'SETTLEMENT.', 'I NEED SLEEP.', 'WIND.', '...GOOD WIND.',
  'BUILDING REGS.', 'MOULD. DEFINITELY MOULD.', 'THE THERMOSTAT.', 'CHEAP HOUSE.',
];

export const DEBUFF_LINES = [
  'A mere DRAFT, madam and sir!',
  'Thermal expansion! Textbook!',
  'This is a gas leak, nothing more!',
  'The wiring in these houses! DISGRACEFUL, not spooky!',
  'Pareidolia! I see a coat! IT IS A COAT!',
  'My radar is merely... enthusiastic.',
];

export const ACTORS = {
  deidre: {
    id: 'deidre', name: 'DEIDRE PLUMB', emoji: '📋', portrait: '📋', color: 0xd8cfe0, hat: 'blazer',
    speed: 1.7, range: 7.5, size: 1,
    noticeLines: ['Hello? Service? No one. Fine.', 'I am NOT going upstairs.', 'Character!', '*(calls head office)*'],
    rational: rationalLines,
    fleeLines: ['I QUIT— I MEAN I QUIT THE PREMISES!', 'COMMISSION! MY COMMISSION!!', 'I BELIEVE IN GHOSTS AND I AM LEAVING!'],
    ambient: ['*(aggressive sherry)*', '*(texts: PRAY FOR ME)*', 'Character features!'],
  },
  gordon: {
    id: 'gordon', name: 'GORDON BLYTHE', emoji: '🔨', portrait: '🔨', color: 0x31609e, hat: 'cap',
    speed: 1.6, range: 7, size: 1.05,
    noticeLines: ['I\'LL GET THAT.', 'Probably the boiler. I\'m GETTING that.', 'Right. I\'ll just... nope.'],
    rational: ['LEVEL. IT\'S NOT LEVEL. THAT\'S ALL.', 'Dowels. Missing dowels.', 'This house is a FIXER UPPER.'],
    fleeLines: ['THE ISLAND! MY BEAUTIFUL ISLAND!', 'I TOLD YOU IT WAS A PIPE!'],
    ambient: ['*(whistles, drills)*', '*(measures something, frowns)*', 'Bead the skirting—'],
  },
  sheila: {
    id: 'sheila', name: 'SHEILA BLYTHE-DYNE', emoji: '📰', portrait: '📰', color: 0xa4463c, hat: 'bun', hair: 0x4a3527,
    speed: 1.8, range: 8, size: 1,
    noticeLines: ['I\'m checking that. For the podcast. One listener.', 'Evidence. I want EVIDENCE.', 'It\'s the house settling. Houses don\'t settle. This one did it out of SPITE.'],
    rational: ['MOULD.', 'DRAFT. DEFINITELY DRAFT.', ' infrasound. Classic infrasound.', 'I have a PhD in being right.'],
    fleeLines: ['THIS IS FOR THE PODCAST!!! *(flees)*', 'THE TRUTH WAS IN HERE THE ENTIRE TIME!'],
    ambient: ['*(furiously types)*', '*(recites fact to camera)*', 'Hmm. Hmm!'],
  },
  tiff: {
    id: 'tiff', name: 'TIFFANY-ROWAN BLYTHE', emoji: '📱', portrait: '📱', color: 0x8a4fd0, hat: 'headphones',
    speed: 1.9, range: 6.5, size: 0.96,
    noticeLines: ['Wait— wait, do that again. For the algorithm.', 'Chat is SCREAMING.', 'That\'s going in the edit.'],
    rational: ['It\'s a filter. Nice filter, ghost.', 'Engagement bait. Classic.', 'Okay but that\'s actually RATHER good.'],
    fleeLines: ['I\'LL POST THE LEAVE TAKING NOTICE!!!', 'BYE FOREVER HOUSE 🥲'],
    ambient: ['*(does a bit)*', '*(checks comments, winces)*', 'O-M-G, nothing.'],
  },
  mort: {
    id: 'mort', name: 'MORTIMER BLYTHE', emoji: '🧒', portrait: '🧒', color: 0xd98e2b, hat: 'kidcap',
    speed: 2.2, size: 0.72, child: true, immune: true, range: 9, fov: 6.0,
    childLines: ['Sir Floats-a-Lot!', 'WAIT FOR ME', 'I found your 1998 tax return. It\'s SAD.', 'Do you want a biscuit? You can have MY biscuit.'],
    ambient: ['*(drawing you a picture)*', '*(shows a rock to no one)*'],
  },
  doreen: {
    id: 'doreen', name: 'NANA DOREEN', emoji: '👵', portrait: '👵', color: 0x7a4f63, hat: 'nanabun',
    speed: 1.3, size: 0.92, immune: true,
    ambient: ['*(stares into middle distance)*', 'I\'ve seen scarier in a bank statement.', '*(knits something men)*'],
  },
  funt: {
    id: 'funt', name: 'PROF. FUNT', emoji: '🎩', portrait: '🎩', color: 0x6b7d3f, hat: 'prof',
    speed: 1.9, range: 9.5, boss: true, startFear: 0, torch: true,
    noticeLines: ['HA! Data point!', 'I felt that. Nothing. But I FELT it.', 'The house is... hmm. THERMALLY interesting.'],
    rational: ['Coincidence.', 'COINCIDENCE.', 'The child did it.', 'Gas. It\'s always gas.'],
    fleeLines: ['FURTHER STUDY REQUIRED — AT A VERY GREAT DISTANCE!!', 'I NEVER EXISTED. THIS PUBLISHES NOTHING.'],
    ambient: ['*(adjusts radar)*', '*(mutters about peer review)*', 'Science!'],
  },
};

// plans: sequence of {node, act, dur}
export const LEVELS = {
  1: {
    bg: 0x1a1730, fog: 0x141228, ambient: 0x6f6a9e,
    actors: [
      { def: 'deidre', start: 'hall', plan: [
        { node: 'hallDoor', act: '📞', dur: 5 }, { node: 'living', act: '🗣️', dur: 5 },
        { node: 'kitchen', act: '📞', dur: 5 }, { node: 'conserv', act: '📋', dur: 5 },
        { node: 'study', act: '📞', dur: 4 }, { node: 'hall', act: '💼', dur: 4 },
      ]},
      { def: 'gordon', start: 'living', plan: [
        { node: 'living', act: '📐', dur: 5 }, { node: 'kitchen', act: '🔨', dur: 5 },
        { node: 'conserv', act: '📐', dur: 4 }, { node: 'hall', act: '🔨', dur: 5 },
        { node: 'study', act: '📐', dur: 4 },
      ]},
    ],
    targets: ['deidre'],
  },
  2: {
    bg: 0x1d1533, fog: 0x171129, ambient: 0x6b5f96,
    actors: [
      { def: 'sheila', start: 'study', plan: [
        { node: 'study', act: '💻', dur: 6 }, { node: 'hall', act: '🎙️', dur: 5 },
        { node: 'kitchen', act: '🔌', dur: 5 }, { node: 'conserv', act: '🧪', dur: 5 },
        { node: 'living', act: '🎙️', dur: 5 },
      ]},
      { def: 'gordon', start: 'conserv', plan: [
        { node: 'conserv', act: '🔨', dur: 5 }, { node: 'kitchen', act: '🔨', dur: 5 },
        { node: 'stairsR', act: '🪜', dur: 4 }, { node: 'study', act: '🔨', dur: 5 },
        { node: 'hall', act: '📐', dur: 4 },
      ]},
      { def: 'tiff', start: 'living', plan: [
        { node: 'living', act: '🤳', dur: 5 }, { node: 'conserv', act: '🤳', dur: 4 },
        { node: 'kitchen', act: '🥴', dur: 4 }, { node: 'hall', act: '🤳', dur: 4 },
      ]},
    ],
    targets: ['sheila'],
  },
  3: {
    bg: 0x121228, fog: 0x101022, ambient: 0x5d5f8f,
    actors: [
      { def: 'gordon', start: 'living', plan: [
        { node: 'living', act: '📺', dur: 7 }, { node: 'kitchen', act: '🫖', dur: 4 },
        { node: 'living', act: '📺', dur: 6 },
      ]},
      { def: 'sheila', start: 'study', plan: [
        { node: 'study', act: '💻', dur: 7 }, { node: 'bath', act: '🛁', dur: 6 },
        { node: 'study', act: '💻', dur: 6 },
      ]},
      { def: 'tiff', start: 'kids', plan: [
        { node: 'kids', act: '🤳', dur: 5 }, { node: 'landing', act: '🪞', dur: 4 },
        { node: 'kids', act: '💄', dur: 5 },
      ]},
      { def: 'mort', start: 'kids', follow: true },
    ],
    targets: ['gordon', 'sheila'],
  },
  4: {
    bg: 0x241539, fog: 0x1b1230, ambient: 0x7d5f96,
    actors: [
      { def: 'deidre', start: 'conserv', plan: [
        { node: 'conserv', act: '🥂', dur: 5 }, { node: 'hall', act: '📞', dur: 4 },
        { node: 'study', act: '🥂', dur: 4 }, { node: 'conserv', act: '🍾', dur: 5 },
      ]},
      { def: 'gordon', start: 'kitchen', plan: [
        { node: 'kitchen', act: '🍖', dur: 6 }, { node: 'conserv', act: '🎉', dur: 4 },
        { node: 'stairsR', act: '🍺', dur: 4 }, { node: 'kitchen', act: '🍖', dur: 5 },
      ]},
      { def: 'sheila', start: 'conserv', plan: [
        { node: 'conserv', act: '🎙️', dur: 5 }, { node: 'study', act: '🍸', dur: 5 },
        { node: 'conserv', act: '🎉', dur: 4 },
      ]},
      { def: 'tiff', start: 'conserv', plan: [
        { node: 'conserv', act: '🤳', dur: 4 }, { node: 'hall', act: '🕯️', dur: 5 },
        { node: 'study', act: '🕯️', dur: 4 }, { node: 'conserv', act: '🤳', dur: 4 },
      ]},
      { def: 'mort', start: 'kids', plan: [
        { node: 'kids', act: '🍭', dur: 5 }, { node: 'landing', act: '🧸', dur: 4 },
        { node: 'voidN', act: '🫣', dur: 4 },
      ]},
      { def: 'doreen', start: 'conserv', plan: [
        { node: 'conserv', act: '🫖', dur: 7 }, { node: 'study', act: '🧐', dur: 5 },
        { node: 'conserv', act: '🫖', dur: 6 },
      ]},
    ],
    targets: ['deidre', 'gordon', 'sheila', 'tiff', 'mort'],
  },
  5: {
    bg: 0x0f1024, fog: 0x0c0d1e, ambient: 0x55598c,
    actors: [
      { def: 'funt', start: 'hall', hunt: true, plan: [
        { node: 'hall', act: '🔦', dur: 4 }, { node: 'living', act: '🔦', dur: 4 },
        { node: 'kitchen', act: '🔦', dur: 4 }, { node: 'study', act: '🔦', dur: 4 },
        { node: 'stairsR', act: '🔦', dur: 3 }, { node: 'stairBot', act: '🔦', dur: 3 },
        { node: 'stairTop', act: '🔦', dur: 3 }, { node: 'landing', act: '🔦', dur: 4 },
        { node: 'bath', act: '🔦', dur: 3 }, { node: 'kids', act: '🔦', dur: 4 },
        { node: 'spare', act: '🔦', dur: 4 }, { node: 'conserv', act: '🔦', dur: 5 },
      ]},
      { def: 'deidre', start: 'hall', plan: [
        { node: 'hall', act: '🥂', dur: 6 }, { node: 'conserv', act: '🥂', dur: 6 },
        { node: 'hall', act: '😬', dur: 5 },
      ]},
      { def: 'gordon', start: 'living', plan: [
        { node: 'living', act: '📺', dur: 6 }, { node: 'conserv', act: '🧐', dur: 5 },
        { node: 'kitchen', act: '🫖', dur: 5 },
      ]},
      { def: 'sheila', start: 'study', plan: [
        { node: 'study', act: '💻', dur: 6 }, { node: 'hall', act: '📞', dur: 5 },
        { node: 'living', act: '💻', dur: 6 },
      ]},
      { def: 'doreen', start: 'kitchen', plan: [
        { node: 'kitchen', act: '🫖', dur: 9 }, { node: 'living', act: '🧐', dur: 6 },
      ]},
    ],
    targets: ['funt'],
  },
};

export function chapterMeta(id) {
  return CHAPTERS.find(c => c.id === id);
}
