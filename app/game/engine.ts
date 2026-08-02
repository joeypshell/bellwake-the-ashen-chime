import { ABILITIES, CUTSCENES, EQUIPMENT, HEROES, ITEMS, JOBS, MAPS } from "./data";
import type { Element, GameState, HeroState, Requirement, StatusId } from "./types";

export const JOB_RANK_THRESHOLDS = [0, 0, 2, 5, 9];
export const LEVEL_XP = [0, 0, 90, 240, 460, 760, 1140, 1600, 2150, 2790, 3520, 4340, 5250, 6250, 7350, 8550];

const startingWeapons: Record<string, string> = {
  talan: "warden_blade",
  mira: "song_rod",
  quill: "road_knives",
  senna: "veil_ring",
};

export function freshHero(id: string): HeroState {
  const definition = HEROES.find((hero) => hero.id === id)!;
  const jobRanks = Object.fromEntries(JOBS.map((job) => [job.id, 1]));
  const jobJp = Object.fromEntries(JOBS.map((job) => [job.id, 0]));
  const hero: HeroState = {
    id,
    level: 1,
    xp: 0,
    hp: 1,
    mp: 1,
    jobId: definition.startJob,
    jobRanks,
    jobJp,
    equipment: { weapon: startingWeapons[id], armor: "linen_coat" },
    statuses: {},
  };
  const stats = getHeroStats(hero);
  hero.hp = stats.hp;
  hero.mp = stats.mp;
  return hero;
}

export function newGameState(): GameState {
  return {
    version: 1,
    mode: "dialogue",
    mapId: "lumenhollow",
    x: 8,
    y: 9,
    facing: "up",
    stepsSinceEncounter: 0,
    rngSeed: 0x6d2b79f5,
    playSeconds: 0,
    heroes: HEROES.map((hero) => freshHero(hero.id)),
    inventory: { moss_tonic: 5, brightwater: 2, clear_salt: 2, wake_leaf: 1 },
    equipmentBag: [],
    gold: 150,
    flags: { act: 1, opening_done: false, sidequest_choice: "none" },
    openedChests: [],
    completedEvents: [],
    defeatedEnemies: {},
    dialogue: {
      cutsceneId: "opening",
      lines: CUTSCENES.opening.lines,
      index: 0,
      after: { setFlags: { opening_done: true } },
    },
    menuTab: "party",
    menuIndex: 0,
    selectedHero: 0,
    notices: ["The Meridian Bell cracked. Find Archivist Edda."],
    storyLog: [{ title: "Act I · The First Toll", text: "The Bell cracked during Lumenhollow's festival, and buried memories woke as monsters.", act: 1 }],
  };
}

export function getHeroDefinition(id: string) {
  return HEROES.find((hero) => hero.id === id)!;
}

export function getJob(id: string) {
  return JOBS.find((job) => job.id === id)!;
}

export function getHeroStats(hero: HeroState) {
  const definition = getHeroDefinition(hero.id);
  const job = getJob(hero.jobId);
  const levelFactor = hero.level - 1;
  const raw = {
    hp: definition.base.hp + levelFactor * 17,
    mp: definition.base.mp + levelFactor * 5,
    atk: definition.base.atk + levelFactor * 2.15,
    def: definition.base.def + levelFactor * 1.8,
    mag: definition.base.mag + levelFactor * 2.1,
    res: definition.base.res + levelFactor * 1.85,
    spd: definition.base.spd + levelFactor * 1.35,
  };
  const result = {
    hp: Math.floor(raw.hp * job.mods.hp),
    mp: Math.floor(raw.mp * job.mods.mp),
    atk: Math.floor(raw.atk * job.mods.atk),
    def: Math.floor(raw.def * job.mods.def),
    mag: Math.floor(raw.mag * job.mods.mag),
    res: Math.floor(raw.res * job.mods.res),
    spd: Math.floor(raw.spd * job.mods.spd),
  };
  for (const equipmentId of Object.values(hero.equipment)) {
    if (!equipmentId) continue;
    const equipment = EQUIPMENT[equipmentId];
    if (!equipment) continue;
    for (const [key, value] of Object.entries(equipment.mods)) {
      const stat = key as keyof typeof result;
      result[stat] += value ?? 0;
    }
  }
  return result;
}

export function getKnownAbilities(hero: HeroState) {
  const job = getJob(hero.jobId);
  const rank = hero.jobRanks[hero.jobId] ?? 1;
  return job.abilityIds.map((id) => ABILITIES[id]).filter((ability) => ability.rank <= rank);
}

export function requirementMet(flags: GameState["flags"], requirement?: Requirement) {
  if (!requirement) return true;
  const expected = requirement.equals ?? true;
  return flags[requirement.flag] === expected;
}

export function allRequirementsMet(flags: GameState["flags"], requirements?: Requirement[]) {
  return !requirements || requirements.every((requirement) => requirementMet(flags, requirement));
}

export function nextRandom(seed: number): [number, number] {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return [next / 0x100000000, next];
}

export function elementMultiplier(element: Element, weaknesses: Element[], resists: Element[]) {
  if (weaknesses.includes(element)) return 1.6;
  if (resists.includes(element)) return 0.55;
  return 1;
}

