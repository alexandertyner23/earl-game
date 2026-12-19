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
  - **"Pool Boy Theme"**, the main theme, on the title screen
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
- `music/`: `pool-boy-theme.mp3` (the **Pool Boy Theme**, main theme, title screen: the cinematic version you supplied (`Pool_Boy_Theme_Cinematic.wav`, 2:47), encoded at 256 kbps. Earlier versions, including the big-choir Long Shot it grew from, are in `pool-boy-theme/versions/`), `outside.mp3`, `inside.mp3`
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

## Story missions 1-3 (step 4)

New Game asks where to start: **From the beginning** plays Act I (missions M01-M03 from CAMPAIGN.md), **Skip to senior year** starts at "First Day as Head Manager".

- **M01 What Do You Want to Be?** C01: a classroom of kids is asked what they want to be; Bailey says "I don't know yet." A warm montage (friends at recess, building a model at home, the driveway hoop at sunset, helping a classmate with dropped books, homework at the kitchen table) with the narration "There were things I enjoyed. I just never knew what any of it was going to lead to." The camera follows a bank shot at the rec center, then you play the pool tutorial: three set shots (straight in, a cut, a bank), no powers, each one repeats until it drops. C02: graduation, the drive to Stillwater ("I thought maybe college would help me figure it out."), title reveal.
- **M02 Welcome to Stillwater.** C03: freshman arrival on Main Street, where Tessa introduces herself. Campus tour: Tessa leads you (and waits if you fall behind) to Gallagher-Iba Arena, Edmon Low Library (meet Ms. Okoye inside, get a library card), University Commons (check in with Rae, find room 214) and the lawn (meet Lena, Omar and Grace). Montage of freshman and sophomore years: a lecture, late homework in the dorm, a packed game watched from the stands, then Professor Whitley asks about career plans: "Still figuring that out." Time card JUNIOR YEAR.
- **M03 The Managers.** Bailey and Alex join the staff together. Luke Melton (brown hair, gray shirt) is the head manager that junior year, and JJ is a second-year manager; Luke and JJ show them the equipment cage (C04a). Tasks: roll the ball rack out to the gold ring, and it tips over (C04: Alex laughs, "We'll figure it out.", Luke: "Happens to everybody."); grab the six loose balls before Coach walks in (a 40-second timer; run out and Luke resets it so you can try again); rebound ten shots for Jalen Montonati, who moves around the arc and shoots real shots (stand in the green ring; catch streaks, banter from Jalen, Luke and JJ); then your turn: take a ball off the rack and hit three while Jalen rebounds and passes it back; roll the rack back to the cage. C05: junior-year montage (6:40 AM shootaround, 3:30 PM practice and 10:15 PM extra shots, late-night film, pool with Alex, road trips on the team bus and warmups in a fictional away gym), walking Main Street. Time card SENIOR YEAR: Luke has graduated, and JJ tells Bailey the two of them are the only head managers: "Guess we've got a little more responsibility now." Alex stays a manager, not a head manager. The senior-year game opens.

Every step is a checkpoint (saved automatically; Continue resumes at the start of the step). Cutscenes: hold Space (or the controller A button) to skip, Esc to pause with Resume / Skip scene; skipping applies the same story changes as watching. Pause > Missions lists Act I with the current step.

New places: Edmon Low Library (circulation desk, reading room, stacks, stairs, elevator), University Commons (front desk, common room, laundry, numbered rooms, room 214), the Classroom Building lecture hall, and an equipment cage on the arena floor. The childhood and montage scenes are cutscene sets.

## Main court layout

- **Bench side (north):** both team benches (visitors west, home east) with towels on the chairs, the scorer's table between them, the water station and the ball cart. The **COWBOYS · LOCKER ROOM** door is in the wall right behind the home bench.
- **South side:** courtside seats along the sideline and the equipment cage in the south-east corner (it opens toward the court).
- **Four court-level entrances:** two on each side (south-west, south-east, north-west, north-east), each with a matching door on the Level 1 concourse (the north ones say COURT LEVEL · BENCHES).

## Shooting hoops

- **Shots play out for real.** Every shot is flown ahead in the same physics before the ball leaves your hands, trying aims until one gives the planned result, so makes and misses happen on their own: no invisible push near the rim. In testing, every planned make and miss on both courts played out without the old guide (which is now only a fallback).
- **More swishes.** Swishes are the most common make, aimed dead centre with a higher arc, and come down through the net without touching iron. Longer shots arc higher so they drop into the hoop instead of skimming the front rim.

