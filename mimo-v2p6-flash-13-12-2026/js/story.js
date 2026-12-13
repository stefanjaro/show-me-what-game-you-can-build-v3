/* =========================================================================
   COO-COO 2026 — the script
   ========================================================================= */

export const TIPS = [
  "TIP: Pigeons can't look up. It's a whole thing.",
  "TIP: Bread is a food group. Do not @ me.",
  "TIP: Your opponent bought the city with a coupon.",
  "TIP: Never make eye contact with a balloon.",
  "TIP: 'Fiscal responsibility' is what squirrels say about acorns.",
  "TIP: If a tomato hits you, you are legally soup.",
  "TIP: Dash has invincibility frames. Abuse this information.",
  "TIP: The moderator is an owl. She has seen things.",
  "TIP: Vote early. Vote often. Vote breadcrumb.",
  "TIP: There is no parking on the debate floor. There is only shame.",
  "TIP: The mech chicken runs on breadcrumbs. It is ironic and unsound."
];

export const INTRO = [
  { who: 'narrator', text: 'BEAKWORTH CITY. Population: 214,000 humans. 846,000 pigeons. *Nobody has won that argument yet.*' },
  { who: 'sircoo', text: 'I was born in a drainpipe. Raised in a drainpipe. My first word was "bread". My second word was also "bread".', mood: 'happy' },
  { who: 'sircoo', text: 'For six years I lived a beautiful life: eat fries, judge humans, nap on statues, judge fries.' },
  { who: 'narrator', text: 'Then came *The Incident.*' },
  { who: 'kid', text: 'hi.', mood: 'happy' },
  { who: 'narrator', text: 'A child. A balloon. And a pigeon who had never once learned to look up.', mood: 'angry' },
  { who: 'sircoo', text: 'I still can\'t look up. My physical therapist is also a pigeon. Our sessions are mostly napping.', mood: 'sad' },
  { who: 'nuts', text: 'OKAY. Deep breaths. You got spooked by a balloon, you ate a parking ticket, and now you want to be CHAIRMAN.' },
  { who: 'sircoo', text: 'I want to be *great*.' },
  { who: 'nuts', text: 'I\'m a squirrel. Three degrees in campaign finance. None of them are real. We are going to WIN, baby.' },
  { who: 'narrator', text: 'And so Sir Coo declared his candidacy from atop a hot dog cart — to an audience of eleven pigeons and one deeply confused raccoon.' }
];

