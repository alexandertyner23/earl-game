// Characters, dialogue, shop items and the first quest for this slice.
// Story beats follow CAMPAIGN.md: this is senior year, Bailey has just become head
// manager with JJ, and nobody has powers yet. All dialogue is a reviewable draft.

export const ITEMS = {
  water: { name: 'Case of water', price: 12, note: 'Twenty-four bottles for practice.' },
  sports: { name: 'Sports drink', price: 3, note: 'Blue flavor.' },
  granola: { name: 'Granola bar', price: 2, note: 'Oats and honey.' },
  gum: { name: 'Pack of gum', price: 1, note: 'Spearmint.' },
  postcard: { name: 'Stillwater postcard', price: 1, note: 'The arena at sunset.' },
  libcard: { name: 'Library card', price: 0, note: 'Edmon Low Library. Freshman year.' },
};

// Bailey's look, from ROSTER.txt and the brief's civilian outfit.
export const BAILEY = { skin: 'medium', hair: 'black', hairStyle: 'sideswept', shirt: 'cream', pants: 'navy', shoes: 'cream' };

export const QUEST = {
  id: 'first-day', title: 'First Day as Head Manager',
  steps: [
    { text: 'Meet JJ on the main court', target: 'jj' },
    { text: 'Buy a case of water at Corner Mart', target: 'hank' },
    { text: 'Bring the water to JJ', target: 'jj' },
    { text: 'Find Alex at Eight Ball Hall', target: 'alex' },
    { text: 'Play a game of eight-ball with Alex', target: 'alex' },
    { text: 'Explore Stillwater', target: null },
  ],
};

const greet = (s, id, first, again) => (s.met[id] ? again : first);

/* Each NPC: where they stand, how they look, and a talk(state) that returns a dialogue node.
   A node is { text, options: [{ label, next?, run? }] }. next returns the following node;
   run(state, game) changes the game. A missing next ends the conversation. */