- **Ball rack.** The equipment cage on the main court has a real ball rack: a steel frame on wheels with three tiers of five basketballs (15 balls). Walk up to one and press **E** to take a ball; walk back with a ball to put it back. During the junior-year manager mission the racks are for the chores, so they open up for shooting after that.
- **Outside.** The pickup court in Theta Park has a ball lying on the court and now has a net. Press **E** to pick up any ball on the floor; you also catch your own rebound if you're under it.
- **Shot meter.** With a ball, hold **F** (or the left mouse button while looking around, the **Shoot** button on a phone, or **B / Circle** on a controller) and let go in the green window. Releases are graded Very Early, Early, Slightly Early, Excellent (green), Slightly Late, Late and Very Late. A green release always goes in. The window narrows with distance (layup, mid-range, three, deep) and when you're moving; otherwise the chance falls with how far off your timing was, shown under the grade (e.g. "49% shot · 4.6 m").
- **Real ball physics.** The ball collides with the rim, the backboard, the post, the floor, walls and furniture, so a miss can't pass through the glass. Makes come in five kinds (swish, back rim in, front rim roll, side of the rim in, bank) and misses in ten (front rim, flat brick, short airball, back rim, long off the glass, left rim, right rim, in and out, off the side of the glass, wide airball). Early releases miss short more often and late ones long. Each kind is aimed with random variation, so no two misses look the same. The net sways on a make and the rim, glass, floor and net have their own sounds.
- **Rebound drill (M03).** The shooters now take real shots with the same physics; the green ring shows where the ball will come down.

## Music

- **No more glitches when you walk into a building.** Every area's graphics are prepared during the loading screen, so the first step into a room (the locker room, the bowl) doesn't freeze the game and stall the music. The music also schedules further ahead and, after any stall, carries on from where it is instead of firing the missed notes all at once.

Walking-around music is composed live by `js/music.js`, with a different style for every place: sunny lo-fi pop on campus, big hip-hop with brass in Gallagher-Iba, drumline and brass at Boone Pickens Stadium, after-hours jazz with walking bass in Eight Ball Hall, light bossa nova in Corner Mart, quiet piano in the library, bedroom lo-fi with vinyl crackle in the dorm, and soft minimal music in the lecture hall. Each piece gets a new key, tempo, chord progression, melody motif and arrangement (intro, A, B, A again, a break, B again, outro), and between pieces there is a quiet stretch of 14-34 seconds, so it never loops the same way. Break Point stays the title theme.

## Rendering

The renderer uses a logarithmic depth buffer, and road strips that cross sit at slightly different heights, so roads, lines and walls that nearly touch no longer flicker.

## Detail and life (js/detail.js)

- **Outside:** grass with soft patches and mown stripes, about 5,000 grass tufts, hedges along the arena, library, Commons and Classroom Building, flower planters on the arena plaza and by the shops, trash cans, fire hydrants, bike racks with bikes, newspaper boxes, a campus bus stop with a game-day poster, street-name signs, working traffic lights at Main and Knoblock, orange and black banners on the lamp posts and the arena front, striped awnings, rooftop AC units, wall lamps by the doors, parked cars and drifting clouds.
- **Life outside:** 26 students walk the sidewalks and campus paths (many with backpacks) and step aside for you; people sit on benches; eight cars drive Main Street and Knoblock, stop at red lights, keep their distance and stop for you if you're in the road.
- **Gallagher-Iba:** championship and Final Four banners in the rafters, towels, water bottles and a cooler at the bench, and two players getting shots up at the east hoop with the real ball physics (off during the junior-year mission). Posters, plants and people walking through the lobby.
- **Corner Mart:** dark steel shelving stocked on every face (aisles, endcaps facing the door, and both side walls), hanging aisle signs, a coffee and hot-dog counter, an ice chest, two shoppers browsing, see-through fridge doors with drinks, a snack rack, a register screen, posters and an ATM.
- **Eight Ball Hall:** bar stools, a glowing jukebox, neon signs, framed art, a dartboard, spinning ceiling fans and two regulars shooting pool at the back tables.
- People far from you are hidden to keep the frame rate up.
- **Edmon Low Library:** a long rug, chairs at every reading table with students studying over laptops and books, a computer row, a wall bookcase, call-number signs on the stacks, a QUIET STUDY sign, a globe, a book return, plants and people browsing the stacks.
- **University Commons:** a furnished common room (rug, coffee table with pizza and controllers, bean bags, bookshelf, game console, two people watching TV), a ping-pong game in the west lounge, vending machines, a bulletin board of flyers, whiteboards, name tags and mats on the dorm doors, mail cubbies behind the front desk, stacked dryers and a folding table in the laundry, and a lived-in room 214 (made bed, laptop and desk lamp, posters, a window, a rug, a mini fridge, a basketball and a pool cue in the corner).
- **Lecture hall:** a chair at every desk, students in about a third of them with laptops, notebooks and backpacks, a projector screen with the week's slide, a projector, a clock, an exit sign, windows down both side walls, and a laptop and mic on the podium.

