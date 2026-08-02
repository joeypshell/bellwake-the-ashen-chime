import type {
  Ability,
  EnemyDefinition,
  Equipment,
  HeroDefinition,
  Item,
  Job,
  Shop,
} from "./types";

export const GAME_TITLE = "BELLWAKE";
export const GAME_SUBTITLE = "THE ASHEN CHIME";
export const SAVE_KEY = "bellwake-save-v1";

const playerAbilities: Ability[] = [
  { id: "shield_bash", name: "Shield Bash", job: "bastion", rank: 1, cost: 3, target: "enemy", power: 1.15, element: "physical", status: "stun", statusChance: 0.25, description: "A heavy strike with a chance to stun." },
  { id: "iron_oath", name: "Iron Oath", job: "bastion", rank: 2, cost: 5, target: "self", status: "guard", statusChance: 1, description: "Brace and greatly reduce incoming harm." },
  { id: "break_line", name: "Break Line", job: "bastion", rank: 3, cost: 8, target: "allEnemies", power: 0.82, element: "physical", description: "Sweep the enemy line with a broad blade." },
  { id: "aegis_march", name: "Aegis March", job: "bastion", rank: 4, cost: 14, target: "allAllies", status: "guard", statusChance: 1, description: "Shelter the whole party for one round." },

  { id: "cinder", name: "Cinder", job: "pyrelark", rank: 1, cost: 4, target: "enemy", power: 1.3, element: "fire", status: "burn", statusChance: 0.25, description: "Fire magic that may leave a lingering burn." },
  { id: "hoarfrost", name: "Hoarfrost", job: "pyrelark", rank: 2, cost: 5, target: "enemy", power: 1.35, element: "frost", status: "slow", statusChance: 0.35, description: "Frost magic that may slow the target." },
  { id: "arcflash", name: "Arcflash", job: "pyrelark", rank: 3, cost: 7, target: "enemy", power: 1.55, element: "storm", status: "stun", statusChance: 0.2, description: "A focused lightning strike." },
  { id: "triune", name: "Triune Star", job: "pyrelark", rank: 4, cost: 18, target: "allEnemies", power: 1.35, element: "light", description: "Fuse three elements into a field of white flame." },

  { id: "mend", name: "Mend", job: "cantor", rank: 1, cost: 4, target: "ally", heal: 1.35, description: "Restore one ally with a steadying verse." },
  { id: "harmonize", name: "Harmonize", job: "cantor", rank: 2, cost: 8, target: "allAllies", heal: 0.48, status: "regen", statusChance: 1, description: "Heal the party and grant regeneration." },
  { id: "clear_note", name: "Clear Note", job: "cantor", rank: 3, cost: 6, target: "ally", heal: 0.35, cleanse: true, description: "Remove harmful status and restore a little HP." },
  { id: "second_verse", name: "Second Verse", job: "cantor", rank: 4, cost: 16, target: "ally", heal: 0.8, revive: true, description: "Return a fallen ally to the song." },

  { id: "quickcut", name: "Quickcut", job: "strider", rank: 1, cost: 3, target: "enemy", power: 1.22, element: "physical", description: "A fast, accurate cut." },
  { id: "venom_needle", name: "Venom Needle", job: "strider", rank: 2, cost: 5, target: "enemy", power: 0.9, element: "physical", status: "poison", statusChance: 0.55, description: "A hidden needle carrying marsh venom." },
  { id: "windscatter", name: "Windscatter", job: "strider", rank: 3, cost: 9, target: "allEnemies", power: 0.92, element: "storm", description: "Cast a fan of storm-edged knives." },
  { id: "vanish", name: "Vanish", job: "strider", rank: 4, cost: 10, target: "self", status: "haste", statusChance: 1, description: "Blur into motion and act more quickly." },

  { id: "sable_mark", name: "Sable Mark", job: "veilbinder", rank: 1, cost: 4, target: "enemy", power: 1.18, element: "void", status: "blind", statusChance: 0.35, description: "Void magic that clouds the target's sight." },
  { id: "drain_kiss", name: "Drain Kiss", job: "veilbinder", rank: 2, cost: 7, target: "enemy", power: 1.08, element: "void", drain: true, description: "Steal vitality through a hairline rift." },
  { id: "mute_sigil", name: "Mute Sigil", job: "veilbinder", rank: 3, cost: 9, target: "allEnemies", power: 0.58, element: "void", status: "silence", statusChance: 0.45, description: "Seal enemy spellcraft behind a dark sign." },
  { id: "eclipse", name: "Eclipse", job: "veilbinder", rank: 4, cost: 18, target: "allEnemies", power: 1.42, element: "void", description: "Fold the battlefield through a passing shadow." },

  { id: "quicken", name: "Quicken", job: "clockward", rank: 1, cost: 4, target: "ally", status: "haste", statusChance: 1, description: "Pull an ally a heartbeat ahead." },
  { id: "lag", name: "Lag", job: "clockward", rank: 2, cost: 5, target: "enemy", power: 0.72, element: "frost", status: "slow", statusChance: 0.7, description: "Make each enemy motion arrive late." },
  { id: "echo_strike", name: "Echo Strike", job: "clockward", rank: 3, cost: 8, target: "enemy", power: 1.75, element: "physical", description: "Repeat the instant of a weapon strike." },
  { id: "still_hour", name: "Still Hour", job: "clockward", rank: 4, cost: 17, target: "allEnemies", power: 0.75, element: "light", status: "stun", statusChance: 0.5, description: "Pin foes inside one impossible second." },
];

