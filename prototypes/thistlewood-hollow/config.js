// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does a week of plant, water and harvest give a satisfying one-more-day pull?
// Date: 2026-12-11
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // Walking and tools
  walk_speed: { value: 72, min: 30, max: 160, step: 2 },          // world pixels per second (a tile is 16)
  tool_repeat: { value: 0.22, min: 0.08, max: 0.6, step: 0.02 },  // seconds between uses while Space is held
  can_capacity: { value: 15, min: 3, max: 60, step: 1 },          // waterings per refill

  // The day
  minutes_per_second: { value: 7, min: 2, max: 30, step: 1 },     // game minutes per real second (6 AM to 2 AM = 1200 min)
  day_start: { value: 360, min: 300, max: 480, step: 10 },        // minutes after midnight the day starts (6:00 AM)
  dusk_hint: { value: 1080, min: 900, max: 1320, step: 10 },      // when day 1 nudges you home (6:00 PM)
  late_hint: { value: 1320, min: 1080, max: 1500, step: 10 },     // "get to bed" warning (10:00 PM)
  pass_out: { value: 1560, min: 1320, max: 1620, step: 10 },      // 2:00 AM: you stumble home
  passout_cost: { value: 25, min: 0, max: 200, step: 5 },         // gold dropped when you stay up too late

  // Money and the goal
  start_gold: { value: 80, min: 0, max: 1000, step: 10 },
  start_seeds: { value: 5, min: 0, max: 30, step: 1 },            // turnip-root seeds in your bag on day 1
  wren_gift_seeds: { value: 5, min: 0, max: 30, step: 1 },        // seeds Wren gives you when you first meet
  goal_gold: { value: 1500, min: 100, max: 10000, step: 50 },     // the greenhouse costs this
  goal_day: { value: 7, min: 2, max: 28, step: 1 },               // the day the goal is aimed at (soft: the season rolls on)
  weed_chance: { value: 0.32, min: 0, max: 0.8, step: 0.02 },     // share of field tiles that start weedy

  // Crops: seed cost (gold), sale price (gold each), watered days to ripen
  turnip_cost: { value: 20, min: 1, max: 500, step: 1 },
  turnip_sell: { value: 45, min: 1, max: 1000, step: 1 },
  turnip_days: { value: 2, min: 1, max: 10, step: 1 },
  pepper_cost: { value: 40, min: 1, max: 500, step: 1 },
  pepper_sell: { value: 110, min: 1, max: 1000, step: 1 },
  pepper_days: { value: 3, min: 1, max: 10, step: 1 },
  melon_cost: { value: 100, min: 1, max: 1000, step: 5 },
  melon_sell: { value: 380, min: 1, max: 3000, step: 5 },
  melon_days: { value: 4, min: 1, max: 12, step: 1 },
  bean_cost: { value: 50, min: 1, max: 500, step: 1 },
  bean_sell: { value: 40, min: 1, max: 1000, step: 1 },
  bean_days: { value: 3, min: 1, max: 10, step: 1 },
  bean_regrow: { value: 2, min: 1, max: 6, step: 1 },             // watered days between sunbean pickings

  // Wren
  wren_speed: { value: 40, min: 10, max: 120, step: 2 },          // world pixels per second
  shop_open: { value: 480, min: 360, max: 720, step: 10 },        // 8:00 AM
  shop_close: { value: 1140, min: 900, max: 1380, step: 10 },     // 7:00 PM
  friend_talk: { value: 8, min: 0, max: 40, step: 1 },            // friendship per day's chat (100 = 5 hearts)
  friend_discount_hearts: { value: 2, min: 0, max: 5, step: 1 },  // hearts for Wren's friend price
  friend_discount: { value: 0.1, min: 0, max: 0.5, step: 0.05 },  // share off seed prices at that friendship

  // Night summary
  night_line_delay: { value: 0.45, min: 0.1, max: 1.5, step: 0.05 }, // seconds between sale lines
};