## Cowboys locker room

A door marked **COWBOYS · LOCKER ROOM** in the north wall, right behind the home bench (nothing in front of it), opens onto the players' area (built from reference photos):
- **Upper level:** the fueling station, a curved counter with a COWBOYS mosaic of orange and black tiles, a white top lit from under the lip, cereal dispensers, a fruit bowl and loaves of bread, pendant lights, wood cabinets with glass doors, a stainless fridge and a dark textured wall. Behind it the players' lounge: two rows of leather recliners facing the orange bubble wall with big COWBOY BASKETBALL letters, a glowing orange ceiling, a leather sectional, a TV, and a bar counter with stools along the glass rail.
- **The stairs:** a wide marble staircase with glass and steel rails down to a landing with an orange bubble wall, a big basketball emblem (no school logo) and two jersey mannequins (teal and white #1), with "A legacy of champions" history panels on the walls.
- **The locker room:** an oval of wood lockers curving around both sides, each with a black seat cushion, a COWBOYS plate, a hanging jersey, shoes, some with a ball, and a team photo above; gray carpet, curved ceiling panels with recessed lights, a basketball rug in the middle, and an orange end wall with a TV, a game clock, a credenza and an exit sign. Players sit at their lockers, one is in a recliner and one is at the counter.
- **Locker room, second pass:** rounded leather recliners (cup holders, headrests, some leaned back with the footrest out, folded blankets) in two rows plus a long sectional with throw pillows, all facing a big TV with a game on, below the COWBOY BASKETBALL letters; a lounge carpet, side tables and plants. The entry has framed jerseys, a case of game balls and a WELCOME HOME rug; the west side of the upper floor is a hydration bar (glass-front coolers of sports drinks, high-top tables and stools).
- **New rooms off the landing:** a **film room** under the fueling station (three rows of theater recliners on risers, a big screen with game film, a whiteboard play), a **training room** under the lounge (treatment tables, cold and hot tubs, an ice machine, a taping station, exercise bikes, foam rollers, an anatomy poster), an **equipment room** (shoe shelves, a ball cart, a towel hamper, a washer) and the **coaches' office** (desk with two monitors, a chair, a whiteboard).

## Basketball offices (their own floor, off the Level 2 concourse)

The offices are no longer reached through the locker room. Take the stairs or elevator to **Level 2**; the **BASKETBALL OFFICES** doors are on the east side of the concourse. Inside is a long hallway with nameplates by every door, a directory board by the entrance, and signs to the head coach's office (go into the conference room, then left through the door to the front office; Steve Lutz is behind Pam's desk). Every office is labeled on the map (M):
- **Left:** James Miller, Associate Head Coach (executive desk with two monitors facing him, guest chairs, bookshelf, banner, diploma, team photo, a press-break whiteboard, a window, TV, rug, plant, coat rack). Then **The Trenches**: walking in, Jordan Rutherford's desk is in the back-left corner facing the back wall; Zach Benn's is against the left wall in front of it; Tyler Caron's is parallel to Jordan's, in front of it; Brady Priess's is in line with Jordan's on the right; Eric Hunter's is on the right wall opposite Zach's. Every desk has a nameplate, keyboard, mouse and monitors that face the chair; the room also has THE TRENCHES on the back wall, a scouting board, film binders, headphones, a mini fridge with drinks, a TV and a shelf. Restrooms at the end.
- **Right:** Keiton Page (Assistant Coach), Dana Valentine (Assistant Coach and Offensive Coordinator), Lou Gudino (Assistant Coach): each with an executive desk, guest chairs, shelf, motto banner, whiteboard play, diploma, team photo, rug and plant. Then the **conference room** across from the Trenches: a long table with 14 chairs, legal pads, a speakerphone, a TV with the game plan and a late-game whiteboard.
- **Front office:** go left in the conference room through the door to **Pam**'s reception desk (flowers, phone, monitor, waiting chairs and magazines). Behind her is **Steve Lutz**'s office (Head Coach): a window looking out at Boone Pickens Stadium, a big desk with two monitors, guest chairs, a leather couch and coffee table, a trophy case, plays, photos, a TV and plants. Past Pam is **Alannah Yeats**'s desk (Director of Basketball Operations), then on the left the **kitchen** (counter, sink, cabinets, fridge, microwave, coffee maker, mugs, a table with chairs, a water cooler) and **Scott Sutton**'s office (Special Assistant to the Head Coach), with a window.
- Laptops everywhere now open with the screen on the far side, facing the person using them.
- **Staff at their desks.** Everyone sits in the chair at their own desk, facing their computer, typing; walk up and press E to talk (titles from ROSTER.txt): James Miller, Jordan Rutherford, Zach Benn, Tyler Caron, Brady Priess and Eric Hunter Jr. in the Trenches, Keiton Page, Dana Valentine, Lou Gudino, Pam Poe at reception, Steve Lutz, Alannah Yeats and Scott Sutton.