const enemyAbilities: Ability[] = [
  { id: "claw", name: "Raking Claw", job: "enemy", rank: 1, cost: 0, target: "enemy", power: 1.05, element: "physical", description: "A savage rake." },
  { id: "bite", name: "Bite", job: "enemy", rank: 1, cost: 0, target: "enemy", power: 1.15, element: "physical", description: "A snapping bite." },
  { id: "spore", name: "Drowse Spore", job: "enemy", rank: 1, cost: 0, target: "enemy", power: 0.55, element: "void", status: "slow", statusChance: 0.5, description: "A cloud of soporific dust." },
  { id: "ember_spit", name: "Ember Spit", job: "enemy", rank: 1, cost: 3, target: "enemy", power: 1.12, element: "fire", status: "burn", statusChance: 0.3, description: "A bead of furnace flame." },
  { id: "ice_shard", name: "Glassfrost", job: "enemy", rank: 1, cost: 3, target: "enemy", power: 1.1, element: "frost", status: "slow", statusChance: 0.3, description: "A shard carrying desert night." },
  { id: "volt", name: "Static Howl", job: "enemy", rank: 1, cost: 4, target: "allEnemies", power: 0.72, element: "storm", status: "stun", statusChance: 0.12, description: "A snapping electric cry." },
  { id: "dark_song", name: "Unvoice", job: "enemy", rank: 1, cost: 5, target: "allEnemies", power: 0.68, element: "void", status: "silence", statusChance: 0.35, description: "A note that erases the next note." },
  { id: "poison_barb", name: "Poison Barb", job: "enemy", rank: 1, cost: 0, target: "enemy", power: 0.85, element: "physical", status: "poison", statusChance: 0.5, description: "A venomous puncture." },
  { id: "sand_veil", name: "Sand Veil", job: "enemy", rank: 1, cost: 3, target: "allEnemies", power: 0.45, element: "physical", status: "blind", statusChance: 0.4, description: "A blinding spiral of grit." },
  { id: "gravity", name: "Gravity Well", job: "enemy", rank: 1, cost: 6, target: "allEnemies", power: 0.82, element: "void", status: "slow", statusChance: 0.4, description: "The floor becomes a distant star." },
  { id: "flare", name: "Bell Flare", job: "enemy", rank: 1, cost: 7, target: "allEnemies", power: 0.9, element: "light", description: "A toll made visible." },
  { id: "repair", name: "Self-Repair", job: "enemy", rank: 1, cost: 7, target: "self", heal: 1.15, description: "Old gears knit together." },
  { id: "boss_cleave", name: "King's Cleave", job: "enemy", rank: 1, cost: 0, target: "allEnemies", power: 0.82, element: "physical", description: "A crushing sweep." },
  { id: "boss_inferno", name: "Foundry Crown", job: "enemy", rank: 1, cost: 8, target: "allEnemies", power: 1.0, element: "fire", status: "burn", statusChance: 0.3, description: "The forge remembers its sun." },
  { id: "boss_mirror", name: "Borrowed Face", job: "enemy", rank: 1, cost: 8, target: "allEnemies", power: 0.95, element: "frost", status: "blind", statusChance: 0.25, description: "Reflections strike before their owners." },
  { id: "boss_null", name: "Null Decree", job: "enemy", rank: 1, cost: 10, target: "allEnemies", power: 1.05, element: "void", status: "silence", statusChance: 0.3, description: "A law against memory." },
  { id: "rewind", name: "Rewind Wound", job: "enemy", rank: 1, cost: 12, target: "self", heal: 1.65, description: "The bell denies a recent wound." },
  { id: "falling_star", name: "Falling Star", job: "enemy", rank: 1, cost: 12, target: "allEnemies", power: 1.18, element: "light", description: "A sky-ending note descends." },
  { id: "hollow_chorus", name: "Hollow Chorus", job: "enemy", rank: 1, cost: 12, target: "allEnemies", power: 1.0, element: "void", status: "poison", statusChance: 0.25, description: "Lost histories sing through empty mouths." },
];