export const NPCS = [
  {
    id: 'jj', name: 'JJ', role: (s) => (s.story && !s.story.done ? 'Manager, second year' : 'Head manager'), area: 'bowl', x: -11.6, z: -60.2, yaw: 0, pose: 'arms', when: (s) => !s.story || s.story.done || !['M01', 'M02'].includes(s.story.m),
    look: { skin: 'light', hair: 'brown', hairStyle: 'short', shirt: 'black', pants: 'navy', shoes: 'white' },
    talk(s) {
      const step = s.quest.step;
      if (step === 0) return {
        text: "There he is. Head manager Bailey. Feels weird saying it, right? Okay, first real problem of the year: practice is at three and the cooler's empty.",
        options: [
          { label: "I'll grab water. Corner Mart?", run: (s, g) => { g.advance(1); g.toast('Objective updated'); }, next: () => ({ text: "Yeah, a case of the big bottles. Hank knows us. And hey, we've got this. Little more responsibility, that's all.", options: [{ label: 'On it.' }] }) },
          { label: "Feels weird. Good weird.", next: () => ({ text: "Third year for me, first year in charge. We'll figure it out. Can you grab the water from Corner Mart?", options: [{ label: "Yeah, I'm on it.", run: (s, g) => { g.advance(1); g.toast('Objective updated'); } }] }) },
        ],
      };
      if (step === 1) return { text: s.bag.water ? "You got it? Bring it over to the cooler." : "Corner Mart's across Main Street, right next to Eight Ball Hall. Case of water.", options: [{ label: 'Be right back.' }] };
      if (step === 2) {
        if (s.bag.water) return {
          text: "Perfect. You're a lifesaver.",
          options: [{ label: 'Here you go.', run: (s, g) => { g.take('water'); g.giveCash(15, 'JJ paid you back'); g.arenaWater(true); g.advance(3); }, next: () => ({ text: "Here's the money back, plus a little extra. Oh, Alex texted. He's at Eight Ball Hall waiting on you. Go, I'll set up the rest.", options: [{ label: 'Thanks, JJ.' }] }) }],
        };
        return { text: "Did you get the water? Corner Mart, across the street.", options: [{ label: 'Going now.' }] };
      }
      return {
        text: greet(s, 'jj2', "Court's set. We actually look like we know what we're doing.", 'Practice in a bit. Go have fun, you earned it.'),
        options: [
          { label: 'How long have you been doing this?', next: () => ({ text: "Third year. Coach's chair on game days, every away trip. You'll be on all of them with me now.", options: [{ label: 'Can\'t wait.' }] }) },
          { label: 'See you at practice.', run: s => { s.met.jj2 = true; } },
        ],
      };
    },
  },
  {
    id: 'seth', name: 'Seth', role: 'Manager', area: 'bowl', x: 9, z: -49, yaw: -Math.PI / 2, wander: [[9, -49], [12, -45], [8, -43], [6, -50]],
    look: { skin: 'light', hair: 'brown', hairStyle: 'short', shirt: 'orange', pants: 'navy', shoes: 'white' },
    talk(s) {
      return {
        text: greet(s, 'seth', "Hey, boss. Kidding. Mostly. Fourth year and I still get lost in the service hallways.", 'Rebounding for nobody. Practicing my practicing.'),
        options: [
          { label: 'What are you working on?', next: () => ({ text: "Water, towels, warm-up shirts on game days. Today I'm just making sure the balls actually hold air.", options: [{ label: 'Important work.' }] }) },
          { label: 'Where is everybody?', next: () => ({ text: "JJ's by the bench. Jaxon's in the lobby, probably on his way to lift. David's around somewhere. He always is.", options: [{ label: 'Thanks.' }] }) },
          { label: 'See you later.' },
        ],
      };
    },
  },
  {
    id: 'jaxon', name: 'Jaxon', role: 'Manager', area: 'arena', x: -7, z: 3.2, yaw: 0, pose: 'lean', when: (s) => !(s.story && !s.story.done && s.story.m === 'M04' && s.story.step !== 'findJaxon'), // in M04 he heads to the weight room
    look: { skin: 'light', hair: 'brown', hairStyle: 'short', beard: true, shirt: 'black', pants: 'blue', shoes: 'white', height: 1.74 },
    talk(s) {
      return {
        text: greet(s, 'jaxon', "Bailey. Head manager now, huh? Proud of you, man. Seriously.", 'Heading to lift before practice. Five-thirty tomorrow if you want in.'),
        options: [
          { label: 'Where are you headed?', next: () => ({ text: "Weight room. Same as every day. Hours in there, man. Gotta show up even when nobody's watching.", options: [{ label: "That's real." }] }) },
          { label: 'Want to play pool later?', next: () => ({ text: "Maybe. You and Alex have that table at Eight Ball Hall on lock though.", options: [{ label: "There's room." }] }) },
          { label: 'Later, Jaxon.' },
        ],
      };
    },
  },
  {
    id: 'david', name: 'David', role: 'Custodian', area: 'arena', x: -5.2, z: 7.6, yaw: Math.PI / 2, pose: 'mop',
    look: { skin: 'light', hair: 'gray', hairStyle: 'short', shirt: 'darkGray', pants: 'darkGreen', shoes: 'black', cap: 'darkGreen', height: 1.72, sleeves: 'long' },
    talk(s) {
      return {
        text: greet(s, 'david', "Evening, Bailey. Watch the wet spot. Thirty years mopping this lobby and it still finds a way to get dirty.", 'Floor\'s dry now. Mostly.'),
        options: [
          { label: 'Thirty years here?', next: () => ({ text: "Thirty this fall. I know every creak in this building. Every pipe, every door that sticks. Old place has stories.", options: [{ label: 'Tell me one sometime.', next: () => ({ text: 'Sometime. When you\'ve got more than five minutes.', options: [{ label: 'Deal.' }] }) }] }) },
          { label: 'Need a hand?', next: () => ({ text: "Ha. You've got your own floor to worry about now. But thank you. Not many people ask.", options: [{ label: 'Anytime.' }] }) },
          { label: 'Have a good night, David.' },
        ],
      };
    },
  },
  {
    id: 'hank', name: 'Hank', role: 'Clerk, Corner Mart', area: 'mart', x: 4.5, z: 11.3, yaw: 0,
    look: { skin: 'light', hair: 'auburn', hairStyle: 'long', shirt: 'orange', pants: 'blue', shoes: 'black' },
    talk(s) {
      return {
        text: s.quest.step === 1 && !s.bag.water ? "Hey, it's the basketball kid. Let me guess, water? Cases are in the back fridge, I'll ring you up here." : greet(s, 'hank', 'Welcome to Corner Mart. Holler if you need anything.', 'Back again? What can I get you?'),
        options: [
          { label: "I'd like to buy something.", run: (s, g) => g.openShop() },
          { label: 'How\'s business?', next: () => ({ text: 'Busy on game nights, slow on Sundays. Same as it\'s been forever.', options: [{ label: 'Makes sense.' }] }) },
          { label: 'See you, Hank.' },
        ],
      };
    },
  },
  {
    id: 'rhonda', name: 'Rhonda', role: 'Owner, Eight Ball Hall', area: 'hall', x: -6.4, z: 17.3, yaw: 0,
    look: { skin: 'darkBrown', hair: 'brown', hairStyle: 'earLength', shirt: 'teal', pants: 'navy', shoes: 'black' },
    talk(s) {
      return {
        text: greet(s, 'rhonda', "Welcome to Eight Ball Hall. You look like somebody who plays more than he admits.", 'My favorite regular. Don\'t tell the others.'),
        options: [
          { label: 'Can I get a table?', next: () => ({ text: "Fresh felt on all four, sugar. Grab any table and practice. Walk up to one and I'll rack it.", options: [{ label: 'Practice on table one', run: (s, g) => g.startPool({ table: 0, practice: true }) }, { label: 'Maybe later.' }] }) },
          { label: 'What\'s the tournament?', next: () => ({ text: "Eight-ball championship. Beginner bracket, a bank-shot challenge, then the final. Win it and your name goes on the wall.", options: [{ label: 'Sounds good to me.' }] }) },
          { label: 'Thanks, Rhonda.' },
        ],
      };
    },
  },
  {
    id: 'alex', name: 'Alex', role: 'Manager, your best friend', area: 'hall', x: 6.2, z: 14.7, yaw: -Math.PI / 2, pose: 'cue', when: (s) => !s.story || s.story.done || !['M01', 'M02', 'M03'].includes(s.story.m),
    look: { skin: 'light', hair: 'darkBrown', hairStyle: 'shaggy', shirt: 'orange', hoodie: true, pants: 'black', shoes: 'white' },
    talk(s) {
      const rack = (label) => ({ label, run: (s, g) => { if (s.quest.step === 3) g.advance(4); g.startPool({ table: 3, opponent: 'alex' }); } });
      // right after a game
      if (s.poolResult) {
        const r = s.poolResult; s.poolResult = null;
        const firstGame = s.quest.step === 4 && !s.quest.done;
        const done = (s, g) => { if (firstGame) { g.advance(5); g.completeQuest(); } };
        if (r === 'won') return { text: firstGame ? "Okay, okay. Head manager AND a shooter. I'm buying the sodas. Rhonda's tournament board is right there, you know. Just saying." : "Again? You're getting scary at this.", options: [{ label: 'Rematch any time.', run: done }, { label: 'Tournament, huh?', run: done, next: () => ({ text: "Beginner bracket's open. Sign up with Rhonda when you're ready. I'll be in the front row.", options: [{ label: 'Deal.' }] }) }] };
        if (r === 'lost') return { text: firstGame ? "Good game, man. Seriously. You had me nervous on the 8. Next one's yours." : "Close one. You're getting better every game.", options: [{ label: 'Next time.', run: done }, rack('Rack them again.')] };
        return { text: "Bailing on me? It's fine. The table's not going anywhere.", options: [rack("Fine, let's play."), { label: 'Later.' }] };
      }
      if (s.quest.step === 3) return {
        text: "Finally! Head manager. Look at you. How's it feel?",
        options: [
          { label: "Like I have no idea what I'm doing.", next: () => ({ text: "Perfect. Neither did we last year, and we figured it out. Rhonda just re-felted the tables. One game? Real rules.", options: [rack("Rack 'em."), { label: 'Give me a minute.', run: (s, g) => g.advance(4) }] }) },
          { label: 'Pretty good, honestly.', next: () => ({ text: "Good. You deserve it, man. Fresh felt on every table. Eight-ball, real rules. You break.", options: [rack("Let's play."), { label: 'Give me a minute.', run: (s, g) => g.advance(4) }] }) },
        ],
      };
      if (s.quest.step === 4 && !s.quest.done) return { text: "Table's ready whenever you are. You break, I'll rack.", options: [rack("Let's play."), { label: 'Not yet.' }] };
      return {
        text: greet(s, 'alex2', "Fresh felt, cold soda. Best part of the week.", "You're back. Game?"),
        options: [
          rack('Want to play a game?'),
          { label: 'Want to get food?', next: () => ({ text: "Always. Eskimo Joe's after practice? I'll text you.", options: [{ label: 'Sounds good.' }] }) },
          { label: 'What are you doing after college?', next: () => ({ text: "Honestly? No clue. Nobody says you gotta have it all figured out.", options: [{ label: 'Fair.' }] }) },
          { label: 'Later, Alex.', run: s => { s.met.alex2 = true; } },
        ],
      };
    },
  },
  // ---- campus characters (ROSTER.txt) and the people Bailey meets in missions M02-M03 ----
  {
    id: 'tessa', name: 'Tessa', role: 'Campus tour guide', area: 'outside', x: -33.6, z: -8.2, yaw: -1.6,
    look: { skin: 'medium', hair: 'brown', hairStyle: 'shaggy', shirt: 'red', pants: 'blue', shoes: 'darkGreen' },
    talk(s) { return { text: greet(s, 'tessa', "Hi! Tours leave from right here, every hour on the hour.", "Back for another tour? I'm kidding. Mostly."), options: [{ label: 'What should I see?', next: () => ({ text: 'Library, the arena, and the stadium behind it. And eat at least one burger on the Strip.', options: [{ label: 'Noted.' }] }) }, { label: 'Thanks, Tessa.' }] }; },
  },
  {
    id: 'okoye', name: 'Ms. Okoye', role: 'Head librarian, Edmon Low Library', area: 'library', x: 0, z: 25.4, yaw: 0,
    look: { skin: 'medium', hair: 'black', hairStyle: 'shaggy', shirt: 'orange', pants: 'darkGray', shoes: 'white' },
    talk(s) { return { text: greet(s, 'okoye', 'Welcome to Edmon Low. Reading rooms ahead, stacks behind them, study rooms upstairs.', 'Back again. The quiet floor misses you.'), options: [{ label: 'Any good books?', next: () => ({ text: 'Always. Tell me what you liked last and I will find you the next one.', options: [{ label: "I'll think about it." }] }) }, { label: 'Thanks.' }] }; },
  },
  {
    id: 'rae', name: 'Rae', role: 'Resident assistant, University Commons', area: 'dorm', x: 5, z: 23.2, yaw: 0,
    look: { skin: 'medium', hair: 'black', hairStyle: 'sideswept', shirt: 'orange', pants: 'blue', shoes: 'white' },
    talk(s) { return { text: greet(s, 'rae', 'Hey! Need anything? Laundry is down the hall, and the common room TV is first come, first served.', "How's the floor treating you?"), options: [{ label: 'All good.' }] }; },
  },
  {
    id: 'whitley', name: 'Professor Whitley', role: 'Professor, Classroom Building', area: 'lecture', x: -2.6, z: 2.6, yaw: .3,
    look: { skin: 'tan', hair: 'brown', hairStyle: 'short', shirt: 'brown', pants: 'charcoal', shoes: 'white' },
    talk(s) { return { text: 'Office hours are Tuesday and Thursday. Bring questions. The good ones never fit on a test.', options: [{ label: 'I will.' }] }; },
  },
  {
    id: 'lena', name: 'Lena', role: 'Student, engineering', area: 'outside', x: 16, z: -123.5, yaw: 2.4,
    look: { skin: 'fair', hair: 'auburn', hairStyle: 'long', shirt: 'teal', pants: 'denim', shoes: 'white', height: 1.66 },
    talk(s) { return { text: 'I finally learned where everything is. Took me a whole semester.', options: [{ label: 'Ha. Same.' }] }; },
  },
  {
    id: 'omar', name: 'Omar', role: 'Student, student section regular', area: 'outside', x: 19.5, z: -127.5, yaw: -1.2,
    look: { skin: 'brown', hair: 'black', hairStyle: 'curly', shirt: 'orange', pants: 'khaki', shoes: 'white', height: 1.8 },
    talk(s) { return { text: 'Front row, every home game. You coming?', options: [{ label: "Wouldn't miss it." }] }; },
  },
  {
    id: 'grace', name: 'Grace', role: 'Student, agricultural business', area: 'outside', x: 14.5, z: -129, yaw: 1,
    look: { skin: 'light', hair: 'blonde', hairStyle: 'earLength', shirt: 'green', pants: 'denim', shoes: 'brown', height: 1.68 },
    talk(s) { return { text: 'Going home this weekend to help with harvest. Want me to bring you back some peaches?', options: [{ label: 'Yes, please.' }] }; },
  },
  {
    id: 'luke', name: 'Luke Melton', role: 'Head manager, junior year', area: 'bowl', x: -12.9, z: -61.2, yaw: Math.PI - .3, pose: 'arms', when: (s) => !!s.story && !s.story.done && s.story.m === 'M03',
    look: { skin: 'fair', hair: 'brown', hairStyle: 'earLength', shirt: 'gray', pants: 'khaki', shoes: 'white', height: 1.82 },
    talk(s) { return { text: 'Rack out, rebounds, then everything goes back where it lives.', options: [{ label: 'Got it.' }] }; },
  },
  {
    id: 'alexj', name: 'Alex', role: 'New manager, junior year', area: 'bowl', x: -9.8, z: -33.4, yaw: -.4, when: (s) => !!s.story && !s.story.done && s.story.m === 'M03',
    look: { skin: 'light', hair: 'darkBrown', hairStyle: 'shaggy', shirt: 'orange', hoodie: true, pants: 'black', shoes: 'white' },
    talk(s) { return { text: 'You good? We\'re crushing this.', options: [{ label: 'Ha. Yeah.' }] }; },
  },
  // students walking around outside. Generic but with stable names and looks.
  {
    id: 'maya', name: 'Maya', role: 'Student', area: 'outside', x: -20, z: -5, yaw: 0, wander: [[-30, -5], [-10, -5], [-5, -15], [-5, -40], [-5, -15]],
    look: { skin: 'brown', hair: 'black', hairStyle: 'long', shirt: 'green', pants: 'denim', shoes: 'white', height: 1.66 },
    talk(s) {
      return {
        text: greet(s, 'maya', 'Hey! Are you a manager for the basketball team? I see you at the games.', 'Hi again!'),
        options: [
          { label: 'Where\'s Corner Mart?', next: () => ({ text: "Across Main Street from the arena, on the south side. Red sign. You can't miss it.", options: [{ label: 'Thanks!' }] }) },
          { label: 'What are you studying?', next: () => ({ text: 'Engineering. Ask me again during finals and I might say something else.', options: [{ label: 'Good luck.' }] }) },
          { label: 'Have a good one.' },
        ],
      };
    },
  },
  {
    id: 'chris', name: 'Chris', role: 'Student', area: 'outside', x: 30, z: 5.2, yaw: Math.PI / 2, wander: [[12, 5.2], [55, 5.2], [60, 4.8], [20, 5]],
    look: { skin: 'fair', hair: 'blonde', hairStyle: 'short', shirt: 'blue', pants: 'charcoal', shoes: 'gray' },
    talk(s) {
      return {
        text: greet(s, 'chris', "Sup. You headed to Eight Ball Hall? Rhonda'll take your money if you let her.", 'Sup.'),
        options: [
          { label: 'Is she that good?', next: () => ({ text: "She bank-shotted me off three rails once. Didn't even look.", options: [{ label: 'Noted.' }] }) },
          { label: 'Where are you going?', next: () => ({ text: 'Library. Supposedly. Probably food first.', options: [{ label: 'Respect.' }] }) },
          { label: 'Later.' },
        ],
      };
    },
  },
  {
    id: 'jordan', name: 'Jordan', role: 'Student', area: 'outside', x: -25, z: 24, yaw: 0, wander: [[-25, 24], [-18, 18], [-20, 28], [-30, 30]],
    look: { skin: 'darkBrown', hair: 'black', hairStyle: 'buzz', shirt: 'red', pants: 'black', shoes: 'white', height: 1.82 },
    talk(s) {
      return {
        text: greet(s, 'jordan', "You hoop? This court's open whenever. Rim's a little bent though.", 'Still a little bent.'),
        options: [
          { label: 'Maybe later.', next: () => ({ text: "Cool. Bring a ball, mine's flat.", options: [{ label: 'Will do.' }] }) },
          { label: 'Do you know where the arena is?', next: () => ({ text: "The big brick one, north side of Main Street. Gallagher-Iba. Doors are under the stone canopy.", options: [{ label: 'Thanks.' }] }) },
          { label: 'See you.' },
        ],
      };
    },
  },
];

