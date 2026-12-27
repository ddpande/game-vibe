// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is building speed and ramming through a crowd fun enough to keep you running for five minutes?
// Date: 2026-12-27
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
  // Running
  top_speed: { value: 22, min: 12, max: 40, step: 1 },          // m/s before upgrades
  jog_speed: { value: 9, min: 4, max: 15, step: 0.5 },          // m/s reached almost at once
  jog_accel: { value: 30, min: 8, max: 60, step: 1 },           // m/s^2 up to the jog
  run_accel: { value: 5, min: 1, max: 20, step: 0.5 },          // m/s^2 from the jog to top speed
  brake: { value: 16, min: 4, max: 40, step: 1 },               // m/s^2 with no key held
  turn_slow: { value: 11, min: 4, max: 20, step: 0.5 },         // rad/s of turning at a walk
  turn_fast: { value: 3.4, min: 1, max: 8, step: 0.1 },         // rad/s at top speed
  turn_loss: { value: 8, min: 0, max: 20, step: 0.5 },          // speed a sharp turn costs
  jump_speed: { value: 13, min: 8, max: 20, step: 0.5 },        // m/s
  gravity: { value: 32, min: 15, max: 60, step: 1 },            // m/s^2
  coyote_time: { value: 0.15, min: 0, max: 0.3, step: 0.01 },   // s to still jump after an edge
  jump_buffer: { value: 0.15, min: 0, max: 0.3, step: 0.01 },   // s an early press is remembered
  mantle: { value: 1.35, min: 0.3, max: 2.5, step: 0.05 },      // m of ledge the cat climbs without slowing
  slide_boost: { value: 5, min: 0, max: 12, step: 0.5 },        // m/s
  slide_time: { value: 0.6, min: 0.2, max: 1.5, step: 0.05 },   // s
  slide_rest: { value: 1.4, min: 0.3, max: 4, step: 0.1 },      // s before the next slide
  fall_damage: { value: 15, min: 0, max: 60, step: 1 },
  // Camera
  mouse_turn: { value: 0.0024, min: 0.0005, max: 0.008, step: 0.0001 }, // rad per pixel
  key_turn: { value: 2.4, min: 0.5, max: 5, step: 0.1 },        // rad/s on Q and E
  camera_follow: { value: 1.1, min: 0, max: 4, step: 0.1 },     // how briskly it swings in behind the cat
  camera_wide: { value: 20, min: 0, max: 40, step: 1 },         // extra degrees of view at top speed
  // Ramming: damage = ram_damage * (speed / 12)^2
  ram_speed: { value: 9.5, min: 4, max: 18, step: 0.5 },        // m/s under which a bump hurts you, not them
  ram_damage: { value: 14, min: 4, max: 40, step: 1 },
  ram_slow: { value: 0.3, min: 0, max: 0.8, step: 0.02 },       // share of speed lost on something that survives
  health: { value: 100, min: 20, max: 300, step: 10 },
  safe_time: { value: 0.7, min: 0.1, max: 2, step: 0.05 },      // s of mercy after a hit
  // The night
  night: { value: 300, min: 60, max: 900, step: 10 },           // s until dawn
  boss_at: { value: 265, min: 30, max: 880, step: 5 },          // s
  crowd_start: { value: 5, min: 1, max: 40, step: 1 },          // enemies about in the first minute
  crowd_end: { value: 80, min: 10, max: 140, step: 5 },         // and at dawn
  crowd_curve: { value: 1.35, min: 0.5, max: 3, step: 0.05 },   // above 1 keeps the start gentle
  spawn_rate: { value: 7, min: 1, max: 30, step: 1 },           // most arrivals per second
  tougher: { value: 0.17, min: 0, max: 0.6, step: 0.01 },       // extra enemy health per minute
  raccoon_at: { value: 50, min: 0, max: 280, step: 5 },         // s each kind first arrives
  binner_at: { value: 105, min: 0, max: 280, step: 5 },
  tomcat_at: { value: 160, min: 0, max: 280, step: 5 },
  pigeon_share: { value: 0.35, min: 0.1, max: 1, step: 0.05 },  // most of the crowd that can be pigeons once raccoons come
  pigeon_ring: { value: 12, min: 6, max: 20, step: 1 },         // m out that pigeons circle before a swoop
  still_danger: { value: 2.5, min: 1, max: 6, step: 0.1 },      // times faster enemies attack a slow cat
  // Enemies
  pigeon_health: { value: 9, min: 1, max: 60, step: 1 }, pigeon_damage: { value: 6, min: 1, max: 40, step: 1 },
  raccoon_health: { value: 26, min: 1, max: 120, step: 1 }, raccoon_damage: { value: 12, min: 1, max: 50, step: 1 },
  raccoon_speed: { value: 6, min: 1, max: 15, step: 0.5 },
  binner_health: { value: 32, min: 1, max: 120, step: 1 }, binner_damage: { value: 11, min: 1, max: 50, step: 1 },
  tomcat_health: { value: 44, min: 1, max: 200, step: 1 }, tomcat_damage: { value: 16, min: 1, max: 60, step: 1 },
  tomcat_charge: { value: 27, min: 10, max: 45, step: 1 },      // m/s
  king_health: { value: 620, min: 50, max: 3000, step: 10 }, king_damage: { value: 20, min: 1, max: 80, step: 1 },
  king_speed: { value: 14, min: 8, max: 25, step: 0.5 },        // m/s you need before ramming him really hurts
  // Treats and levels
  level_first: { value: 3, min: 1, max: 30, step: 1 },          // treats for the first level
  level_step: { value: 3, min: 0, max: 20, step: 1 },           // more for each one after
  treat_pull: { value: 4, min: 1, max: 15, step: 0.5 },         // m
  fish_chance: { value: 0.03, min: 0, max: 0.3, step: 0.01 },   // a big fish that heals
  fish_heal: { value: 15, min: 1, max: 60, step: 1 },
  // Weapons that fire on their own
  hairball_every: { value: 1.2, min: 0.2, max: 4, step: 0.1 }, hairball_damage: { value: 13, min: 1, max: 60, step: 1 },
  yarn_damage: { value: 10, min: 1, max: 60, step: 1 }, yarn_reach: { value: 3.4, min: 1.5, max: 8, step: 0.1 },
  meow_every: { value: 4.5, min: 1, max: 10, step: 0.1 }, meow_damage: { value: 14, min: 1, max: 80, step: 1 },
  wrecker_damage: { value: 24, min: 5, max: 100, step: 1 },     // times (speed / 12)^2, like the ram
};

