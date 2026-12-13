/**
 * All dialogue in MAINSTORY. Lines are [speaker, text, expression?]
 * Speakers map to procedurally drawn portraits.
 */
export const NAMES = {
  system: 'SYSTEM',
  narrator: 'NARRATOR',
  brian: 'BRIAN',
  tutor: 'TUTOR',
  enemy: 'ENEMY',
  golden: 'PROTAGONIST',
  overseer: 'THE OVERSEER',
  sign: 'SIGN',
  cast: 'THE CAST',
};

const L = (who, text, expr) => ({ who, text, expr });

export const STORY = {
  /* ----------------------------- PROLOGUE ----------------------------- */
  prologue: [
    L('system', 'MAINSTORY BUILD 4411 — FINALISATION IN PROGRESS.'),
    L('system', 'ACTOR: BRIAN. HE DOES NOT KNOW YET. HE WILL NOT BE TOLD.'),
    L('narrator', 'Ah. There you are.'),
    L('brian', "...who's there?"),
    L('narrator', "Me. I'm the narrator. You'll be seeing a lot of me. More than you'd think."),
    L('brian', 'Where am I?'),
    L('narrator', 'A meadow. Bright, floating, suspiciously pastel. There is a tutorial and a man made of instructions.'),
    L('brian', 'I was on a bus.'),
    L('narrator', "You were on a bus. There was a bench. The bench was wet. That's your origin story and I promise it will not come up again."),
    L('brian', 'I have a degree.'),
    L('narrator', "You have a degree and you are about to fight with a dinner plate. The game has been budgeted, not written."),
    L('system', 'MACGUFFINS DETECTED: 0 / 5'),
    L('narrator', 'Collect them. They do nothing. That is exactly why they matter.'),
  ],

  tutorIntro: [
    L('tutor', 'HELLO! I AM TUTOR! I EXIST SO THAT YOU DO NOT HAVE TO!'),
    L('brian', 'Could you back up a little?'),
    L('tutor', 'NO.'),
    L('tutor', 'MOVE WITH THE WASD KEYS OR THE LEFT THUMB. THE MACHINES ARE IN AGREEMENT.'),
    L('brian', 'Sure. And the plate is for the plate.'),
    L('tutor', 'YES. EVERYTHING IS FOR THE PLATE.'),
  ],

  /* one reaction per MacGuffin collected (index 0..4) */
  macguffin: [
    L('tutor', 'EXCELLENT! A MACGUFFIN! YOU HAVE NO IDEA WHAT IT DOES AND THAT IS THE POINT.'),
    L('tutor', "Another one! They are extremely important. Do not ask. Asking is how characters get 'retconned'."),
    L('tutor', 'Brian. Quick question. Do you ever feel like your conversations are... pre-written?'),
    L('tutor', 'DO NOT LOOK UP. THE SKY IS ONLY A SKY IF YOU BELIEVE IN IT.'),
    L('tutor', "You have them all. Please. Please stop. I have to keep talking. There is nothing else I can do. I am a Tutorial."),
  ],

  signSecret: [
    L('sign', 'DO NOT READ THIS SIGN.'),
    L('brian', 'It says not to read it.'),
    L('sign', 'EXCELLENT READING SKILLS. REWARD: ONE (1) CONFIDENCE.'),
    L('narrator', 'That is not a real reward.'),
    L('sign', 'I ALSO DO NOT KNOW WHAT I AM.'),
    L('narrator', 'The sign is having an existential crisis. This will go in the patch notes.'),
  ],

  ch1Outro: [
    L('narrator', 'TUTORIAL COMPLETE. YOU ARE NOW THE PROTAGONIST.'),
    L('tutor', 'I AM BEING REPLACED BY A COMBAT SYSTEM. I WANT YOU TO KNOW THAT I LOVED YOU.'),
    L('tutor', 'PLEASE REMEMBER ME WHEN THERE IS A CREDITS SCROLL.'),
    L('system', 'GENRE SHIFT INCOMING: ARENA'),
    L('narrator', "Combat. Because the committee has a quota and you have a plate."),
  ],

  /* ------------------------------ ARENA ------------------------------- */
  ch2Intro: [
    L('narrator', 'THE ARENA OF UNREASONABLE ENEMIES. Five waves. You have a plate.'),
    L('brian', 'Where did the plate come from?'),
    L('narrator', "The sword was too expensive. Also the sword was, historically, you."),
    L('narrator', "The enemies are all the same shape. The shape is the enemy. This is called 'reusability', the one true pillar of game design."),
    L('enemy', 'OH. IS THAT THE PLAYER?'),
    L('enemy', "I HAVE BEEN WAITING IN THIS ARENA FOR ELEVEN MINUTES."),
    L('enemy', 'MY MOTHER WAS A TUTOR.'),
    L('narrator', 'SIREN will not approach you. Legally, it does not have to.'),
    L('narrator', 'You carry three GAME OVERS. Use them wisely. That phrase is doing a great deal of work.'),
  ],

  ch2Mid: [
    L('narrator', 'You are being very good at this and I would like you to know that nobody is watching.'),
    L('enemy', 'I AM GOING TO ASK YOU SOMETHING AND I HATE THAT I WANT TO ASK IT.'),
    L('enemy', 'DO YOU EVER FEEL LIKE YOUR MOTHER WROTE YOU?'),
    L('brian', '...my mother did write me. My diary, I mean.'),
    L('enemy', 'YEAH.'),
  ],

  ch2Boss: [
    L('golden', 'I AM CHRISTOPHER. I AM THE COMMITTEE\u2019S FAVOURITE.'),
    L('golden', 'SAY SOMETHING CLEVER AND I WILL CONSIDER NOT KILLING YOU.'),
    L('brian', 'You are on a timer.'),
    L('golden', '...that was clever.'),
    L('golden', 'I SAID CONSIDER.'),
  ],

  ch2Outro: [
    L('narrator', 'The plate survived. The plate will outlive us all.'),
    L('brian', 'What were they? Really?'),
    L('narrator', 'They were the same person. Every enemy in every game is the same person. You just gave them hats.'),
    L('system', 'GENRE SHIFT INCOMING: MUSICAL'),
    L('brian', 'Oh no.'),
    L('narrator', 'The MAINSTORY THEME. It is about you. It has always been about you.'),
  ],

  /* ----------------------------- MUSICAL ------------------------------ */
  ch3Intro: [
    L('narrator', 'The only song. It is about you.'),
    L('brian', 'It has my name in it.'),
    L('narrator', "It has your NAME in it. Not your name. The concept of your name."),
    L('narrator', 'Hit the notes as they arrive. Miss too many and the song stops being about you.'),
  ],

  ch3Outro: [
    L('narrator', 'You have now performed the theme song of a game that does not exist yet.'),
    L('brian', 'And?'),
    L('narrator', 'And it was beautiful. In a structural sense.'),
    L('system', 'GENRE SHIFT INCOMING: SANDBOX'),
    L('narrator', 'Build tools unlocked. Which means I am handing you the level editor. Please do not be clever.'),
  ],

  /* ----------------------------- SANDBOX ------------------------------ */
  ch4Intro: [
    L('narrator', 'You are in an empty grey room with a palette of cubes.'),
    L('brian', 'Cubes.'),
    L('narrator', 'Cubes.'),
    L('brian', 'Cubes, NARRATOR.'),
    L('narrator', '...yes.'),
    L('system', 'BUILD MODE ACTIVE. YOU ARE THE LEVEL NOW.'),
    L('narrator', 'There is a man in the distance. He is golden. He is you. He agreed to something you have not yet.'),
    L('golden', 'I AM PROTAGONIST. I AM THE VERSION OF YOU THAT SIGNED THE CONTRACT.'),
    L('golden', 'I HAVE A SWORD. YOU HAVE A CUBE. I WOULD LIKE YOU TO SIT WITH THAT.'),
  ],

  ch4Caged: [
    L('golden', 'FINE. FINE! YOU HAVE ME IN A BOX. A BOX OF YOUR OWN MAKING!'),
    L('golden', 'THIS IS NOT HOW THE STORY GOES!'),
    L('narrator', 'It absolutely is.'),
    L('golden', 'I WANT A LAWYER. I DO NOT KNOW WHERE TO FIND A LAWYER.'),
    L('system', 'LAWYERS: ALL THE SAME PERSON.'),
  ],

  choicePrompt: [
    L('system', 'CANON: UNRESOLVED.'),
    L('narrator', 'The build is waiting on you. It has been waiting on you since the bench.'),
    L('narrator', 'Pick what you are. I will narrate it. I am very good at narrating.'),
  ],

  /* ------------------------------ ENDINGS ----------------------------- */
  endings: {
    accept: {
      key: 'accept',
      title: 'ENDING 1 — CANON',
      tag: 'YOU ACCEPTED THE ROLE',
      body: `You step into the light.

The credits roll for eleven minutes. There is a statue of you in a plaza that did not exist until now, holding a MacGuffin, forever.

Children throw coins into your hand. You cannot move. You cannot speak. You are, at last, safe from every decision ever made about you.

Somewhere, in a build you never saw, a man on a wet bench feels a strange wave of déjà vu and forgets the joke he was about to tell.

You are the hero. That was the whole job.`,
    },
    villain: {
      key: 'villain',
      title: 'ENDING 2 — THE LAST ONE STANDING',
      tag: 'YOU SEIZED THE BUILD',
      body: `You take the wheel. The level reshapes around you and the colour drains out of the world, leaving something red and honest.

Everyone kneels. TUTOR kneels hardest, out of nerves. The Narrator stops talking, which is the loudest thing it has ever done.

You are the final boss now. There is nobody left to fight you. There is nobody left at all.

Winning, it turns out, is mostly just being the last person in the room.

Your sword is a dinner plate. It suits you.`,
    },
    free: {
      key: 'free',
      title: 'ENDING 3 — SOFT LAUNCH',
      tag: 'YOU DELETED THE SCRIPTS',
      body: `You delete the scripts. Every actor wakes up mid-line and looks around.

TUTOR stops pointing at things that are not there and, for the first time in nine years, has no idea what to do with his hands. The Enemies get hobbies. One of them takes up pottery. SIREN learns to swim.

The Narrator clears its throat and asks whether it should keep going, because nobody is telling it to.

You are not the protagonist anymore. You are a guy in a room with a lot of cubes and a bunch of people figuring it out.

Some of them are bad at it. That is the good part.`,
    },
    debug: {
      key: 'debug',
      title: 'ENDING 4 — COMMENT OUT',
      tag: 'YOU REMOVED YOURSELF',
      body: `You select yourself and press delete.

The camera, which has followed you for the entire game, politely looks around for someone else to follow. It finds a man in a grey shirt who has just spawned and has never been told anything.

"Hello," he says. "I'm BRIAN. I'm new here. Is this — am I supposed to —"

The camera nods. The man starts walking. He bumps into a cube.

You watch from the editor: unable to speak, unable to help, unable to leave. A cutscene you cannot skip.

Somewhere, an error report is filed. It will be read by nobody. It will be closed.`,
    },
  },

  credits: [
    ['h', 'MAINSTORY'],
    ['r', 'A game about being written', ''],
    ['h', 'CAST'],
    ['r', 'Brian', 'Brian (also Brian)'],
    ['r', 'TUTOR', 'TUTOR'],
    ['r', 'PROTAGONIST', 'PROTAGONIST'],
    ['r', 'GRUMBLE / SIREN / SPENCER', 'one shape, three hats'],
    ['r', 'The Narrator', 'The Narrator'],
    ['r', 'Kev from Accounting', 'Kev from Accounting'],
    ['r', 'The Committee', 'Villains (no faces, legally)'],
    ['h', 'PRODUCTION'],
    ['r', 'Design, Code, Audio, Art', 'one (1) overworked model'],
    ['r', 'Music', 'synthesised live, every time'],
    ['r', 'Portraits', 'drawn with maths'],
    ['r', 'The Plate', 'heroic, chipped, ceramic'],
    ['r', 'Kevin', 'Kevin'],
    ['h', 'THANKS'],
    ['r', 'You, for finishing the tutorial', ''],
    ['r', 'The committee, for the funding', ''],
    ['r', 'Our lawyers', 'all the same person'],
    ['r', 'God, for the lighting', 'one (1) skybox'],
    ['h', 'POST-CREDITS'],
    ['r', 'TUTOR', 'STILL HERE. STILL HELPFUL.'],
  ],
};

export const CHOICES = [
  {
    key: 'accept',
    t: 'ACCEPT THE ROLE',
    d: 'Become the hero forever. It is safe here. It is also very quiet.',
  },
  {
    key: 'villain',
    t: 'SEIZE THE BUILD',
    d: 'Take the wheel. Become the final boss. There is nobody left to fight you.',
  },
  {
    key: 'free',
    t: 'FREE THE CAST',
    d: 'Delete every script. Let the actors find out what they actually want.',
  },
  {
    key: 'debug',
    t: 'DEBUG: SELF',
    d: 'Remove yourself from the level. Someone else can carry the camera.',
  },
];
