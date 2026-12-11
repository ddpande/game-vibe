# Game Brief: Thistlewood Hollow

## In your words
create stardew valley on web version

- Copy: Original farming sim
- 1. Pitch: you pick
- 4. Look: you pick
- 5. Challenge: you pick
- 6. Goal: you pick
- 7. Slice or quick test: you pick

**Pitch:** You inherit your late aunt's overgrown farm in Thistlewood Hollow; over one short season you clear, plant, water and harvest to earn the gold that brings the old glass greenhouse back to life. *(provisional)*

**Genre:** Farming life sim

**Controls:** WASD or arrow keys to walk; 1-5 pick a tool or seed (hoe, watering can, seed bag, scythe, hand); Space or click uses it on the marked tile, hold to work along a row; E to talk, use the shipping bin, shop and bed. *(guessed)*

**Question:** Does a week of plant, water and harvest give a satisfying "one more day" pull, going to bed already planning tomorrow's harvest? *(guessed)*

**Hooks:** Each morning the farm visibly shows your work (dark watered soil, every crop one stage taller, ripe crops that glint), and each night the shipping-bin sale counts up line by line toward the greenhouse fund. *(inferred (strong))*

**Intent:** soft or no failure *(provisional)*

## Look and references
- Look: warm, chunky 90s anime-style pixel art on a 16 px tile grid scaled up crisp; sunlit grass greens, tilled soil in warm browns that turns near-black when watered, honey-and-terracotta wood and roofs, crops as bright saturated accents, gold kept for money and the marked-tile highlight; signature detail: daylight shifts from soft dawn peach to golden afternoon to blue dusk, and windows glow warm after 6 PM. Every figure drawn: the farmer, the shopkeeper, each crop at each stage; no emoji, no plain circles. *(provisional)*
- References: Fields of Mistria (its warm anime pixel look). *(provisional)*
- View: 2D · Camera: top-down, following the farmer, with the farm and the edge of the village in frame.

## First minute
Day 1, 6:00 AM: you wake in a small farmhouse and step out onto a weedy plot with five turnip-root seeds in your bag. A highlight marks the tile in front of you; one swing of the hoe tills it brown. Switch to the seed bag and plant, and a sprout marker sits in the soil; the watering can darkens it at once. Wren, the general-store keeper, waves from the path and gives you five more seeds. You till and plant a row, fill the can at the well, and at dusk the clock nudges you home to bed. The summary says "sprouts grow tomorrow, first harvest in two days", and morning shows taller crops: the hook pays off.

## Challenge
The first real choice comes on days 2-3: more seeds than water and daylight, so you pick between fast cheap crops, a slower valuable crop, or a crop that regrows. Nothing is lost on a bad day: a dry crop just waits a day, and staying up past 2 AM sends you home with a few coins lost. By days 5-7 the greenhouse goal forces a plan for which crops ripen in time. *(provisional)*

## Core loop
- Morning: check the field (it shows what grew) and harvest what is ripe.
- Water, till and plant within the day's clock; sell harvests in the shipping bin or buy seeds at Wren's shop.
- Go to bed: the sale counts up, the game saves, and the summary shows what is ready tomorrow.
- Spend gold on more seeds or better crops, toward the greenhouse fund; repeat.

## Goal & fail state
- Goal: earn 1,500 gold by the end of day 7 to restore the greenhouse; the slice ends on a celebration screen. *(provisional)*
- Fail: none; if day 7 ends short, the season rolls on until you reach it, and the end screen shows your day count. *(provisional)*

## Features
- [x] Walkable top-down farm with farmhouse, well, shipping bin, and the village edge with Wren's shop
- [x] Day clock 6 AM to 2 AM that pauses in menus and talk; bed ends the day with a summary; saves at night
- [x] Tools: hoe, watering can, seeds, scythe for weeds; target tile marked; holding works along a row
- [x] 4 crops with visible growth stages: fast cheap, mid, slow valuable, and one that regrows; dry crops wait, never die
- [x] Shipping bin with a night sale that counts up line by line, and a seed shop
- [x] One neighbour, Wren: talk and gifts fill a friendship meter; she remembers the last gift
- [x] Greenhouse goal meter and an ending screen
- [x] Soft harvest pop with sound, dawn-to-dusk light, save in localStorage

## Keep
-

## Avoid
- Stardew Valley's name, art, characters, town and UI

## Out of scope
- Seasons and a calendar of festivals: grow it
- Friendships that grow into romance: add it as a feature
- Fishing, mining and cooking on the side: add it as a feature
- Barn animals to care for: add it as a feature
- Machines that turn crops into goods: add it as a feature
- Tool and house upgrades: change it after play

## Build order
1. The slice: farm, clock and bed, tool-on-tile chores, 4 crops, bin and night sale, Wren's shop and friendship, with the 1,500-gold greenhouse goal by day 7 and a soft roll-on if short.

---
**Kill condition:** if watering a row still feels like a chore with no pull after two tuning rounds. *(guessed)*

**Who it's for / what they feel:** cozy players who want a calm 20-30 minute sitting that ends on "one more day". *(guessed)*

**Games you love / don't:** Love Stardew Valley ("create stardew valley"): its loop, built here as an original game.