export function statusLabel(status: StatusId) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function objectiveFor(state: GameState) {
  if (!state.flags.briefed) return "Speak with Archivist Edda in Lumenhollow.";
  if (!state.flags.boss1_done) return "Recover the Dawn Shard from the Hush Vault.";
  if (!state.flags.cinder_arrived) return "Follow the east road to Cinderford.";
  if (!state.flags.boss2_done) return "Recover the second shard from the Sunken Forge.";
  if (!state.flags.reconciled) return "Find the eastern campfire in Emberfen and face the truth.";
  if (!state.flags.boss3_done) return "Read the Engine record and defeat the Mirror Regent.";
  if (!state.flags.star_camp_seen) return "Take the opened road to Last Camp.";
  if (!state.flags.final_resolve) return "Cross Starfall Crown and name each hero's choice.";
  if (!state.flags.boss4_done) return "Climb the Astral Spire and confront Chancellor Savren.";
  if (!state.flags.final_done) return "Rest at the Last Quiet, then touch the burning star.";
  return "A new dawn has begun.";
}

export function awardProgress(hero: HeroState, xp: number, jp: number) {
  const beforeStats = getHeroStats(hero);
  const oldHpRatio = Math.max(0, hero.hp) / Math.max(1, beforeStats.hp);
  const oldMpRatio = Math.max(0, hero.mp) / Math.max(1, beforeStats.mp);
  let level = hero.level;
  const totalXp = hero.xp + xp;
  while (level < LEVEL_XP.length - 1 && totalXp >= LEVEL_XP[level + 1]) level += 1;
  const jobJp = { ...hero.jobJp, [hero.jobId]: (hero.jobJp[hero.jobId] ?? 0) + jp };
  let rank = hero.jobRanks[hero.jobId] ?? 1;
  while (rank < 4 && jobJp[hero.jobId] >= JOB_RANK_THRESHOLDS[rank + 1]) rank += 1;
  const updated: HeroState = {
    ...hero,
    level,
    xp: totalXp,
    jobJp,
    jobRanks: { ...hero.jobRanks, [hero.jobId]: rank },
    statuses: {},
  };
  const afterStats = getHeroStats(updated);
  updated.hp = Math.max(1, Math.min(afterStats.hp, Math.round(afterStats.hp * oldHpRatio) + (level - hero.level) * 18));
  updated.mp = Math.max(0, Math.min(afterStats.mp, Math.round(afterStats.mp * oldMpRatio) + (level - hero.level) * 5));
  return updated;
}

export function restoreParty(heroes: HeroState[]) {
  return heroes.map((hero) => {
    const stats = getHeroStats(hero);
    return { ...hero, hp: stats.hp, mp: stats.mp, statuses: {} };
  });
}

export function isSaveState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<GameState>;
  if (state.version !== 1 || !state.mapId || !MAPS[state.mapId]) return false;
  if (!Array.isArray(state.heroes) || state.heroes.length !== HEROES.length) return false;
  if (!state.heroes.every((hero) => HEROES.some((definition) => definition.id === hero.id) && JOBS.some((job) => job.id === hero.jobId))) return false;
  if (!state.inventory || !state.flags || !Array.isArray(state.openedChests) || !Array.isArray(state.completedEvents)) return false;
  return true;
}

export function sanitizeLoadedState(state: GameState): GameState {
  const map = MAPS[state.mapId];
  const loadedX = Number.isFinite(Number(state.x)) ? Number(state.x) : map.spawn.x;
  const loadedY = Number.isFinite(Number(state.y)) ? Number(state.y) : map.spawn.y;
  const validChestIds = new Set(Object.values(MAPS).flatMap((entry) => entry.chests.map((chest) => chest.id)));
  const validEventIds = new Set(Object.values(MAPS).flatMap((entry) => entry.events.map((event) => event.id)));
  const heroes = state.heroes.map((hero) => {
    const jobRanks = Object.fromEntries(JOBS.map((job) => [job.id, Math.max(1, Math.min(4, Number(hero.jobRanks?.[job.id]) || 1))]));
    const jobJp = Object.fromEntries(JOBS.map((job) => [job.id, Math.max(0, Number(hero.jobJp?.[job.id]) || 0)]));
    const cleaned = {
      ...hero,
      level: Math.max(1, Math.min(15, Number(hero.level) || 1)),
      xp: Math.max(0, Number(hero.xp) || 0),
      jobRanks,
      jobJp,
      statuses: {},
      equipment: {
        weapon: hero.equipment?.weapon && EQUIPMENT[hero.equipment.weapon] ? hero.equipment.weapon : undefined,
        armor: hero.equipment?.armor && EQUIPMENT[hero.equipment.armor] ? hero.equipment.armor : undefined,
        charm: hero.equipment?.charm && EQUIPMENT[hero.equipment.charm] ? hero.equipment.charm : undefined,
      },
    };
    const stats = getHeroStats(cleaned);
    cleaned.hp = Math.max(0, Math.min(stats.hp, Number(hero.hp) || 0));
    cleaned.mp = Math.max(0, Math.min(stats.mp, Number(hero.mp) || 0));
    return cleaned;
  });
  return {
    ...state,
    mode: "explore",
    x: Math.max(0, Math.min(map.rows[0].length - 1, loadedX)),
    y: Math.max(0, Math.min(map.rows.length - 1, loadedY)),
    heroes,
    inventory: Object.fromEntries(Object.entries(state.inventory).filter(([id]) => ITEMS[id]).map(([id, amount]) => [id, Math.max(0, Math.floor(Number(amount) || 0))])),
    equipmentBag: (Array.isArray(state.equipmentBag) ? state.equipmentBag : []).filter((id) => Boolean(EQUIPMENT[id])),
    openedChests: state.openedChests.filter((id) => validChestIds.has(id)),
    completedEvents: state.completedEvents.filter((id) => validEventIds.has(id) || id === "briefing" || id === "sidequest_started"),
    dialogue: undefined,
    battle: undefined,
    choice: undefined,
    notices: ["Save loaded."],
  };
}

export function itemCanBeUsed(id: string) {
  return Boolean(ITEMS[id]);
}
