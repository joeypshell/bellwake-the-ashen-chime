export type Element = "physical" | "fire" | "frost" | "storm" | "light" | "void";

export type StatusId =
  | "burn"
  | "poison"
  | "blind"
  | "silence"
  | "stun"
  | "slow"
  | "haste"
  | "regen"
  | "guard"
  | "focus";

export type TargetKind = "enemy" | "allEnemies" | "ally" | "allAllies" | "self";

export interface Ability {
  id: string;
  name: string;
  job: string;
  rank: number;
  cost: number;
  target: TargetKind;
  power?: number;
  heal?: number;
  element?: Element;
  status?: StatusId;
  statusChance?: number;
  cleanse?: boolean;
  revive?: boolean;
  drain?: boolean;
  description: string;
}

export interface Job {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  mods: {
    hp: number;
    mp: number;
    atk: number;
    def: number;
    mag: number;
    res: number;
    spd: number;
  };
  abilityIds: string[];
}

export interface HeroDefinition {
  id: string;
  name: string;
  pronouns: string;
  epithet: string;
  color: string;
  accent: string;
  bio: string;
  startJob: string;
  base: {
    hp: number;
    mp: number;
    atk: number;
    def: number;
    mag: number;
    res: number;
    spd: number;
  };
}

export interface Equipment {
  id: string;
  name: string;
  slot: "weapon" | "armor" | "charm";
  price: number;
  description: string;
  mods: Partial<Record<"hp" | "mp" | "atk" | "def" | "mag" | "res" | "spd", number>>;
  element?: Element;
}

export interface Item {
  id: string;
  name: string;
  price: number;
  description: string;
  heal?: number;
  mp?: number;
  revive?: number;
  cleanse?: boolean;
  battleOnly?: boolean;
}

export interface EnemyDefinition {
  id: string;
  name: string;
  family: string;
  glyph: string;
  color: string;
  accent: string;
  level: number;
  hp: number;
  mp: number;
  atk: number;
  def: number;
  mag: number;
  res: number;
  spd: number;
  weaknesses: Element[];
  resists: Element[];
  abilityIds: string[];
  xp: number;
  jp: number;
  gold: number;
  drop?: string;
  boss?: boolean;
  phase?: number;
  lore: string;
}

export interface DialogueLine {
  speaker: string;
  portrait?: string;
  text: string;
  tone?: "quiet" | "urgent" | "warm" | "cold";
}

export interface Cutscene {
  id: string;
  title?: string;
  lines: DialogueLine[];
}

export interface Requirement {
  flag: string;
  equals?: string | number | boolean;
}

export interface MapExit {
  x: number;
  y: number;
  to: string;
  toX: number;
  toY: number;
  label: string;
  requires?: Requirement;
  blockedText?: string;
}

export interface MapNpc {
  id: string;
  name: string;
  x: number;
  y: number;
  color: string;
  dialogue: string[];
  alternateDialogue?: {
    requires: Requirement;
    lines: string[];
  }[];
  action?: "shop" | "inn" | "job" | "save" | "sidequest" | "none";
  shopId?: string;
  eventId?: string;
}

export interface MapChest {
  id: string;
  x: number;
  y: number;
  itemId: string;
  amount?: number;
  equipment?: boolean;
}

export interface MapEvent {
  id: string;
  x: number;
  y: number;
  trigger: "step" | "interact";
  cutsceneId?: string;
  battleIds?: string[];
  bossId?: string;
  afterCutsceneId?: string;
  once?: boolean;
  requires?: Requirement[];
  blocksMovement?: boolean;
  setFlags?: Record<string, string | number | boolean>;
  goTo?: { mapId: string; x: number; y: number };
}

export interface GameMap {
  id: string;
  name: string;
  region: string;
  regionNumber: number;
  kind: "town" | "wild" | "dungeon" | "sanctum";
  theme: "green" | "ember" | "glass" | "star" | "vault" | "forge" | "spire";
  rows: string[];
  spawn: { x: number; y: number };
  exits: MapExit[];
  npcs: MapNpc[];
  chests: MapChest[];
  events: MapEvent[];
  encounterPool?: string[][];
  encounterRate?: number;
  objectiveHint: string;
}

export interface Shop {
  id: string;
  name: string;
  stock: { id: string; type: "item" | "equipment" }[];
}

export interface HeroState {
  id: string;
  level: number;
  xp: number;
  hp: number;
  mp: number;
  jobId: string;
  jobRanks: Record<string, number>;
  jobJp: Record<string, number>;
  equipment: { weapon?: string; armor?: string; charm?: string };
  statuses: Partial<Record<StatusId, number>>;
}

export interface EnemyState {
  uid: string;
  enemyId: string;
  hp: number;
  mp: number;
  statuses: Partial<Record<StatusId, number>>;
  defending?: boolean;
  defenseShift?: number;
}

export interface BattleState {
  enemies: EnemyState[];
  turnOrder: string[];
  turnIndex: number;
  round: number;
  menu: "root" | "ability" | "item" | "target" | "busy";
  pendingAction?: {
    kind: "attack" | "ability" | "item";
    id?: string;
    actorId: string;
  };
  selected: number;
  log: string[];
  bossId?: string;
  phase?: number;
  sourceEventId?: string;
  after?: {
    cutsceneId?: string;
    setFlags?: Record<string, string | number | boolean>;
    goTo?: { mapId: string; x: number; y: number };
  };
  defendingHeroes: string[];
}

export interface StoryLogEntry {
  title: string;
  text: string;
  act: 1 | 2 | 3;
}

export interface GameState {
  version: 1;
  mode: "title" | "explore" | "dialogue" | "menu" | "battle" | "shop" | "choice" | "gameover" | "ending";
  mapId: string;
  x: number;
  y: number;
  facing: "up" | "down" | "left" | "right";
  stepsSinceEncounter: number;
  rngSeed: number;
  playSeconds: number;
  heroes: HeroState[];
  inventory: Record<string, number>;
  equipmentBag: string[];
  gold: number;
  flags: Record<string, string | number | boolean>;
  openedChests: string[];
  completedEvents: string[];
  defeatedEnemies: Record<string, number>;
  dialogue?: {
    cutsceneId?: string;
    lines: DialogueLine[];
    index: number;
    after?: {
      eventId?: string;
      battleIds?: string[];
      bossId?: string;
      afterCutsceneId?: string;
      setFlags?: Record<string, string | number | boolean>;
      goTo?: { mapId: string; x: number; y: number };
    };
  };
  battle?: BattleState;
  choice?: {
    id: string;
    title: string;
    prompt: string;
    options: { id: string; label: string; description: string }[];
    selected: number;
  };
  menuTab: "party" | "jobs" | "items" | "equipment" | "journal" | "bestiary" | "system";
  menuIndex: number;
  selectedHero: number;
  shopId?: string;
  notices: string[];
  storyLog: StoryLogEntry[];
}
