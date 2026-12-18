# Pool Boy: The First Shot — story mode, milestone 1

A playable 3D third-person slice of the story mode, built with Three.js. It runs in any modern desktop browser. There's nothing to install and no build step.

## Run it

The game loads its code as modules and fetches its music, so it needs a web server rather than opening the file directly. From the repository root:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/pool-boy/ in a browser. Three.js loads from the jsDelivr CDN (version 0.160.0), so the first load needs an internet connection.

## Controls

| Action | Keyboard and mouse | Controller |
|---|---|---|
| Move | W A S D | Left stick |
| Look around | Mouse (click the game first), or arrow keys | Right stick |
| Sprint | Shift | Right bumper or trigger |
| Walk slowly | C | Push the stick a little |
| Jump | Space | A / Cross |
| Talk, open doors | E | Y / Triangle |
| Choose a reply | 1 to 4, or click | D-pad and A |
| Map | M | View / Touchpad |
| Pause | Esc | Menu / Options |
| Camera distance | Mouse wheel | |

If the browser won't capture the mouse, for example inside an embedded viewer, hold the mouse button and drag to look around.

## What's in this slice

- **Bailey** in his civilian outfit (cream shirt, navy pants, cream shoes), with a third-person camera you can turn all the way around. The camera won't pass through walls.
- **One block of Stillwater:** Main Street and Knoblock Street with sidewalks, crosswalks, street lamps, parked cars, a park with a pond and a half court, and a lecture hall.
- **Three places you can go inside**, each a separate interior reached through its door:
  - **Gallagher-Iba Arena:** lobby, trophy case, the main court at full size (28.65 × 15.24 m) with hoops, stands, benches and a jumbotron.
  - **Corner Mart:** aisles, fridges and a checkout where Hank sells items.
  - **Eight Ball Hall:** four pool tables under hanging lamps, a cue rack, the counter and the tournament board.
- **10 characters you can talk to:** JJ, Seth, Jaxon and David at the arena, Hank at Corner Mart, Rhonda and Alex at Eight Ball Hall, and three students walking around outside (Maya, Chris, Jordan). Each has a greeting that changes after you've met, two or three topics, and lines that depend on the quest.
- **First quest, "First Day as Head Manager":** meet JJ on the court, buy a case of water at Corner Mart, bring it back, then find Alex at Eight Ball Hall. It has objective markers in the world, on the minimap and on the map, with the distance to go.
- **Shop and cash:** start with $40. Buy items from Hank and see them in your bag. Bailey carries the water case in his arms.
- **Menus:** title screen (Continue, New game, Settings, Controls), pause (Resume, Map, Missions, Bag, Settings, Save, Save and quit), a full map you can drag and zoom, and confirmation before a new game replaces a save.
- **Settings that work:** master, music, sound effect and ambience volumes, camera sensitivity, invert Y, field of view, shadows and text size. They're saved in the browser.
- **Saving:** one save slot in the browser's local storage, versioned. It autosaves at every quest step, purchase and door, and you can save from the pause menu. Continue resumes where you saved.
- **Music:**
  - **"Break Point"**, the main theme, on the title screen
  - a sunny version of the melody outside
  - a calm version indoors
  It cross-fades as you go through doors. All three were composed in code (see `tools/compose-loops.html` and `../pool-boy-theme/`). The loops repeat without a gap.
- **Sound:** footsteps that change on concrete, wood and tile; doors; menu clicks; the register; a quest chime; street air with birds outside and room tone inside.

## Test report

These were run in headless Chromium with software WebGL:

- **Boot:** title screen, then new game. No script errors.
- **Full quest, start to finish:** talking to JJ moved to step 1; buying water moved to step 2 (cash 40 → 28, then gum → 27); giving JJ the water moved to step 3 (cash +15, water removed from the bag, water shown at the cooler); talking to Alex completed the quest.
- **Save and reload:** after a reload, Continue showed "Eight Ball Hall · just now" and restored the area, cash, bag and quest step.
- **Doors:** all six (into and out of each interior) work.
- **Walls:** walking into the arena wall stops Bailey at the wall.
- **Jump:** jumping goes up and comes back down.
- **Map:** shows the right area, with the objective marker and NPC labels.
- **Music:** the loops decode at exactly their composed lengths (80.0 s and 109.71 s).

Not yet tested:

- frame rate on real hardware
- a physical controller (the code uses the standard Gamepad API)
- Safari and Firefox

## Not in this slice yet

These are planned for later milestones in the brief:

- combat and powers
- the pool minigame (Rhonda's tables are "being re-felted")
- other missions
- NPC daily schedules
- more buildings
- driving
- cutscenes
- phone, journal, suit and abilities screens

## Placeholders and assets

- **Characters** are simple stand-in figures built from shapes in code, using the colours and hair from ROSTER.txt. They aren't rigged models and don't try to look like real people.
- **The world** is built from boxes with textures drawn in code. The layout is fictional and isn't a survey of the real campus. There are no logos or university marks.
- **Music and sound** are all original and generated in code, with no third-party audio.
- **Three.js** is MIT licensed.

## Files

- `index.html`: the page, HUD and menu markup, and styles
- `js/main.js`: game loop, player, camera, collisions, NPCs, dialogue, shop, quest, menus, map, saving, input
- `js/world.js`: streets, buildings and the three interiors, with colliders and doors
- `js/people.js`: the stand-in character builder and its walk and idle animation
- `js/data.js`: characters, dialogue, items and the quest
- `js/audio.js`: music cross-fades, sound effects and ambience
- `music/`: `break-point.mp3` (main theme, title screen), `outside.mp3`, `inside.mp3`
- `tools/compose-loops.html`: rebuilds the two loops


## Pool (step 3)

Eight Ball Hall has four regulation nine-foot tables (2.54 x 1.27 m playing surface, 57 mm balls, six pockets).
Talk to Alex for the story game, or walk up to any table to practise.

Rules follow the World Pool-Billiard Association (WPA) eight-ball rules:

- Rack: apex ball on the foot spot, the 8 in the middle of the third row, one solid and one stripe on the back corners.
- Break from behind the head string. A legal break pockets a ball or drives at least four object balls to a cushion; otherwise the incoming player re-racks and breaks.
- The 8 pocketed on the break is spotted and the breaker shoots again. A scratch on the break gives the opponent ball in hand behind the head string.
- The table stays open after the break. The first called ball legally pocketed decides solids and stripes. On an open table any ball except the 8 may be hit first.
- Called shots: the game calls the ball and pocket from your aim; press C (or the Pocket button) to change the pocket. A ball that drops anywhere else stays down but ends your turn.
- Fouls (cue ball pocketed, no ball hit, wrong ball hit first, no cushion after contact, a ball off the table) give the opponent ball in hand anywhere.
- You win by pocketing the 8 in the called pocket after clearing your group. You lose by pocketing the 8 early, in the wrong pocket, or on a foul.

Physics: sliding and rolling friction with spin (follow, draw and side spin), ball-to-ball and cushion collisions, angled pocket jaws.

Controls: aim with the mouse or A/D (Shift for fine aim), hold and release Space or the mouse button to shoot, arrow keys for spin,
V for the overhead view, C to change the called pocket, Esc for the menu. Controller: left stick aim, right stick fine aim,
A or right trigger to shoot, Y overhead view, X change pocket. Touch: drag to aim, hold the Shoot button, tap the cue ball picture for spin.


## The old game

The previous Pool Boy ("A Manager Life", version 1.03) is kept at `pool-boy/classic/` and is no longer linked from the home page.
