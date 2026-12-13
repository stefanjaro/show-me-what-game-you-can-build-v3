const L = (who, text, cls) => ({ who, text, cls });

export const STORY = {
  intro: [
    L('GARY', "Barb. You're late."),
    L('BARB', "Late for what? The universe ended."),
    L('GARY', "Exactly. Which means we're down to our final delivery. Congratulations on being our last courier."),
    L('BARB', "Where is everybody else?"),
    L('GARY', "Promoted. To the void."),
    L('BARB', "That sounds bad."),
    L('GARY', "It's a lateral move."),
    L('GARY', "One package. One address. 'The Void, End of Everything, Attn: Whoever Is There.'"),
    L('BARB', "What's in the box?"),
    L('GARY', "That's what we in management call a 'you question.'"),
    L('GARY', "Rule one of Glump Express: we deliver. Rule two: don't open the package. Rule three: if you open the package, please refer to rule one."),
    L('BARB', "And if I don't come back?"),
    L('GARY', "Then we'll mark it 'delivered.' Optimistically."),
  ],

  act1Barks: [
    [2, 'GARY', "Hop in the van. Mind the brakes. They're... aspirational."],
    [9, 'GARY', "That's the Vhrex asteroid belt. Lovely bakery there once. It's gone now. Watch the croissant."],
    [18, 'GARY', "Collect the stamps! They're valuable. Not financially. Emotionally."],
    [27, 'BARB', "Why are there planets shaped like office supplies?"],
    [28.5, 'GARY', "The universe ended mid-sentence. Things got... creative."],
    [40, 'GARY', "Barb, the brakes are out."],
    [41, 'BARB', "WHAT?!"],
    [42.5, 'GARY', "Also the steering is 'advisory.' You're doing great."],
    [56, 'GARY', "The Sorting Depot is just ahead. The big building with the screaming."],
    [68, 'GARY', "Aim for the glowing door. Or don't. It's a door. It doesn't have feelings."],
  ],

  act1Fail: {
    title: "YOU HAVE BEEN<br>RETURNED TO SENDER",
    line: "The van has been collected. So has your dignity.",
  },

  act1to2: [
    L('BARB', "I made it."),
    L('GARY', "You made it! The van, however, is on fire."),
    L('BARB', "The van is on fire."),
    L('GARY', "The van is insured. Let's focus on the package."),
    L('GARY', "The outgoing chute is in the back of the depot. But first you need three forms: Form 27-B, Form 27-B-1, and the Emotional Damage Waiver."),
    L('BARB', "Why do I need an Emotional Damage Waiver?"),
    L('GARY', "Because you're about to meet HR."),
  ],

  act2Start: [
    L('GARY', "The clerks can't see you if you stay out of their flashlights. Temps are invisible to middle management. Walk with purpose."),
  ],

  act2Idle: [
    L('CLERK', "Clerk #4,081 has been waiting for a customer since Tuesday. Nobody knows which Tuesday."),
    L('CLERK', "I love the smell of staples in the morning."),
    L('CLERK', "If I file it under 'miscellaneous,' it becomes someone else's problem."),
    L('CLERK', "Has anyone seen my stapler? It has a little face on it."),
    L('CLERK', "I've been here so long my chair has a chair."),
  ],

  act2Spotted: [
    L('CLERK', "Is... is someone there? I smell a parcel."),
    L('CLERK', "Who goes there? Show me your badge. Or your soul. Either is fine."),
    L('CLERK', "A visitor! At this hour! In this economy!"),
  ],

  act2Caught: [
    L('CLERK', "You've been here before. Don't worry. You'll be here again."),
  ],

  act2Respawn: [
    L('GARY', "You're back at the entrance. HR says 'no hard feelings.' HR says a lot of things."),
  ],

  act2Forms: [
    [0, 'GARY', "Form 27-B! You can feel the bureaucracy radiating off it."],
    [1, 'GARY', "Form 27-B-1. It's 27-B's emotionally unavailable twin."],
    [2, 'GARY', "The Emotional Damage Waiver! Sign here. And here. And in your childhood."],
  ],

  act2AllForms: [
    L('GARY', "All forms collected. Now find the OUTGOING chute. Follow the smell of despair."),
  ],

  act2Fail: {
    title: "ESCORTED TO HR",
    line: "The forms were confiscated. Your hat was not.",
  },

  act2to3: [
    L('BARB', "I'm in the chute."),
    L('GARY', "Good. Try to land with dignity."),
    L('BARB', "It's... empty out here."),
    L('GARY', "That's the Void. It's very big on empty."),
    L('BARB', "There's a bench. And a mailbox. And... something enormous."),
    L('GARY', "Deliver the package, Barb. And remember: whatever it says, do not engage with its feelings."),
    L('THE VOID', "HELLO. IS SOMEONE THERE? HELLO? I HEARD A PARCEL."),
    L('GARY', "That's the customer. Be professional. But also... be human. If you can't manage human, be honest."),
    L('BARB', "That's the nicest thing you've ever said to me."),
    L('GARY', "Don't get used to it. I have a performance review after this."),
  ],

  act3Intro: [
    L('THE VOID', "OH. OH, YOU'RE TINY. ARE YOU A SNACK?"),
    L('BARB', "I'm a courier. I have a delivery for the Void?"),
    L('THE VOID', "THAT'S ME. I THINK. I LOST MY NAME A LONG TIME AGO. NOW I'M JUST... HERE."),
    L('THE VOID', "DO YOU WANT A HUG? I'M VERY GOOD AT HUGS. I HAVE BEEN PRACTICING ON GALAXIES."),
    L('BARB', "I'd love one, but you're a bit... gravitational."),
    L('THE VOID', "I'LL BE GENTLE."),
    L('GARY', "Barb, that is a Class 5 Loneliness Entity. It doesn't know its own strength. Survive until it calms down."),
    L('BARB', "SURVIVE?!"),
    L('GARY', "I meant 'socialize.' Typo."),
  ],

  bossBarks: {
    p1: [
      [1, 'GARY', "It's not attacking. It's expressing affection. At terminal velocity."],
      [10, 'GARY', "Hug incoming. Dodge with your feelings."],
      [19, 'GARY', "The package is insured. You are not."],
    ],
    p2: [
      [2, 'THE VOID', "WHY DO YOU KEEP RUNNING? I'M WARM."],
      [9, 'GARY', "Fun fact: the Void is mostly empty. Like your performance review."],
      [20, 'THE VOID', "I'M SORRY. I DON'T REMEMBER HOW TO BE SMALL."],
    ],
    p3: [
      [2, 'THE VOID', "...I'M TIRED OF BEING BIG."],
      [10, 'GARY', "It's crying. Dodge the tears. Politely."],
      [20, 'GARY', "It's calming down. Get ready to deliver."],
    ],
  },

  act3Fail: {
    title: "HUGGED TO DEATH",
    line: "It was warm. It was sincere. It was 40,000 tons of affection.",
  },

  delivery: [
    L('THE VOID', "IS THAT... FOR ME?"),
    L('BARB', "Package for the Void. Sign here."),
    L('THE VOID', "I DON'T HAVE HANDS."),
    L('BARB', "You have like twelve."),
    L('THE VOID', "THEY'RE DECORATIVE."),
  ],

  deliveryChoice: {
    prompt: "The Void leans closer. What do you say?",
    options: [
      "That'll be four stamps.",
      "Somebody remembered you.",
      "I'm sorry nobody came sooner.",
    ],
    reactions: [
      [L('THE VOID', "I DON'T HAVE STAMPS. I HAVE ONLY ETERNITY."), L('BARB', "We take exact change.")],
      [L('THE VOID', "...SOMEBODY... REMEMBERED?")],
      [L('THE VOID', "THANK YOU FOR SAYING SO. NOBODY EVER SAYS SO.")],
    ],
  },

  tossPrompt: "Toss the package into the Void's open hand.",

  tossMiss: [
    L('THE VOID', "IT WENT INTO THE VOID."),
    L('BARB', "Everything goes into the void. That's the problem."),
    L('THE VOID', "I CAUGHT IT. I CAUGHT IT WITH MY FEELINGS."),
  ],

  ending: [
    L('THE VOID', "OH. IT'S WARM."),
    L('THE VOID', "IT'S... A CAKE."),
    L('BARB', "It's a birthday cake."),
    L('THE VOID', "BUT... WHOSE BIRTHDAY?"),
    L('BARB', "Yours. The address said 'Whoever Is There.' We checked. It's you."),
    L('THE VOID', "NOBODY EVER REMEMBERS MY BIRTHDAY. I DIDN'T EVEN REMEMBER MY BIRTHDAY."),
    L('GARY', "Technically it's 13.8 billion years late. That's on brand."),
    L('THE VOID', "WHO SENT IT?"),
    L('BARB', "The universe. Return address just says 'everyone.'"),
    L('THE VOID', "OH."),
    L('BARB', "Make a wish."),
  ],

  afterWish: [
    L('THE VOID', "I WISHED FOR SOMEONE TO STAY."),
    L('GARY', "Barb, the handbook doesn't have a rule about cake."),
    L('BARB', "It does now. Rule four."),
    L('BARB', "Looks like your wish came true. I'm on my break."),
    L('GARY', "Barb, your break was 13.8 billion years ago."),
    L('BARB', "Then I'm overdue."),
  ],

  outro: [
    "The Void blew out the candle. The universe, which had been holding its breath, exhaled.",
    "Somewhere, a new one flickered on. It was small. It was warm. It had a suspicious amount of paperwork.",
  ],

  controlHints: {
    desktop: "ARROWS / WASD to move · SPACE advances dialogue · P pauses",
    mobile: "DRAG anywhere to move · TAP to advance dialogue",
  },
};