export const ABILITIES: Record<string, Ability> = Object.fromEntries(
  [...playerAbilities, ...enemyAbilities].map((ability) => [ability.id, ability]),
);

export const JOBS: Job[] = [
  { id: "bastion", name: "Bastion", icon: "◆", color: "#e9b872", description: "A stalwart protector who breaks enemy lines.", mods: { hp: 1.3, mp: 0.75, atk: 1.12, def: 1.35, mag: 0.72, res: 1.05, spd: 0.78 }, abilityIds: ["shield_bash", "iron_oath", "break_line", "aegis_march"] },
  { id: "pyrelark", name: "Pyrelark", icon: "✦", color: "#ff8066", description: "An elemental mage who reads heat, frost, and storm.", mods: { hp: 0.82, mp: 1.35, atk: 0.72, def: 0.78, mag: 1.4, res: 1.18, spd: 0.94 }, abilityIds: ["cinder", "hoarfrost", "arcflash", "triune"] },
  { id: "cantor", name: "Cantor", icon: "♪", color: "#ffe49a", description: "A keeper of restorative songs and second chances.", mods: { hp: 0.94, mp: 1.28, atk: 0.78, def: 0.9, mag: 1.22, res: 1.38, spd: 0.92 }, abilityIds: ["mend", "harmonize", "clear_note", "second_verse"] },
  { id: "strider", name: "Strider", icon: "➶", color: "#91e3a1", description: "A swift hunter skilled in venom and stormsteel.", mods: { hp: 0.96, mp: 0.9, atk: 1.2, def: 0.88, mag: 0.86, res: 0.9, spd: 1.42 }, abilityIds: ["quickcut", "venom_needle", "windscatter", "vanish"] },
  { id: "veilbinder", name: "Veilbinder", icon: "◐", color: "#b9a1ff", description: "A forbidden scholar who turns the void against itself.", mods: { hp: 0.86, mp: 1.3, atk: 0.78, def: 0.82, mag: 1.35, res: 1.2, spd: 1.02 }, abilityIds: ["sable_mark", "drain_kiss", "mute_sigil", "eclipse"] },
  { id: "clockward", name: "Clockward", icon: "◴", color: "#77d7e8", description: "A tempo fighter who bends the order of moments.", mods: { hp: 1.02, mp: 1.05, atk: 1.02, def: 1.0, mag: 1.05, res: 1.0, spd: 1.2 }, abilityIds: ["quicken", "lag", "echo_strike", "still_hour"] },
];

export const HEROES: HeroDefinition[] = [
  { id: "talan", name: "Talan", pronouns: "he/him", epithet: "The Bellwarden", color: "#4f74a8", accent: "#d9edff", bio: "A dutiful young warden who mistakes obedience for courage.", startJob: "bastion", base: { hp: 118, mp: 31, atk: 17, def: 16, mag: 9, res: 12, spd: 11 } },
  { id: "mira", name: "Mira", pronouns: "she/her", epithet: "The Ash-Singer", color: "#b95045", accent: "#ffd0a6", bio: "A village cantor whose faith in the old songs hides a fear of being unheard.", startJob: "cantor", base: { hp: 91, mp: 49, atk: 10, def: 11, mag: 17, res: 17, spd: 12 } },
  { id: "quill", name: "Quill", pronouns: "they/them", epithet: "The Road-Thief", color: "#39866b", accent: "#c7ffe1", bio: "A smiling courier who once delivered orders that erased a town.", startJob: "strider", base: { hp: 96, mp: 37, atk: 16, def: 10, mag: 12, res: 11, spd: 18 } },
  { id: "senna", name: "Senna", pronouns: "she/her", epithet: "The Unwritten", color: "#73559a", accent: "#ead4ff", bio: "A memory-diver carrying a childhood the Meridian Engine says never happened.", startJob: "veilbinder", base: { hp: 84, mp: 55, atk: 9, def: 9, mag: 19, res: 16, spd: 14 } },
];

