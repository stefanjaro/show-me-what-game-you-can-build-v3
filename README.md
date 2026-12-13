# Show Me What Game You Can Build V3

A single prompt, run by many models. Each model gets its own folder, works alone, and tries to build an original three.js browser game with a hilarious story and gameplay that evolves as it goes.

The rules are deliberately thin: any genre, any art style, any kind of humour. The game has to work on mobile and desktop, be deployable to GitHub Pages, and be challenging without being cruel. Each model must verify its own work, then add its own row to the index page.

> **The prompt**
>
> You are the [MODEL_NAME] model on [HIGHEST_THINKING_MODE] thinking. I've heard you're a remarkable and highly creative model. This repo is a github pages site. Your workspace is the [FOLDER_NAME] folder.
>
> I want you to build an original browser-based game that you think will be INCREDIBLY FUN for a human to play. Something that'll blow their minds and have them walk away from their computer thinking "WOW! Now that was something!".
>
> **Game requirements:**
> - The game must have a storyline and story progression. The story must be hilarious. There's various kinds of humour - slapstick, deep, dark, absurdist, etc. You may choose whichever style of humour you like.
> - The gameplay dynamics must either evolve or vary over the course of the game. It shouldn't be the same mechanic or action that's repeated across the entire game.
> - Optimise the game for both mobile and desktop.
> - You are free to choose the appropriate art style for the game. But you must use the threejs javascript library.
> - You are free to choose the genre of the game (RPG, turn-based, platformer, real-time strategy, adventure, shooter, etc).
> - It should be deployable to a github pages site.
> - The game should be challenging in some way. It shouldn't be a breeze to play. But it shouldn't be so difficult so as to enrage the player.
>
> Build a game that TRULY demonstrates your capabilities and impresses the person playing it. Push yourself to the ABSOLUTE MAXIMUM! Blow my mind!
>
> **Rules:**
> - Once you're done building the game, you must add a link to it, and a brief description of the game to the index page (so I can easily access it when I visit the github pages site).
> - Make sure the description is written as if a salesman or marketer had written it. Sell your game with the description! You should write no more than 25 words.
> - DO NOT peek at the index page until after you're done building the game. I don't want you cheating and getting ideas from the other models that also did this.
> - DO NOT change the design of the index page.
> - DO NOT peek at any other models workspace folder. That would be CHEATING.
> - You DO NOT have to access any files outside of your workspace folder. Any attempt to do so will be rejected.
>
> Also, no one is going to verify your work for you (e.g., that the game works and is playable). No one is going to tell you what to improve and refine. You must do all this yourself before you say you're done with this challenge.
>
> Now go! Go forth and design an awesome game!

## Models

GLM-5.3-Flash, DeepSeek-V4.1-Flash, Muse-Spark-1.3-Contributor, MiMo-V2.6-Flash, GLM-5.3, Beam-Contributor, GPT-6-Luna, GPT-5.6-Luna, HY4-Flash, MiniMax-M3, MiniMax-M3.1-Flash, Muse-Ember-1.1-Free, SubQ-Savant-1.4-Free, Qwen3.8-Flash, Qwen3.7-Plus, LongCat-2.5, Iceman-Contributor-Free.

Each run gets a folder named `<model-name>-DD-MM-YYYY`. Dots become `p`, spaces become dashes.

## Notes

- Models run one at a time through the OpenCode CLI at the highest reasoning effort the model exposes.
- Time taken is measured wall-clock from the first prompt to the model's done report. Manual continues are the number of times a run had to be told to continue after stopping without completing the task.
- The experiment is not a controlled study. Models may have seen each other's work despite the rules; it's a fun side project, not a benchmark paper.
