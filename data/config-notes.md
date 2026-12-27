# The values' notes

What `prototypes/rooftop-zoomies/config.js` said beside its values, kept here because `data/config.json`
holds no comments. The values themselves are in `data/config.json`.

- `seed`: every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
Running
- `top_speed`: m/s before upgrades
- `jog_speed`: m/s reached almost at once
- `jog_accel`: m/s^2 up to the jog
- `run_accel`: m/s^2 from the jog to top speed
- `brake`: m/s^2 with no key held
- `turn_slow`: rad/s of turning at a walk
- `turn_fast`: rad/s at top speed
- `turn_loss`: speed a sharp turn costs
- `jump_speed`: m/s
- `gravity`: m/s^2
- `coyote_time`: s to still jump after an edge
- `jump_buffer`: s an early press is remembered
- `mantle`: m of ledge the cat climbs without slowing
- `slide_boost`: m/s
- `slide_time`: s
- `slide_rest`: s before the next slide
Camera
- `mouse_turn`: rad per pixel
- `key_turn`: rad/s on Q and E
- `camera_follow`: how briskly it swings in behind the cat
- `camera_wide`: extra degrees of view at top speed
Ramming: damage = ram_damage * (speed / 12)^2
- `ram_speed`: m/s under which a bump hurts you, not them
- `ram_slow`: share of speed lost on something that survives
- `safe_time`: s of mercy after a hit
The night
- `night`: s until dawn
- `boss_at`: s
- `crowd_start`: enemies about in the first minute
- `crowd_end`: and at dawn
- `crowd_curve`: above 1 keeps the start gentle
- `spawn_rate`: most arrivals per second
- `tougher`: extra enemy health per minute
- `raccoon_at`: s each kind first arrives
- `pigeon_share`: most of the crowd that can be pigeons once raccoons come
- `pigeon_ring`: m out that pigeons circle before a swoop
- `still_danger`: times faster enemies attack a slow cat
Enemies
- `tomcat_charge`: m/s
- `king_speed`: m/s you need before ramming him really hurts
Treats and levels
- `level_first`: treats for the first level
- `level_step`: more for each one after
- `treat_pull`: m
- `fish_chance`: a big fish that heals
- `fish_king`: fish for beating the King
- `fish_minute`: fish for each full minute of a night, paid when it ends
- `fish_dawn`: fish for seeing the dawn
- `spare_safe`: s nothing can hurt you after the spare life wakes you
Weapons that fire on their own
- `wrecker_damage`: times (speed / 12)^2, like the ram

## data/shop.json

The permanent upgrades, bought with fish between nights. Each caught fish is one fish.

- `gain`: what one level adds. Under 1 it is a share (0.02 is 2%), else a plain number (health); `spare`: the share of health you wake with
- `max`: levels
- `price`, `price_step`: fish for the first level, and how much dearer each next one is
- `says`: the card's text; `{n}` is the gain