export const ITEMS: Record<string, Item> = Object.fromEntries(
  [
    { id: "moss_tonic", name: "Moss Tonic", price: 28, description: "Restores 90 HP to one ally.", heal: 90 },
    { id: "brightwater", name: "Brightwater", price: 45, description: "Restores 30 MP to one ally.", mp: 30 },
    { id: "wake_leaf", name: "Wake Leaf", price: 70, description: "Revives one ally with 35% HP.", revive: 0.35 },
    { id: "clear_salt", name: "Clear Salt", price: 36, description: "Removes all harmful status effects.", cleanse: true },
    { id: "sunfruit", name: "Sunfruit", price: 85, description: "Restores 180 HP to one ally.", heal: 180 },
    { id: "star_draught", name: "Star Draught", price: 110, description: "Restores 70 MP to one ally.", mp: 70 },
    { id: "phoenix_chime", name: "Phoenix Chime", price: 160, description: "Revives one ally with 70% HP.", revive: 0.7 },
    { id: "camp_bread", name: "Camp Bread", price: 18, description: "Dense trail bread that restores 55 HP.", heal: 55 },
  ].map((item) => [item.id, item as Item]),
);

export const EQUIPMENT: Record<string, Equipment> = Object.fromEntries(
  [
    { id: "warden_blade", name: "Warden Blade", slot: "weapon", price: 0, description: "A practical blue-steel sword.", mods: { atk: 4 } },
    { id: "song_rod", name: "Song Rod", slot: "weapon", price: 0, description: "A tuning staff with a warm cedar core.", mods: { mag: 4 } },
    { id: "road_knives", name: "Road Knives", slot: "weapon", price: 0, description: "Balanced blades, honest about their purpose.", mods: { atk: 3, spd: 2 } },
    { id: "veil_ring", name: "Veil Ring", slot: "weapon", price: 0, description: "A focus cut from lightless stone.", mods: { mag: 4, mp: 8 } },
    { id: "oak_brand", name: "Oak Brand", slot: "weapon", price: 120, description: "A resin-hardened frontier blade.", mods: { atk: 8 } },
    { id: "cinder_crook", name: "Cinder Crook", slot: "weapon", price: 150, description: "A staff that keeps one coal forever warm.", mods: { mag: 9, mp: 10 }, element: "fire" },
    { id: "storm_fang", name: "Storm Fang", slot: "weapon", price: 230, description: "A hooked knife that hums before rain.", mods: { atk: 11, spd: 4 }, element: "storm" },
    { id: "prism_staff", name: "Prism Staff", slot: "weapon", price: 280, description: "Glass channels spells without choosing a color.", mods: { mag: 14, res: 4 } },
    { id: "noon_edge", name: "Edge of Noon", slot: "weapon", price: 0, description: "Forged from the emberglass that might have saved Cinderford.", mods: { atk: 22, mag: 10, spd: 3 }, element: "light" },
    { id: "starbreaker", name: "Starbreaker", slot: "weapon", price: 420, description: "A fallen-metal blade made to wound engines.", mods: { atk: 18, mag: 8 }, element: "light" },
    { id: "linen_coat", name: "Linen Coat", slot: "armor", price: 0, description: "Travel clothes layered for cold roads.", mods: { def: 3, res: 2 } },
    { id: "moss_mail", name: "Moss Mail", slot: "armor", price: 95, description: "Quiet leather plated with lacquered bark.", mods: { hp: 18, def: 7 } },
    { id: "ash_mantle", name: "Ash Mantle", slot: "armor", price: 155, description: "Woven to shed sparks and hard words.", mods: { def: 8, res: 8 } },
    { id: "mirror_coat", name: "Mirror Coat", slot: "armor", price: 260, description: "Turns a little magic back toward the sky.", mods: { def: 10, res: 14 } },
    { id: "comet_plate", name: "Comet Plate", slot: "armor", price: 390, description: "Fallen metal hammered feather-thin.", mods: { hp: 45, def: 17, res: 8 } },
    { id: "copper_bell", name: "Copper Bell", slot: "charm", price: 75, description: "Its soft note steadies the hands.", mods: { res: 4, mp: 6 } },
    { id: "swift_pin", name: "Swift Pin", slot: "charm", price: 125, description: "A courier's green enamel pin.", mods: { spd: 6 } },
    { id: "emberglass", name: "Emberglass Shard", slot: "charm", price: 0, description: "Quest material: warmth moves inside like a living choice.", mods: { mag: 5, res: 5 } },
    { id: "memory_knot", name: "Memory Knot", slot: "charm", price: 210, description: "A cord tied in a pattern the Engine forgot.", mods: { hp: 20, mp: 15, res: 5 } },
    { id: "chorus_token", name: "Chorus Token", slot: "charm", price: 0, description: "Cinderford's gratitude, tuned to answer a false bell.", mods: { res: 10, spd: 2 } },
  ].map((equipment) => [equipment.id, equipment as Equipment]),
);

