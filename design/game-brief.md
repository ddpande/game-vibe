# Game Brief: Rooftop Zoomies

## In your words
Rooftop Zoomies: a 3D survivors-like where you're a cat surviving one night of angry pigeons and raccoons across the rooftops. The faster you move, the harder you hit, so standing still is the real danger.

- 1. Attack: you pick
- 2. Speed: you pick
- 3. Falling: you pick
- 4. Night length: you pick
- 5. Level-ups: you pick
- 6. Look: you pick
- 7. Challenge: you pick
- 8. Slice or quick test: you pick
- After play: I've played it. buat menjadi bahasa indonesia secara keseluruhan
- After play: Terlalu sulit. Saya longgarkan jumlah musuh, damage, dan nyawa Raja Rakun
- After play: ubah design menjadi lebih realistic, berikan contohnya terlebih dahulu. Buat lebih lucu
- Picked from three examples: B. Gembul. Kepala dan mata besar, bulu tebal; game juga saya buat lebih mudah

**Pitch:** You're a cat with the midnight zoomies: tear across the rooftops, smash through pigeons and raccoons at full speed, and never, ever stop until dawn.

**Genre:** Survivors-like with parkour movement

**Controls:** WASD or arrows to run, mouse or Q/E to turn the camera, Space to jump, Shift to slide, 1/2/3 to pick an upgrade, Esc to pause, M to mute *(guessed)*

**Question:** Is building speed and ramming through a crowd fun enough to keep you running for five minutes? *(guessed)*

**Hooks:** Your speed is your weapon. At full zoom you burst through a crowd; standing still, you're lunch. *(inferred (strong))*

**Intent:** payoff builds *(you said)*

## Look and references
- Look: chubby, big-headed, big-eyed animals with thick real-looking fur, on clay-paved rooftops under string lights. *(picked: B. Gembul)*
- Palette: terracotta roofs under a violet night, warm amber windows and bulbs, a charcoal and white cat with a neon pink streak, scowling enemies with hot orange eyes, mint fish treats for XP. *(guessed)*
- Signature: the streak behind the cat grows longer and brighter with speed, and the sky slowly turns from midnight to dawn. *(guessed)*
- Drawing: every figure modelled, no emoji, no plain circles or boxes standing in for a figure.
- References: Megabonk (3D horde survival with lively movement), Neon White (clean shapes that read at speed) *(guessed)*
- View: 3D · Camera: behind and above the cat, widening as you speed up *(provisional)*

## First minute
You wake on a rooftop with a clear run ahead. Within a few strides the streak lights up and the speed bar fills. Three pigeons land in your path and you burst straight through them, scattering treats. You jump your first gap between roofs, level up and pick one of three upgrades. Then a flock drops in, and you hit it at full speed *(guessed)*.

## Challenge
The first minute is gentle. By minute two, raccoons block your way and hit back if you're slow. New enemies keep arriving and the crowd keeps thickening. Just before dawn comes the Raccoon King, who only takes real damage at high speed. Falling costs health and all your speed. Dying restarts the night *(provisional)*.

## Core loop
- Run clean to build speed; walls and sharp turns cost you.
- Smash through enemies at speed while your other weapons fire on their own.
- Sweep up treats, level up and pick one of three upgrades.
- Take on a thicker crowd, or get caught slow, lose the night and start again.
- Leads: parkour leads movement and camera; survivors-like leads the horde, the upgrades and the night's clock.

## Goal & fail state
- Survive five minutes, beat the Raccoon King and see the dawn. You lose if your health runs out. *(provisional)*

## Features
- [x] Momentum running, jumping and sliding across connected rooftops *(provisional)*
- [x] Ramming damage that scales with speed, with a speed bar and streak
- [x] 4 enemy kinds, each attacking differently: swooping pigeon, blocking raccoon, trash-throwing raccoon, charging tomcat *(guessed)*
- [x] Raccoon King boss before dawn *(provisional)*
- [x] Treats, level-ups and a pick of three from about eight upgrades, including three automatic weapons *(provisional)*
- [x] One upgrade combo that evolves into something bigger, with the recipe shown *(guessed)*
- [x] Night-to-dawn sky, simple sound, and win and lose screens with your top speed *(guessed)*
- [x] All on-screen text in Indonesian, with the title shown as "Ngebut di Atap"
- [x] Permanent upgrades between nights: fish earned each night buy six upgrades in the fish shop, kept in the browser
- [x] Realistic surfaces (photo-like textures with normal, roughness and occlusion maps) and picture effects: HDR sky, soft shadows, translucency, puddle reflections, particles, bloom, motion blur, colour grade; F sets full, light or off

## Keep
- Sudah pas (how it plays after iteration 2) *(you said)* · pins: crowd_end 50, pigeon_damage 4, raccoon_damage 7, binner_damage 7, tomcat_damage 10, king_health 380, king_damage 12

## Avoid
- Megabonk's name, art, characters and interface

## Out of scope
- More cats and more neighborhoods: grow it
- Online leaderboards: needs a server

## Build order
1. The slice: running and ramming first, then the horde, upgrades, clock and boss.
2. The evolving combo, sound and polish.

---
**Kill condition:** if running across empty roofs still isn't fun after two tuning rounds. *(guessed)*

**Who it's for / what they feel:** survivors-like fans who want to feel fast and unstoppable. *(guessed)*

**Games you love / don't:** none named