export const CHAPTERS = [
  {
    id: 'rooftops',
    banner: ['CHAPTER ONE', 'THE AWAKENING', 'ROOFTOPS, TIRE, BALLOON'],
    intro: [
      { who: 'nuts', text: 'First stop: the rally stage, four blocks east. Collect breadcrumbs. Breadcrumbs are *donations*. Donations are *votes*.' },
      { who: 'nuts', text: 'Waddle with WASD. FLAP with SPACE — twice, for a double flap. SHIFT to DASH over the gaps.' },
      { who: 'sircoo', text: 'And if I fall off a building?' },
      { who: 'nuts', text: 'Then you are a *grassroots campaign*.' },
      { who: 'narrator', text: 'Watch the tyre. Watch the oil. And whatever you do — *do not let the balloon find you.*', mood: 'angry' }
    ],
    outro: [
      { who: 'narrator', text: 'Sir Coo crossed nine rooftops, one tyre, and a short but meaningful friendship with a seagull named Greg.' },
      { who: 'sircoo', text: 'Did you see that? I *flapped*. I mostly just fall with confidence these days.' },
      { who: 'nuts', text: 'Wonderful. Now the crowd. Well. The "crowd".' },
      { who: 'narrator', text: 'Eleven pigeons. One raccoon. A hot dog cart that was not consulted.' },
      { who: 'sircoo', text: 'LADIES AND GENTLEBIRDS — I am Sir Coo, and I am FLYING.' },
      { who: 'sircoo', text: '(I am not flying. I am standing. But the *dream* is airborne.)' },
      { who: 'nuts', text: 'INCOMING! Cluckington\'s Heckler Brigade! Tomatoes! Signs! One of them throws an entire *sandwich*!' },
      { who: 'sircoo', text: 'Nobody. Throws. My. Crowd.' }
    ],
    death: [
      'Sir Coo was collected by Balloon Boy and placed in a shoebox with a damp napkin.',
      'Sir Coo discovered that gravity, too, has a campaign slogan: "DOWN."',
      'The tyre would like to apologise. The tyre is not sorry.',
      'You have been turned into a *grassroots campaign*. Literally. You are in the grass.'
    ]
  },
  {
    id: 'rally',
    banner: ['CHAPTER TWO', 'THE RALLY', 'TOMATOES ARE NOT A FOOD GROUP'],
    intro: [
      { who: 'nuts', text: 'Three waves of hecklers. Waddle with WASD, hold ACTION to shoot seeds, and slam the ground with SPECIAL to knock them flat.' },
      { who: 'sircoo', text: 'Can I peck them?' },
      { who: 'nuts', text: 'You can peck them *after* they stop throwing produce at my face.' },
      { who: 'narrator', text: 'The approval meter fills as the crowd cheers. A full meter makes Sir Coo *unreasonably smug*.' }
    ],
    outro: [
      { who: 'narrator', text: 'The rally survived. Two tomatoes made contact. The raccoon is fine. The raccoon has never been fine.' },
      { who: 'sircoo', text: 'WE DID IT! The people have spoken!' },
      { who: 'nuts', text: 'The people are pigeons, sir.' },
      { who: 'sircoo', text: 'THE PIGEONS HAVE SPOKEN.' },
      { who: 'owl', text: 'Ahem. As moderator of tonight\'s debate, I must inform you that the Beakworth Debate Hall has RULES.' },
      { who: 'sircoo', text: 'I love rules. I eat them.' },
      { who: 'owl', text: 'That explains the plaque situation. The rules are: no flying, no pecking the incumbent, and absolutely NO NOTES.' },
      { who: 'nuts', text: 'He is going to steal the notes.' },
      { who: 'sircoo', text: 'I am absolutely going to steal the notes.' },
      { who: 'narrator', text: 'And so Sir Coo slipped into the debate hall after hours — with nothing but his wits, and a pebble he was emotionally attached to.' }
    ],
    death: [
      'The sandwich was, in the end, the sandwich\'s victory.',
      'Sir Coo was buried under a mountain of produce. He is now a *salad*. A very smug salad.',
      'A tomato achieved what three governments could not: it made Sir Coo shut up.',
      'The hecklers filed this under "Tuesday".'
    ]
  },
  {
    id: 'debate',
    banner: ['CHAPTER THREE', 'THE DEBATE', 'STEAL THE NOTES. TRUST NO OWL.'],
    intro: [
      { who: 'owl', text: 'Lights out at 22:00. Guards patrol in pairs. Spots sweep the floor. I am contractually obliged to *pretend* I did not see you.' },
      { who: 'sircoo', text: 'That\'s the most romantic thing anyone has ever said to me.' },
      { who: 'nuts', text: 'Grab five note cards, reach the podium. Throw the pebble with ACTION to make a guard go investigate his *life choices*.' },
      { who: 'nuts', text: 'Hold B to DUCK. A squashed pigeon is a *hard-to-see pigeon*.' },
      { who: 'narrator', text: 'If a spotlight or a guard catches you, you will be *escorted out*. Politely. Repeatedly.', mood: 'angry' }
    ],
    outro: [
      { who: 'sircoo', text: 'I GOT THE NOTES! They are mostly about SUBSIDIES FOR BREADCRUMBS!' },
      { who: 'owl', text: 'Those are CLASSIFIED, you absolute bird.' },
      { who: 'sircoo', text: 'It says here that Cluckington plans to PAVE THE PARK.' },
      { who: 'nuts', text: 'PAVE THE PARK?! That is where I keep my nuts! Metaphorically! And also LITERALLY! I have a *lot* of nuts!' },
      { who: 'narrator', text: 'Armed with scandal, Sir Coo fled the hall at high speed — directly into the path of the Cluckington Express.' },
      { who: 'sircoo', text: 'WHY IS THERE A BUS?' },
      { who: 'nuts', text: 'CITY BUDGET, BABY.' }
    ],
    death: [
      'Sir Coo was escorted out. Politely. Repeatedly. He is now a *repeat guest*.',
      'The owl saw everything. The owl always sees everything. The owl is very tired.',
      'You were caught by a spotlight, which is just the sun, but *indoor* and *employed*.',
      'A guard described you as "a small grey problem". Filed under P.'
    ]
  },
  {
    id: 'pursuit',
    banner: ['CHAPTER FOUR', 'THE BREAD PURSUIT', 'FASTER. STUPIDER. HUNGRIER.'],
    intro: [
      { who: 'nuts', text: 'The notes are worth nothing if you get flattened on the expressway! RIDE THAT CART!' },
      { who: 'sircoo', text: 'I don\'t have a licence! I don\'t have *legs for this*!' },
      { who: 'nuts', text: 'Steer with WASD. ACTION = jump. SPECIAL = slide. The speed goes UP. Your *expectations* should follow.' },
      { who: 'narrator', text: 'Collect bread. Dodge everything. The cart has no brakes, no insurance, and *no opinion*.' }
    ],
    outro: [
      { who: 'narrator', text: 'Sir Coo survived 4.2 kilometres of highway, six buses, and one deeply personal argument with a traffic cone.' },
      { who: 'sircoo', text: 'I have never been closer to death. And I once sat on a *magnet*.' },
      { who: 'cluck', text: 'SIIIRRR COOOOO.' },
      { who: 'sircoo', text: 'Oh no. He is tall.' },
      { who: 'cluck', text: 'You think you can take MY city? I BOUGHT this city. I bought it with a *COUPON*.' },
      { who: 'nuts', text: 'His mech suit is powered by breadcrumbs. It is ironic. It is also *structurally unsound*.' },
      { who: 'sircoo', text: 'Then let us make him OVERDRAW HIS ACCOUNT.' }
    ],
    death: [
      'The cart is fine. The cart has always been fine. You are the problem.',
      'You have been passed by a bus with a loyalty programme.',
      'Sir Coo achieved a personal best: 0.4 seconds of dignity.',
      'A traffic cone would like it noted that it *tried to warn you*.'
    ]
  },
  {
    id: 'boss',
    banner: ['FINAL CHAPTER', 'CHAIRMAN CLUCKINGTON', 'ONE CITY. ONE VOTE. ONE VERY ANGRY CHICKEN.'],
    intro: [
      { who: 'cluck', text: 'You DARE waddle into my rooftop? This suit cost FOUR MILLION BREADCRUMBS!' },
      { who: 'sircoo', text: 'That is a crime, and I respect it.' },
      { who: 'nuts', text: 'Dodge the eggs! Shoot the core! When he stomps, the ground rings out — JUMP the shockwave! SPACE jumps, SHIFT dashes, seeds fly where you aim.' },
      { who: 'sircoo', text: 'For Beakworth!' },
      { who: 'nuts', text: 'For *bread*!' },
      { who: 'narrator', text: 'The mech chicken has three phases. So does a funeral. Coincidence? *Absolutely.*', mood: 'angry' }
    ],
    outro: [
      { who: 'cluck', text: 'NOOOOO! My GOLDEN EGG PARACHUTE! It was for RETIREMENT!' },
      { who: 'sircoo', text: 'Your retirement is now *public transport*.' },
      { who: 'nuts', text: 'He\'s down! He\'s actually DOWN! I\'m going to be a REAL manager! With a DESK!' },
      { who: 'narrator', text: 'The votes were counted at dawn, by a raccoon who had been waiting his whole life for this.' },
      { who: 'narrator', text: 'Sir Coo: 1.' },
      { who: 'narrator', text: 'Chairman Cluckington: 0.' },
      { who: 'narrator', text: 'Abstentions: eleven pigeons, who were at the time, asleep.' },
      { who: 'nuts', text: 'ONE VOTE?! We got ONE VOTE?! I QUIT! I UN-QUIT! I NEED A LAYDOWN!' },
      { who: 'sircoo', text: 'It was the *right* vote.' },
      { who: 'kid', text: 'thanks for not being scared of me anymore' },
      { who: 'sircoo', text: 'I am still scared of you.' },
      { who: 'kid', text: 'i know' },
      { who: 'narrator', text: 'And so Sir Coo became the first pigeon Chairman in the history of Beakworth: a title with no legal basis, an enormous amount of swagger, and *exactly one vote*.' },
      { who: 'sircoo', text: 'Ask me for a policy.' },
      { who: 'narrator', text: '...' },
      { who: 'sircoo', text: 'It\'s MORE BREAD.' },
      { who: 'narrator', text: 'COO-COO 2026 — *THE END.*' }
    ],
    death: [
      'Sir Coo was flattened into a *policy position*.',
      'The chicken has declared victory and also lunch.',
      'Your campaign has been suspended. Indefinitely. By a chicken. In a mech.',
      'The golden egg parachute deployed directly onto your face. It was, somehow, *soft*.'
    ]
  }
];

export const BOSS_LINES = {
  p2: [
    { who: 'cluck', text: 'IMPOSSIBLE! My quarterly earnings are PLUMMETING! Do you know what the BOARD will say?!' },
    { who: 'nuts', text: 'They\'ll say *buy the dip*, sir!' }
  ],
  p3: [
    { who: 'cluck', text: 'FINE! EMERGENCY SHAREHOLDER MEETING! DEPLOY THE *INTERN*!' },
    { who: 'sircoo', text: 'He\'s sending interns. He\'s actually sending interns.' }
  ]
};