export const SHOPS: Shop[] = [
  { id: "lumen_shop", name: "Pella's Roadstock", stock: [{ id: "moss_tonic", type: "item" }, { id: "brightwater", type: "item" }, { id: "clear_salt", type: "item" }, { id: "oak_brand", type: "equipment" }, { id: "moss_mail", type: "equipment" }, { id: "copper_bell", type: "equipment" }] },
  { id: "cinder_shop", name: "Coal & Cord", stock: [{ id: "moss_tonic", type: "item" }, { id: "wake_leaf", type: "item" }, { id: "cinder_crook", type: "equipment" }, { id: "ash_mantle", type: "equipment" }, { id: "swift_pin", type: "equipment" }] },
  { id: "mirage_shop", name: "The Honest Reflection", stock: [{ id: "sunfruit", type: "item" }, { id: "star_draught", type: "item" }, { id: "storm_fang", type: "equipment" }, { id: "prism_staff", type: "equipment" }, { id: "mirror_coat", type: "equipment" }, { id: "memory_knot", type: "equipment" }] },
  { id: "last_shop", name: "Last Camp Quartermaster", stock: [{ id: "sunfruit", type: "item" }, { id: "star_draught", type: "item" }, { id: "phoenix_chime", type: "item" }, { id: "starbreaker", type: "equipment" }, { id: "comet_plate", type: "equipment" }] },
];