## Story mission 4 (step 5): The Difference

Senior year. Once "First Day as Head Manager" is done, M04 starts on its own (saves that already finished it start M04 when you press Continue).
- **Find Jaxon** in the arena lobby. He has lifted at 5:30 every morning for four years and finally gets Bailey to come along.
- **The weight room** is new: through the WEIGHT ROOM doors on the east side of the Level 1 concourse. Rubber floor, mirrors, four power racks on wooden platforms with plate trees, three flat benches, a dumbbell rack with a long mirror, a cable machine, a turf lane with a sled, bikes and rowers, plyo boxes, a med-ball rack, a record board, a whiteboard with the day's lift, a TV, a water cooler and the COWBOY BASKETBALL · STRENGTH & CONDITIONING sign. Gavin Roberts, the strength coach, is by his desk. It has its own music: a fast workout beat.
- **Optional workout:** one set at each station with Jaxon (squat rack, bench press, dumbbell curls). A meter swings up and down; press E, F, Space or click when the marker is in the green to finish a rep. Five clean reps finish a set; each rep speeds up and narrows the window. Jaxon spots you on squat and bench and curls next to you. Or tell Jaxon you'd rather just talk and skip straight to the scene.
- **C06:** between sets, a six-five transfer (a fictional player) walks in and every head turns. Jaxon: "A dude walks in six-five and jacked and everyone already thinks he's somebody. Doesn't matter what he's done." Bailey: "You don't even know the guy." Jaxon: "That's my point. Neither do they." The camera holds on Lou Gudino in the doorway, calm and ordinary, before he walks on. Jaxon stays a friend: "Come on. Last set, then practice. You're spotting me this time."
- After M04 the game returns to free roam. M05 (You Signed Up for This) is next.

## Front Nine: golf with Alex at Lakeside Memorial (step 6)