/* The basketball offices (their own floor, up from the Level 2 concourse): staff at their desks.
   Each sits in the chair at their desk, facing their computer. */
const desk = (id, name, role, x, z, yaw, look, first, again, topics) => ({
  id, name, role, area: 'offices', x, z, yaw, seat: .55, pose: 'type', look: { shoes: 'black', pants: 'charcoal', ...look },
  talk(s) { return { text: greet(s, id, first, again), options: [...topics.map(([q, a]) => ({ label: q, next: () => ({ text: a, options: [{ label: 'Thanks.' }] }) })), { label: 'See you later.' }] }; },
});
const seatAt = (x, z, yaw, back = .7) => [x - Math.sin(yaw) * back, z - Math.cos(yaw) * back]; // the chair is behind the desk
const OFFICE = [
  ['miller', 'James Miller', 'Associate head coach', -6.2, -33.2, Math.PI / 2, { skin: 'light', hair: 'black', hairStyle: 'curly', shirt: 'charcoal', sleeves: 'long' },
    'Bailey! Come in, come in. Door\'s always open, you know that.', 'Back again? Grab a chair.', [['What are you working on?', 'Opponent tendencies. Every team has a habit. Find it and you\'re halfway there.'], ['How do you stay so positive?', 'Easy. I get to do this for a living. Smile, man.']]],
  ['jr', 'Jordan Rutherford', 'Assistant director of scouting', -8.2, -38.5, -Math.PI / 2, { skin: 'darkBrown', hair: 'brown', hairStyle: 'shaggy', shirt: 'orange' },
    'Welcome to the Trenches. Pull up a chair, just don\'t touch my second monitor.', 'Trenches never sleep.', [['What are you scouting?', 'Next three opponents. Sets, after-timeout plays, who hates going left.']]],
  ['zach', 'Zach Benn', 'Graduate assistant', -5.6, -37.45, 0, { skin: 'darkBrown', hair: 'black', hairStyle: 'short', shirt: 'gray', shoes: 'white' },
    'Hey, Bailey. If you\'re looking for coffee, the kitchen\'s past Pam\'s desk.', 'Still here. Always here.', [['What does a GA do?', 'Everything nobody else has time for. Film cut-ups, scouting, rebounding when you managers are busy.']]],
  ['tyler', 'Tyler Caron', 'Graduate assistant', -4.7, -40.4, -Math.PI / 2, { skin: 'medium', hair: 'auburn', hairStyle: 'shaggy', shirt: 'gray', shoes: 'brown' },
    'Trenches life. You get used to the smell of energy drinks.', 'You again. Want a can? Mini fridge.', [['Busy day?', 'Clipping every pick-and-roll from their last four games. So, yes.']]],
  ['brady', 'Brady Priess', 'Director of scouting and analytics', -8.2, -43.5, -Math.PI / 2, { skin: 'darkBrown', hair: 'black', hairStyle: 'shaggy', shirt: 'orange', shoes: 'darkGreen' },
    'Numbers guy, at your service. Want to know our best lineup? I have a spreadsheet for that.', 'The spreadsheet grew. It does that.', [['What do the numbers say?', 'Layups, free throws, corner threes. The math keeps saying the same thing every year.']]],
  ['eric', 'Eric Hunter Jr.', 'Graduate assistant', -5.6, -44.55, Math.PI, { skin: 'light', hair: 'brown', hairStyle: 'long', shirt: 'gray', shoes: 'white' },
    'What\'s up, Bailey. You need film clipped, I\'m your guy.', 'Need a clip? Give me five minutes.', [['How long have you been here?', 'Long enough to know the vending machine on Level 1 eats dollars. Use quarters.']]],
  ['keiton', 'Keiton Page', 'Assistant coach', 7.4, -31.3, -Math.PI / 2, { skin: 'brown', hair: 'lightBrown', hairStyle: 'buzz', shirt: 'orange' },
    'There he is. How are those rebounds coming?', 'Shooters shoot. Rebounders rebound. You\'re doing your job.', [['Any shooting tips?', 'Same release every time. Boring is good. Boring goes in.']]],
  ['dana', 'Dana Valentine', 'Assistant coach and offensive coordinator', 7.4, -34.9, -Math.PI / 2, { skin: 'brown', hair: 'black', hairStyle: 'earLength', shirt: 'black' },
    'Bailey. Grab a marker if you want to watch me draw the same play forty different ways.', 'Forty-one now.', [['What\'s the secret to a good offense?', 'Spacing. Everything is spacing. If the floor is crowded, nothing is open.']]],
  ['lou', 'Lou Gudino', 'Assistant coach', 7.4, -38.3, -Math.PI / 2, { skin: 'light', hair: 'darkBrown', hairStyle: 'curly', shirt: 'gray', sleeves: 'long' },
    'Bailey. Shouldn\'t you be down on the floor?', 'Film\'s at four. Don\'t be late.', [['Just saying hi.', 'Hi. Film\'s at four. Don\'t be late.'], ['What\'s on the screen?', 'Defense. Effort is the one thing nobody can hand you. You bring it or you don\'t.']]],
  ['pam', 'Pam Poe', 'Program coordinator', 6.6, -52.2, 0, { skin: 'light', hair: 'black', hairStyle: 'long', shirt: 'orange', shoes: 'darkGreen' },
    'Hi, sweetie! Coach is in, but knock first. Need anything?', 'Back so soon? The cookies are in the kitchen.', [['Where\'s the kitchen?', 'Past Alannah\'s desk, on the left. There are cookies. Don\'t tell the players.']]],
  ['lutz', 'Steve Lutz', 'Head coach', 8.3, -59.4, 0, { skin: 'light', hair: 'blonde', hairStyle: 'buzz', shirt: 'charcoal', sleeves: 'long' },
    'Bailey! Head manager. Proud of you, man. Have a seat.', 'Come on in. Always good to see you.', [['Nice view.', 'Best view on campus. Reminds me this place is bigger than any one of us.'], ['What\'s the plan this season?', 'Defend, rebound, share it. Same as every year. And thank you for everything you do down there.']]],
  ['alannah', 'Alannah Yeats', 'Director of basketball operations', 12.6, -52.2, 0, { skin: 'fair', hair: 'black', hairStyle: 'long', shirt: 'black', shoes: 'brown' },
    'Travel\'s booked, meals are booked, and the bus leaves at six sharp. Don\'t be late.', 'Six sharp. I mean it.', [['What does operations do?', 'If it isn\'t basketball, it\'s me. Flights, hotels, budgets, schedules, all of it.']]],
  ['sutton', 'Scott Sutton', 'Special assistant to the head coach', 19.85, -59.6, 0, { skin: 'light', hair: 'brown', hairStyle: 'short', shirt: 'gray' },
    'Bailey. Come on in. What can I do for you?', 'Door\'s open. Always.', [['What do you do here?', 'A little of everything for Coach. Scheduling, projects, the stuff that keeps the machine running.']]],
].map(([id, name, role, x, z, yaw, look, a, b, t]) => { const [cx, cz] = seatAt(x, z, yaw, { miller: .8, lutz: .85, pam: 1.32, sutton: .82 }[id] ?? .7); return desk(id, name, role, cx, cz, yaw, look, a, b, t); });
const golfDone = (s) => (s.story?.completed || []).includes('GOLF');
NPCS.push({
  id: 'pat', name: 'Pat', role: 'Golf pro, Lakeside Memorial', area: 'golf', x: -8, z: 4.3, yaw: Math.PI,
  look: { skin: 'brown', hair: 'black', hairStyle: 'short', shirt: 'darkGreen', pants: 'navy', shoes: 'brown', height: 1.78 },
  talk(s) {
    const opts = [
      { label: 'Tell me about the course.', next: () => ({ text: 'Lakeside opened in 1945. Labron Harris laid it out, the old Oklahoma State golf coach, and Tripp Davis redid it in 1998. Par 70, sixty-seven fifty from the tips. Narrow and wooded, so keep it in the short grass.', options: [{ label: 'Any advice?', next: () => ({ text: 'Number three is six-ten and plays every yard of it. Eight is all carry over the water. And the greens are quicker than they look.', options: [{ label: 'Thanks, Pat.' }] }) }] }) },
      { label: 'What about the back nine?', next: () => ({ text: 'Open and beautiful, but we\'re aerating the greens this week, so nobody plays it. Walk it if you want, it\'s all there. Front nine only for rounds.', options: [{ label: 'Got it.' }] }) },
    ];
    if (golfDone(s)) opts.unshift({ label: 'Can Alex and I play the front nine?', run: (s, g) => g.startGolf({}) });
    opts.push({ label: 'See you, Pat.' });
    return { text: greet(s, 'pat', 'Welcome to Lakeside. Range balls are on the porch side, the putting green is out front. Tee times off one and ten.', golfDone(s) ? (s.golf?.best ? `Back again! Your best front nine is ${s.golf.best}. Alex keeps telling everyone it was luck.` : 'Back again? First tee\'s open.') : 'Good to see you. First tee\'s open.'), options: opts };
  },
}, {
  id: 'alexg', name: 'Alex', role: 'Manager, your best friend', area: 'golf', x: -2, z: -11.2, yaw: Math.PI, pose: 'arms', when: (s) => golfDone(s) || (s.story?.m === 'GOLF' && !s.story.done && s.story.step === 'checkin'),
  look: { skin: 'light', hair: 'darkBrown', hairStyle: 'shaggy', shirt: 'orange', hoodie: true, pants: 'black', shoes: 'white' },
  talk(s) {
    return { text: ['Another nine? I want my revenge on number three.', 'You hit it so straight. It\'s honestly rude.', 'Loser buys at the grill. That\'s the rule. I just made the rule.'][Math.floor(Math.random() * 3)], options: [
      { label: 'Let\'s play the front nine.', run: (s, g) => g.startGolf({}) },
      { label: 'Ride home?', next: () => ({ text: 'Car\'s in the lot. Whenever you\'re ready, I\'m parked by the walk.', options: [{ label: 'Cool.' }] }) },
      { label: 'Later, man.' }] };
  },
});
NPCS.push(...OFFICE, {
  id: 'gavin', name: 'Gavin Roberts', role: 'Strength and conditioning coach', area: 'weights', x: 10.6, z: 12.5, yaw: Math.PI, pose: 'arms',
  look: { skin: 'fair', hair: 'brown', hairStyle: 'short', shirt: 'navy', pants: 'charcoal', shoes: 'black', height: 1.8 },
  talk(s) { return { text: greet(s, 'gavin', 'A manager in my weight room? Good. Grab a bar, I don\'t bite.', 'Hydrate. I\'m serious.'), options: [
    { label: 'What\'s on the board today?', next: () => ({ text: 'Squat, bench, curls, sled. Same as yesterday, a little heavier. That\'s the whole secret.', options: [{ label: 'Got it.' }] }) },
    { label: 'Is Jaxon in here a lot?', next: () => ({ text: 'Every morning. First one in. I\'ve never had to ask that kid twice.', options: [{ label: 'Sounds like him.' }] }) },
    { label: 'See you, Coach.' }] }; },
});

export const TOUCH_TIPS = ['Left thumb: drag to walk, push far to run. Right thumb: drag to look. Tap Talk near people and doors.'];
export const TIPS = [
  'Click the game to look around with the mouse. Press Esc to pause.',
  'Shift sprints. Space jumps. E talks to people and opens doors.',
  'M opens the map. Your objective is the gold diamond.',
  'A controller works too: left stick moves, right stick looks, A jumps, Y interacts.',
];