const regularEnemies: EnemyDefinition[] = [
  { id: "mossling", name: "Mossling", family: "Sprout", glyph: "♣", color: "#5f9f68", accent: "#c5eb8f", level: 1, hp: 54, mp: 6, atk: 12, def: 7, mag: 8, res: 8, spd: 9, weaknesses: ["fire"], resists: ["frost"], abilityIds: ["spore"], xp: 18, jp: 1, gold: 12, drop: "moss_tonic", lore: "A rootball taught to walk by stray bell-tones." },
  { id: "bramble_hare", name: "Bramble Hare", family: "Beast", glyph: "♞", color: "#8c7254", accent: "#d7c896", level: 1, hp: 62, mp: 0, atk: 14, def: 8, mag: 5, res: 7, spd: 16, weaknesses: ["frost"], resists: [], abilityIds: ["bite"], xp: 20, jp: 1, gold: 14, lore: "Too many thorns, and exactly enough teeth." },
  { id: "road_crow", name: "Road Crow", family: "Wing", glyph: "V", color: "#42495f", accent: "#9ac7d6", level: 2, hp: 58, mp: 0, atk: 15, def: 7, mag: 6, res: 8, spd: 18, weaknesses: ["storm"], resists: ["physical"], abilityIds: ["claw"], xp: 22, jp: 1, gold: 17, lore: "It collects signpost letters and travelers' last words." },
  { id: "mire_slime", name: "Mire Slime", family: "Slime", glyph: "●", color: "#4b7761", accent: "#a7dfbd", level: 2, hp: 82, mp: 8, atk: 12, def: 11, mag: 10, res: 12, spd: 6, weaknesses: ["frost"], resists: ["physical"], abilityIds: ["spore"], xp: 26, jp: 1, gold: 20, drop: "clear_salt", lore: "A puddle that learned hunger before shape." },
  { id: "tin_jackal", name: "Tin Jackal", family: "Construct", glyph: "◇", color: "#77828a", accent: "#e1b96b", level: 3, hp: 96, mp: 6, atk: 18, def: 14, mag: 8, res: 9, spd: 14, weaknesses: ["storm"], resists: ["physical"], abilityIds: ["bite"], xp: 32, jp: 1, gold: 28, lore: "A border sentinel still patrolling a border no map remembers." },
  { id: "whisper_wisp", name: "Whisper Wisp", family: "Echo", glyph: "✧", color: "#7da5af", accent: "#effff7", level: 3, hp: 72, mp: 18, atk: 9, def: 8, mag: 17, res: 16, spd: 13, weaknesses: ["void"], resists: ["light"], abilityIds: ["dark_song"], xp: 35, jp: 1, gold: 26, drop: "brightwater", lore: "It repeats a name until somebody answers." },

  { id: "coal_beetle", name: "Coal Beetle", family: "Carapace", glyph: "⬟", color: "#554641", accent: "#f08d49", level: 4, hp: 112, mp: 10, atk: 20, def: 18, mag: 13, res: 12, spd: 8, weaknesses: ["frost"], resists: ["fire"], abilityIds: ["ember_spit"], xp: 42, jp: 1, gold: 33, lore: "It eats cinders and grows a new shell every dawn." },
  { id: "cinder_imp", name: "Cinder Imp", family: "Echo", glyph: "♠", color: "#a94f42", accent: "#ffd073", level: 4, hp: 86, mp: 24, atk: 15, def: 10, mag: 22, res: 15, spd: 17, weaknesses: ["frost"], resists: ["fire"], abilityIds: ["ember_spit"], xp: 45, jp: 1, gold: 36, lore: "A joke told by a fire that nobody extinguished." },
  { id: "smog_bat", name: "Smog Bat", family: "Wing", glyph: "W", color: "#66556c", accent: "#d89b79", level: 5, hp: 91, mp: 8, atk: 21, def: 10, mag: 14, res: 11, spd: 22, weaknesses: ["storm"], resists: [], abilityIds: ["claw", "spore"], xp: 48, jp: 1, gold: 39, lore: "It navigates by listening for guilty breathing." },
  { id: "furnace_hound", name: "Furnace Hound", family: "Beast", glyph: "♞", color: "#784335", accent: "#ffbd61", level: 5, hp: 138, mp: 12, atk: 24, def: 15, mag: 16, res: 13, spd: 18, weaknesses: ["frost"], resists: ["fire"], abilityIds: ["bite", "ember_spit"], xp: 55, jp: 1, gold: 44, lore: "Foundry workers once warmed their hands at its flanks." },
  { id: "brass_mite", name: "Brass Mite", family: "Construct", glyph: "¤", color: "#9a743f", accent: "#ffe69a", level: 6, hp: 126, mp: 15, atk: 21, def: 22, mag: 18, res: 17, spd: 11, weaknesses: ["storm"], resists: ["physical"], abilityIds: ["volt", "repair"], xp: 62, jp: 1, gold: 52, lore: "A maintenance key with legs and a territorial temperament." },
  { id: "drowned_bell", name: "Drowned Bell", family: "Echo", glyph: "◉", color: "#4b7480", accent: "#aaf5e8", level: 6, hp: 118, mp: 30, atk: 15, def: 14, mag: 25, res: 22, spd: 10, weaknesses: ["light"], resists: ["void"], abilityIds: ["dark_song", "ice_shard"], xp: 68, jp: 1, gold: 58, drop: "brightwater", lore: "It rings underwater for the homes the river took." },

  { id: "glass_scorpion", name: "Glass Scorpion", family: "Carapace", glyph: "≋", color: "#b98d73", accent: "#f6f1d5", level: 7, hp: 152, mp: 8, atk: 28, def: 22, mag: 15, res: 20, spd: 18, weaknesses: ["physical"], resists: ["fire"], abilityIds: ["poison_barb"], xp: 78, jp: 1, gold: 67, lore: "You can see its last meal and its next intention." },
  { id: "mirage_shade", name: "Mirage Shade", family: "Echo", glyph: "◐", color: "#766b9b", accent: "#d7ccff", level: 7, hp: 119, mp: 34, atk: 16, def: 15, mag: 29, res: 25, spd: 21, weaknesses: ["light"], resists: ["void"], abilityIds: ["sand_veil", "dark_song"], xp: 82, jp: 1, gold: 72, lore: "It looks like the person you hoped would apologize." },
  { id: "dune_kestrel", name: "Dune Kestrel", family: "Wing", glyph: "Y", color: "#9b7651", accent: "#f7db8a", level: 8, hp: 128, mp: 12, atk: 30, def: 15, mag: 18, res: 17, spd: 26, weaknesses: ["storm"], resists: ["frost"], abilityIds: ["claw", "sand_veil"], xp: 86, jp: 1, gold: 76, lore: "It hunts the moving shadow, not the body above it." },
  { id: "prism_ooze", name: "Prism Ooze", family: "Slime", glyph: "◒", color: "#79a6aa", accent: "#ffc8e7", level: 8, hp: 178, mp: 22, atk: 20, def: 24, mag: 24, res: 28, spd: 8, weaknesses: ["void"], resists: ["fire", "frost", "storm"], abilityIds: ["ice_shard", "flare"], xp: 92, jp: 1, gold: 82, drop: "clear_salt", lore: "A rainbow with the manners of a drain clog." },
  { id: "salt_revenant", name: "Salt Revenant", family: "Husk", glyph: "‡", color: "#c5bea9", accent: "#fef4d6", level: 9, hp: 187, mp: 24, atk: 31, def: 24, mag: 23, res: 24, spd: 14, weaknesses: ["fire"], resists: ["void"], abilityIds: ["boss_cleave", "ice_shard"], xp: 102, jp: 1, gold: 90, lore: "A traveler preserved by the promise of one more mile." },
  { id: "lens_wasp", name: "Lens Wasp", family: "Wing", glyph: "÷", color: "#af9150", accent: "#fff19d", level: 9, hp: 136, mp: 16, atk: 28, def: 17, mag: 28, res: 18, spd: 28, weaknesses: ["frost"], resists: ["light"], abilityIds: ["volt", "poison_barb"], xp: 105, jp: 1, gold: 95, lore: "Its compound eyes show six futures, all rude." },

  { id: "starling_mote", name: "Starling Mote", family: "Echo", glyph: "✦", color: "#6e87c6", accent: "#f8f5ff", level: 10, hp: 148, mp: 40, atk: 22, def: 18, mag: 34, res: 30, spd: 27, weaknesses: ["void"], resists: ["light"], abilityIds: ["flare", "volt"], xp: 116, jp: 1, gold: 104, lore: "A fallen wish that resents being asked twice." },
  { id: "gravity_wolf", name: "Gravity Wolf", family: "Beast", glyph: "♞", color: "#485479", accent: "#a6c4ff", level: 10, hp: 215, mp: 25, atk: 36, def: 27, mag: 27, res: 24, spd: 24, weaknesses: ["light"], resists: ["void"], abilityIds: ["bite", "gravity"], xp: 124, jp: 1, gold: 112, lore: "Its howl pulls loose stones into orbit." },
  { id: "pale_automaton", name: "Pale Automaton", family: "Construct", glyph: "▣", color: "#9aa8b7", accent: "#d7f4ff", level: 11, hp: 248, mp: 30, atk: 34, def: 34, mag: 25, res: 28, spd: 12, weaknesses: ["storm"], resists: ["physical"], abilityIds: ["boss_cleave", "repair"], xp: 132, jp: 1, gold: 126, lore: "Built to applaud every successful erasure." },
  { id: "rift_eel", name: "Rift Eel", family: "Voidkin", glyph: "∿", color: "#66508f", accent: "#d1adff", level: 11, hp: 179, mp: 45, atk: 24, def: 21, mag: 38, res: 33, spd: 29, weaknesses: ["light"], resists: ["void"], abilityIds: ["gravity", "dark_song"], xp: 138, jp: 1, gold: 132, lore: "It swims through the gap between then and now." },
  { id: "comet_stag", name: "Comet Stag", family: "Beast", glyph: "♜", color: "#507e91", accent: "#e3fbff", level: 12, hp: 272, mp: 38, atk: 39, def: 29, mag: 32, res: 29, spd: 23, weaknesses: ["frost"], resists: ["storm"], abilityIds: ["boss_cleave", "falling_star"], xp: 148, jp: 1, gold: 145, drop: "sunfruit", lore: "Its antlers sketch tomorrow's constellations." },
  { id: "choir_husk", name: "Choir Husk", family: "Husk", glyph: "♟", color: "#776e83", accent: "#eee1ff", level: 12, hp: 226, mp: 52, atk: 29, def: 27, mag: 39, res: 36, spd: 17, weaknesses: ["fire"], resists: ["void"], abilityIds: ["hollow_chorus", "dark_song"], xp: 154, jp: 1, gold: 152, drop: "star_draught", lore: "A life edited down to one obedient note." },
];