// The upgrades. max: levels; weapon: fires on its own.
window.UPGRADES = {
  hairball: { name: 'Pelontar Bola Bulu', max: 4, weapon: true, says: ['Meludahkan bola bulu ke musuh terdekat', 'Dua bola bulu sekaligus', 'Tiga bola, dan lebih sakit', 'Empat bola sekaligus'] },
  yarn: { name: 'Orbit Benang', max: 4, weapon: true, says: ['Satu bola benang berputar', 'Dua bola benang', 'Tiga bola benang', 'Empat bola benang'], recipe: 'Maksimalkan + Kaki Panjang: jadi Benang Penghancur' },
  meow: { name: 'Meong Tengah Malam', max: 4, weapon: true, says: ['Raungan yang menghantam semua musuh di dekatmu', 'Lebih luas dan lebih nyaring', 'Makin luas, dan lebih sering', 'Seisi kampung terbangun'] },
  shoulder: { name: 'Bahu Tajam', max: 5, says: ['Tabrakan 25% lebih keras'] },
  legs: { name: 'Kaki Panjang', max: 4, says: ['Kecepatan puncak naik 8%'], recipe: '+ Orbit Benang maksimal: jadi Benang Penghancur' },
  paws: { name: 'Cakar Licin', max: 3, says: ['Meluncur lebih lama, belok tak banyak melambat'] },
  catnip: { name: 'Rumput Kucing', max: 3, says: ['Menambah kecepatan 30% lebih cepat'] },
  whiskers: { name: 'Kumis Magnet', max: 3, says: ['Camilan tertarik dari jarak lebih jauh'] },
  fur: { name: 'Bulu Tebal', max: 4, says: ['Nyawa +20, dan pulih 30'] },
  wrecker: { name: 'Benang Penghancur', max: 1, weapon: true, evolved: true, says: ['Satu bola raksasa, makin kencang larimu makin sakit'] },
};