A new senior-year mission right after M04, to spend more time with Alex.
- **Home:** Bailey lives at **Prime Place**, the student apartments on W Elm Ave (five stories, opened in 2014, with covered parking). On this map it sits south of Main Street with a W ELM AVE street sign and a "Home · Prime Place" label. Inside is a three-bedroom loft unit built from its floor plan, mirrored the way Bailey remembers it: walk in with the kitchen (counters, an island with three stools) on your right and a bathroom and the washer/dryer on your left; the living room (a sofa, two chairs, a striped rug, the TV on the far wall, tall windows) is straight ahead; at the end of the living room, on the right, the staircase goes up to the loft, which is Bailey's room (bed, desk with laptop and a plant, a closet, two windows, the UNDECIDED... FOR NOW poster) and looks down over the living room through a railing. The roommates' two bedrooms and two more bathrooms run down the right side.
- **The ride:** it's too far to walk, so Alex texts ("Outside in five. Bring your shoes, we're playing Lakeside.") and picks you up. Cutscene G01: his car pulls up honking, the drive out (what Alex says on the way), and arriving at the course. After the mission his car is in the lot to ride home, and from your apartment you can go back out the door to campus.
- **The course** (its own area): Lakeside Memorial is a real public course in Stillwater, owned by the city (5201 N Washington St). It opened in 1945 (designed by Labron Harris, the former Oklahoma State golf coach) and was renovated in 1998 by Tripp Davis: par 70, 6,756 yards from the black tees, 3,364 out and 3,392 in, wooded with narrow fairways. **All 18 holes are built** at full scale with the published par, yardage and handicap on every tee sign (holes 1 to 5 are 394, 377, 610, 420 and 380 yards; the par 3s are 6, 8, 10, 12 and 18 and the par 5s are 3, 13 and 15; some back-nine yardages differ between sources, so those are fitted to the published totals). Each hole has a tee box with markers, a sign, a ball washer and a bench, a mown fairway, rough, greenside and fairway bunkers, a green with fringe, cup and numbered flag (orange front nine, yellow back nine), cart paths between holes, and over 5,000 oaks, elms and cedars lining the fairways. Water: carries over the lake on 8 and 12, ponds on 4 and 14, creeks across 3, 15 and 17. The routing (a loop of nine on each side of the clubhouse) is laid out for the game, not surveyed from the real property.
- **The clubhouse:** brick on a stone base under a hip roof, with a covered porch facing the 1st and 10th tees (rocking chairs, the starter's stand, carts). Inside: the pro shop (Pat, the golf pro, at the counter, club displays, shirt racks, a hat wall, balls and gloves, a scorecard stand, a trophy case and a plaque with the course's history) and the Lakeside Grill (counter and stools, a menu board, tables, a drinks cooler, a TV, restrooms). Outside: a cart barn with six carts, the practice putting green, the driving range with five tee mats and 50 to 250-yard flags, a chipping green with a bunker, the parking lot, the entrance road with lamps, and the monument sign.
- **Playing golf** (the front nine): a three-click swing (start, set the power, then stop the marker on the green line for accuracy: early hooks, late slices), A/D or the mouse to aim, W/S to change clubs (driver to sand wedge and putter; it picks one for you), real ball flight with drag, wind and curve, bounces and roll that depend on fairway, rough, sand and green, trees that knock the ball down, water and lost balls with a one-stroke penalty, and putts that can lip out. A map of each hole, a yardage and lie readout, and a scorecard (Tab) with yards, handicap, par, your score and Alex's. Alex plays alongside you and talks you round. The back nine is all there to walk, but Pat says the greens are being aerated this week, so rounds are the front nine.
- **Alex wins the golf.** He's an athlete, and it shows: mostly pars and birdies, and he always finishes ahead of you (he closes it out on the 9th). His lines on every hole are the trash talk of a guy who's good at everything.
- **The porch** (G02): in the rocking chairs Bailey says Alex never misses at anything, and asks if he ever played for real. Alex was a five-star senior in high school, one of the best in the country, with every big program calling, and his team made the state championship. "Let me tell you about that night."
- **The flashback: play as Alex** in the Class 6A state championship, Central vs. Northside (both fictional), in a packed high-school arena with its own court, baskets, bleachers, banners and scoreboard. The camera is a 2K-style end-court view from behind the play, looking down the floor at the basket being attacked; it swings around when the ball changes hands, so on defense you look toward your own basket, and W is always up the screen. Live five on five: WASD to move and Shift to sprint, hold F (or click) to shoot and let go in the green (near the rim it's a dunk), E to pass, Q to call for the ball, F on defense to steal, Space to jump, block and rebound. Teammates spot up and pass to Alex when he's open; Northside runs its offense, helps on Alex's drives, contests shots and blocks dunks. A scoreboard shows the score, quarter and clock, and Alex's stat line (points, rebounds, assists, steals, blocks, field goals) is always on screen. Two 3-minute quarters (the first half). With five seconds left before halftime Alex drives for one more dunk, comes down on a defender's foot, and his knee gives out: the buzzer, a silent gym, teammates and the trainer around him on the floor, then black.
- **Back on the porch** (G03): "And I got hurt." He tore his ACL, MCL and meniscus on one play, and tells you the points and rebounds you actually had at the half. The offers went away one at a time; he wasn't the same, got angry, stopped going to rehab and class, and had a dark couple of years. His mom never gave up on him, his old coach kept calling until he picked up, he did all the rehab, got his grades back, came to Oklahoma State, and became a manager to stay around the game and help guys the way people helped him. "Don't tell JJ."
- After the mission, Pat or Alex will start another front nine whenever you like, and Pat remembers your best score.