const bosses: EnemyDefinition[] = [
  { id: "gloamfang", name: "Gloamfang, Root-Rememberer", family: "Boss", glyph: "♛", color: "#355d4c", accent: "#d4ec89", level: 4, hp: 680, mp: 55, atk: 23, def: 15, mag: 20, res: 18, spd: 13, weaknesses: ["fire"], resists: ["void"], abilityIds: ["boss_cleave", "spore", "dark_song"], xp: 220, jp: 3, gold: 180, boss: true, lore: "The first tree cut for the Meridian Engine, still remembering the axe." },
  { id: "brass_warden", name: "Brass Warden Orol", family: "Boss", glyph: "▰", color: "#8b643b", accent: "#ffcd67", level: 7, hp: 1080, mp: 90, atk: 31, def: 27, mag: 28, res: 24, spd: 10, weaknesses: ["storm"], resists: ["fire", "physical"], abilityIds: ["boss_cleave", "boss_inferno", "repair"], xp: 410, jp: 3, gold: 330, boss: true, lore: "The forge's final foreman, ordered to keep producing a future that was cancelled." },
  { id: "mirror_regent", name: "The Mirror Regent", family: "Boss", glyph: "♝", color: "#746b9c", accent: "#f5d7ff", level: 10, hp: 1480, mp: 130, atk: 30, def: 25, mag: 39, res: 34, spd: 25, weaknesses: ["void"], resists: ["light", "frost"], abilityIds: ["boss_mirror", "sand_veil", "flare"], xp: 620, jp: 3, gold: 510, boss: true, lore: "A discarded version of Senna that agreed to forget." },
  { id: "savren", name: "Chancellor Savren", family: "Boss", glyph: "♚", color: "#824b5d", accent: "#ffe0b8", level: 13, hp: 1960, mp: 190, atk: 39, def: 32, mag: 45, res: 40, spd: 28, weaknesses: ["physical"], resists: ["void"], abilityIds: ["boss_null", "falling_star", "rewind"], xp: 860, jp: 4, gold: 0, boss: true, lore: "A frightened historian willing to murder every yesterday to guarantee one tomorrow." },
];

export const FINAL_PHASE_IDS = ["ashen_chime", "meridian_eidolon", "hollow_star"] as const;

const finalPhases: EnemyDefinition[] = [
  { id: "ashen_chime", name: "The Ashen Chime", family: "Final", glyph: "◉", color: "#a15555", accent: "#ffd58a", level: 14, hp: 2200, mp: 240, atk: 42, def: 34, mag: 48, res: 40, spd: 24, weaknesses: ["frost"], resists: ["fire", "void"], abilityIds: ["boss_inferno", "boss_cleave", "flare"], xp: 0, jp: 0, gold: 0, boss: true, phase: 1, lore: "The Engine wearing Savren's certainty like a crown." },
  { id: "meridian_eidolon", name: "Meridian Eidolon", family: "Final", glyph: "☼", color: "#d6b85f", accent: "#fff8ce", level: 15, hp: 2600, mp: 260, atk: 44, def: 38, mag: 53, res: 45, spd: 29, weaknesses: ["storm"], resists: ["light", "physical"], abilityIds: ["falling_star", "rewind", "volt"], xp: 0, jp: 0, gold: 0, boss: true, phase: 2, lore: "The machine's radiant answer to a question nobody living asked." },
  { id: "hollow_star", name: "The Hollow Star", family: "Final", glyph: "✹", color: "#4f4175", accent: "#d9c7ff", level: 16, hp: 3200, mp: 300, atk: 47, def: 39, mag: 58, res: 49, spd: 33, weaknesses: ["light"], resists: ["void"], abilityIds: ["hollow_chorus", "gravity", "boss_null", "falling_star"], xp: 0, jp: 0, gold: 0, boss: true, phase: 3, lore: "All the lives the Engine cut away, gathered into one unbearable absence." },
];

export const ENEMIES: Record<string, EnemyDefinition> = Object.fromEntries(
  [...regularEnemies, ...bosses, ...finalPhases].map((enemy) => [enemy.id, enemy]),
);

export const REGULAR_ENEMY_IDS = regularEnemies.map((enemy) => enemy.id);
export const BOSS_IDS = bosses.map((enemy) => enemy.id);

export { CUTSCENES, MAPS } from "./world";
