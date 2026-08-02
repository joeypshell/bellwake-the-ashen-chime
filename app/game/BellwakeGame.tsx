"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ABILITIES,
  BOSS_IDS,
  CUTSCENES,
  ENEMIES,
  EQUIPMENT,
  FINAL_PHASE_IDS,
  GAME_SUBTITLE,
  GAME_TITLE,
  HEROES,
  ITEMS,
  JOBS,
  MAPS,
  REGULAR_ENEMY_IDS,
  SAVE_KEY,
  SHOPS,
} from "./data";
import {
  allRequirementsMet,
  awardProgress,
  elementMultiplier,
  getHeroDefinition,
  getHeroStats,
  getJob,
  getKnownAbilities,
  isSaveState,
  newGameState,
  nextRandom,
  objectiveFor,
  requirementMet,
  restoreParty,
  sanitizeLoadedState,
  statusLabel,
} from "./engine";
import type {
  BattleState,
  DialogueLine,
  EnemyState,
  GameState,
  HeroState,
  MapEvent,
  MapNpc,
  StatusId,
} from "./types";
import { WALKABLE_TILES } from "./world";

const NEGATIVE_STATUSES: StatusId[] = ["burn", "poison", "blind", "silence", "stun", "slow"];
const MENU_TABS: GameState["menuTab"][] = ["party", "jobs", "items", "equipment", "journal", "bestiary", "system"];

type BattleStartOptions = {
  bossId?: string;
  sourceEventId?: string;
  after?: BattleState["after"];
};

function sceneLines(id: string): DialogueLine[] {
  return CUTSCENES[id]?.lines ?? [{ speaker: "Narration", text: "The moment passes in silence." }];
}

function openCutscene(
  state: GameState,
  cutsceneId: string,
  after: NonNullable<GameState["dialogue"]>["after"] = {},
): GameState {
  return {
    ...state,
    mode: "dialogue",
    dialogue: { cutsceneId, lines: sceneLines(cutsceneId), index: 0, after },
    battle: undefined,
    choice: undefined,
  };
}

function beginBattle(state: GameState, enemyIds: string[], options: BattleStartOptions = {}): GameState {
  const enemies: EnemyState[] = enemyIds.map((enemyId, index) => ({
    uid: `${enemyId}-${index}`,
    enemyId,
    hp: ENEMIES[enemyId].hp,
    mp: ENEMIES[enemyId].mp,
    statuses: {},
  }));
  if (enemyIds[0] === "hollow_star" && state.flags.sidequest_choice === "saved") {
    enemies[0].statuses.slow = 99;
    enemies[0].statuses.blind = 99;
    enemies[0].defenseShift = -0.15;
  }
  const heroes = state.heroes.map((hero) => ({ ...hero, statuses: {} }));
  const turnOrder = heroes.filter((hero) => hero.hp > 0).map((hero) => hero.id);
  const finalAid = enemyIds[0] === "hollow_star" && state.flags.sidequest_choice === "saved";
  const log = options.bossId
    ? [`${ENEMIES[enemyIds[0]].name} bars the way!`]
    : [`Enemies emerge from the road-memory!`];
  if (finalAid) log.unshift("Cinderford's living bell answers! The Hollow Star's ward fractures.");
  return {
    ...state,
    mode: "battle",
    heroes,
    dialogue: undefined,
    battle: {
      enemies,
      turnOrder,
      turnIndex: 0,
      round: 1,
      menu: "root",
      selected: 0,
      log,
      bossId: options.bossId,
      phase: ENEMIES[enemyIds[0]].phase,
      sourceEventId: options.sourceEventId,
      after: options.after,
      defendingHeroes: [],
    },
    notices: [],
  };
}

function activateEvent(state: GameState, event: MapEvent): GameState {
  if (event.once && state.completedEvents.includes(event.id)) return state;
  if (!allRequirementsMet(state.flags, event.requires)) return state;
  const after = {
    eventId: event.id,
    battleIds: event.battleIds,
    bossId: event.bossId,
    afterCutsceneId: event.afterCutsceneId,
    setFlags: event.setFlags,
    goTo: event.goTo,
  };
  if (event.cutsceneId) return openCutscene(state, event.cutsceneId, after);
  if (event.bossId || event.battleIds) {
    const ids = event.bossId === "final" ? [FINAL_PHASE_IDS[0]] : event.bossId ? [event.bossId] : event.battleIds!;
    return beginBattle(state, ids, {
      bossId: event.bossId,
      sourceEventId: event.id,
      after: { cutsceneId: event.afterCutsceneId, setFlags: event.setFlags, goTo: event.goTo },
    });
  }
  return {
    ...state,
    flags: { ...state.flags, ...event.setFlags },
    completedEvents: event.once ? [...state.completedEvents, event.id] : state.completedEvents,
  };
}

function PixelPerson({ color, accent, facing = "down", small = false }: { color: string; accent: string; facing?: string; small?: boolean }) {
  return (
    <span className={`pixel-person ${facing} ${small ? "small" : ""}`} aria-hidden="true">
      <span className="pixel-hair" style={{ background: accent }} />
      <span className="pixel-face" />
      <span className="pixel-body" style={{ background: color }} />
      <span className="pixel-feet" />
    </span>
  );
}

function Portrait({ id }: { id?: string }) {
  const hero = HEROES.find((entry) => entry.id === id);
  if (!hero) return <div className="portrait narrator-mark">✦</div>;
  return (
    <div className="portrait" style={{ "--portrait": hero.color, "--portrait-accent": hero.accent } as React.CSSProperties}>
      <PixelPerson color={hero.color} accent={hero.accent} />
    </div>
  );
}

function VitalBar({ value, max, kind }: { value: number; max: number; kind: "hp" | "mp" }) {
  const percentage = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className={`vital ${kind}`} aria-label={`${kind.toUpperCase()} ${Math.max(0, value)} of ${max}`}>
      <span style={{ width: `${percentage}%` }} />
    </div>
  );
}

function formatTime(total: number) {
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function heroDisplay(hero: HeroState) {
  const definition = getHeroDefinition(hero.id);
  const stats = getHeroStats(hero);
  return { definition, stats, job: getJob(hero.jobId) };
}

function cloneHeroes(heroes: HeroState[]) {
  return heroes.map((hero) => ({ ...hero, statuses: { ...hero.statuses }, equipment: { ...hero.equipment }, jobRanks: { ...hero.jobRanks }, jobJp: { ...hero.jobJp } }));
}

function cloneEnemies(enemies: EnemyState[]) {
  return enemies.map((enemy) => ({ ...enemy, statuses: { ...enemy.statuses } }));
}

export function BellwakeGame() {
  const titleState = useMemo(() => ({ ...newGameState(), mode: "title" as const, dialogue: undefined }), []);
  const [state, setState] = useState<GameState>(titleState);
  const [hasSave, setHasSave] = useState(false);
  const [titleHelp, setTitleHelp] = useState(false);
  const shellRef = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      setHasSave(Boolean(localStorage.getItem(SAVE_KEY) || localStorage.getItem(`${SAVE_KEY}-backup`)));
    } catch {
      setHasSave(false);
    }
  }, []);

  useEffect(() => {
    if (["title", "ending"].includes(state.mode)) return;
    const timer = window.setInterval(() => setState((current) => ({ ...current, playSeconds: current.playSeconds + 1 })), 1000);
    return () => window.clearInterval(timer);
  }, [state.mode]);

  function persist(snapshot: GameState, notice = true) {
    if (!["explore", "menu"].includes(snapshot.mode)) return false;
    try {
      const stable: GameState = { ...snapshot, mode: "explore", dialogue: undefined, battle: undefined, choice: undefined, shopId: undefined };
      const previous = localStorage.getItem(SAVE_KEY);
      if (previous) localStorage.setItem(`${SAVE_KEY}-backup`, previous);
      localStorage.setItem(SAVE_KEY, JSON.stringify({ schemaVersion: 1, savedAt: new Date().toISOString(), state: stable }));
      setHasSave(true);
      if (notice) setState((current) => ({ ...current, notices: ["Game saved to this browser."] }));
      return true;
    } catch {
      setState((current) => ({ ...current, notices: ["The browser could not write the save. Check local storage permissions."] }));
      return false;
    }
  }

  function loadSave() {
    for (const [index, key] of [SAVE_KEY, `${SAVE_KEY}-backup`].entries()) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const envelope = JSON.parse(raw) as { schemaVersion?: number; state?: unknown };
        if (envelope.schemaVersion !== 1 || !isSaveState(envelope.state)) continue;
        const loaded = sanitizeLoadedState(envelope.state);
        setState(index === 0 ? loaded : { ...loaded, notices: ["The main save was damaged; the previous backup was loaded safely."] });
        setTitleHelp(false);
        window.setTimeout(() => shellRef.current?.focus(), 0);
        return;
      } catch {
        // Try the previous valid backup before reporting failure.
      }
    }
    setHasSave(false);
    setState({ ...titleState, notices: ["No valid browser save could be read. Start a new journey to create one."] });
  }

  function startNewGame() {
    setState(newGameState());
    setTitleHelp(false);
    window.setTimeout(() => shellRef.current?.focus(), 0);
  }

  function addStoryBeat(current: GameState, eventId?: string): GameState {
    if (!eventId) return current;
    const beats: Record<string, { title: string; text: string; act: 1 | 2 | 3 }> = {
      briefing: { title: "The Hush Vault", text: "Archivist Edda sent the party north to recover a Dawn Shard from the roots beneath Brackenreach.", act: 1 },
      gloamfang_event: { title: "Six Old Callings", text: "Gloamfang yielded the first shard and awakened six jobs, while accusing the Warden oath of an older crime.", act: 1 },
      brass_warden_event: { title: "The White Lie", text: "Savren used both shards and Senna's living memory to awaken the Engine. Quill's seal and Talan's oath helped erase Larkfall.", act: 2 },
      reconciliation_event: { title: "Four Separate Coals", text: "The party refused easy absolution, chose to live honestly, and crossed the Glass Road together.", act: 2 },
      mirror_regent_event: { title: "An Echo Is Not a Life", text: "Senna rejected the Engine's definition of her and freely gave Mira permission to record the counter-chime.", act: 2 },
      star_camp_event: { title: "Names at Dawn", text: "At Last Camp, the four chose uncertainty, accountability, and a living future over Savren's perfect archive.", act: 3 },
      savren_event: { title: "The Last Curator", text: "Savren fell, but the memories he severed opened into the three-shelled Hollow Star.", act: 3 },
      final_event: { title: "Bellwake", text: "Four chosen names sounded the counter-chime and returned an ordinary dawn to Orison.", act: 3 },
    };
    const beat = beats[eventId];
    if (!beat || current.storyLog.some((entry) => entry.title === beat.title)) return current;
    return { ...current, flags: { ...current.flags, act: beat.act }, storyLog: [...current.storyLog, beat] };
  }

  function tryMove(dx: number, dy: number, facing: GameState["facing"]) {
    setState((current) => {
      if (current.mode !== "explore") return current;
      const map = MAPS[current.mapId];
      const targetX = current.x + dx;
      const targetY = current.y + dy;
      const faced = { ...current, facing, notices: [] };
      if (targetY < 0 || targetY >= map.rows.length || targetX < 0 || targetX >= map.rows[0].length) return faced;
      const npc = map.npcs.find((entry) => entry.x === targetX && entry.y === targetY);
      const chest = map.chests.find((entry) => entry.x === targetX && entry.y === targetY && !current.openedChests.includes(entry.id));
      if (npc || chest) return { ...faced, notices: [npc ? `${npc.name} is here. Press Z or Enter to speak.` : "A treasure chest blocks the way. Press Z or Enter to open it."] };
      const tile = map.rows[targetY][targetX];
      if (!WALKABLE_TILES.has(tile)) return faced;

      const exit = map.exits.find((entry) => entry.x === targetX && entry.y === targetY);
      if (exit) {
        if (!requirementMet(current.flags, exit.requires)) return { ...faced, notices: [exit.blockedText ?? "The road is not open yet."] };
        let arrived: GameState = {
          ...faced,
          mapId: exit.to,
          x: exit.toX,
          y: exit.toY,
          stepsSinceEncounter: 0,
          notices: [`Entered ${MAPS[exit.to].name}.`],
        };
        const arrivalEvent = MAPS[exit.to].events.find((event) => event.trigger === "step" && event.x === exit.toX && event.y === exit.toY);
        if (arrivalEvent) arrived = activateEvent(arrived, arrivalEvent);
        return arrived;
      }

      const moved: GameState = { ...faced, x: targetX, y: targetY, stepsSinceEncounter: current.stepsSinceEncounter + 1 };
      const stepEvent = map.events.find((event) => event.trigger === "step" && event.x === targetX && event.y === targetY && (!event.once || !current.completedEvents.includes(event.id)) && allRequirementsMet(current.flags, event.requires));
      if (stepEvent) return activateEvent(moved, stepEvent);

      if (map.encounterPool && moved.stepsSinceEncounter >= 6) {
        const [roll, encounterSeed] = nextRandom(moved.rngSeed);
        let seed = encounterSeed;
        moved.rngSeed = seed;
        if (roll < (map.encounterRate ?? 0.12)) {
          let groupRoll: number;
          [groupRoll, seed] = nextRandom(seed);
          moved.rngSeed = seed;
          const group = map.encounterPool[Math.floor(groupRoll * map.encounterPool.length) % map.encounterPool.length];
          moved.stepsSinceEncounter = 0;
          return beginBattle(moved, group);
        }
      }
      return moved;
    });
  }

  function openNpcDialogue(current: GameState, npc: MapNpc, lines?: string[]) {
    let chosen = lines ?? npc.dialogue;
    if (!lines && npc.alternateDialogue) {
      const alternate = npc.alternateDialogue.find((entry) => requirementMet(current.flags, entry.requires));
      if (alternate) chosen = alternate.lines;
    }
    return {
      ...current,
      mode: "dialogue" as const,
      dialogue: { lines: chosen.map((text) => ({ speaker: npc.name, text })), index: 0, after: {} },
      notices: [],
    };
  }

  function removeQuestLens(current: GameState) {
    const heroes = cloneHeroes(current.heroes).map((hero) => {
      if (hero.equipment.charm === "emberglass") hero.equipment.charm = undefined;
      return hero;
    });
    const bag = [...current.equipmentBag];
    const index = bag.indexOf("emberglass");
    if (index >= 0) bag.splice(index, 1);
    return { ...current, heroes, equipmentBag: bag };
  }

  function hasQuestLens(current: GameState) {
    return current.equipmentBag.includes("emberglass") || current.heroes.some((hero) => Object.values(hero.equipment).includes("emberglass"));
  }

  function handleSideQuest(current: GameState, npc: MapNpc): GameState {
    if (!current.flags.midpoint_done) return openNpcDialogue(current, npc);
    if (current.flags.sidequest_choice === "saved") return openNpcDialogue(current, npc, ["The flood-bell is whole. Cinderford's answer will reach you at the last star."]);
    if (current.flags.sidequest_choice === "blade") return openNpcDialogue(current, npc, ["The town is on the ridge. The Edge of Noon carries the cost we chose."]);
    if (!current.flags.sidequest_started) {
      return openCutscene(current, "sidequest_start", { setFlags: { sidequest_started: true }, eventId: "sidequest_started" });
    }
    if (!hasQuestLens(current)) return openNpcDialogue(current, npc, ["The emberglass lens rests in a side room of the Sunken Forge. Bring it here before the water rises."]);
    return {
      ...current,
      mode: "choice",
      choice: {
        id: "cinder_choice",
        title: "THE EMBERGLASS CHOICE",
        prompt: "One lens can preserve Cinderford's flood-bell or become a weapon against the Meridian Engine. The consequence reaches the final battle and ending.",
        selected: 0,
        options: [
          { id: "saved", label: "Repair the flood-bell", description: "Cinderford survives and its living chorus weakens the final phase." },
          { id: "blade", label: "Forge the Edge of Noon", description: "Cinderford evacuates; Talan gains a powerful light weapon." },
        ],
      },
      notices: [],
    };
  }

  function interact() {
    setState((current) => {
      if (current.mode !== "explore") return current;
      const map = MAPS[current.mapId];
      const offset = current.facing === "up" ? [0, -1] : current.facing === "down" ? [0, 1] : current.facing === "left" ? [-1, 0] : [1, 0];
      const targetX = current.x + offset[0];
      const targetY = current.y + offset[1];
      const event = map.events.find((entry) => entry.trigger === "interact" && ((entry.x === targetX && entry.y === targetY) || (entry.x === current.x && entry.y === current.y)) && (!entry.once || !current.completedEvents.includes(entry.id)) && allRequirementsMet(current.flags, entry.requires));
      if (event) return activateEvent(current, event);
      const chest = map.chests.find((entry) => entry.x === targetX && entry.y === targetY && !current.openedChests.includes(entry.id));
      if (chest) {
        const amount = chest.amount ?? 1;
        if (chest.equipment) {
          return { ...current, equipmentBag: [...current.equipmentBag, ...Array(amount).fill(chest.itemId)], openedChests: [...current.openedChests, chest.id], notices: [`Found ${EQUIPMENT[chest.itemId].name}!`] };
        }
        return { ...current, inventory: { ...current.inventory, [chest.itemId]: (current.inventory[chest.itemId] ?? 0) + amount }, openedChests: [...current.openedChests, chest.id], notices: [`Found ${ITEMS[chest.itemId].name}${amount > 1 ? ` ×${amount}` : ""}!`] };
      }
      const npc = map.npcs.find((entry) => entry.x === targetX && entry.y === targetY);
      if (!npc) return { ...current, notices: [map.kind === "dungeon" ? "Only the old walls answer." : "The road is quiet."] };
      if (npc.id === "edda" && !current.flags.briefed) return openCutscene(current, "briefing", { setFlags: { briefed: true }, eventId: "briefing" });
      if (npc.action === "sidequest") return handleSideQuest(current, npc);
      if (npc.action === "shop" && npc.shopId) return { ...current, mode: "shop", shopId: npc.shopId, menuIndex: 0, notices: [npc.dialogue[0]] };
      if (npc.action === "inn") {
        const cost = MAPS[current.mapId].regionNumber * 12;
        if (current.gold < cost) return openNpcDialogue(current, npc, [`A bed is ${cost} marks. You need ${cost - current.gold} more—but sit by the stove a moment anyway.`]);
        const rested = { ...current, heroes: restoreParty(current.heroes), gold: current.gold - cost, notices: [`The party rests. HP and MP restored for ${cost} marks.`] };
        window.setTimeout(() => persist(rested, false), 0);
        return rested;
      }
      if (npc.action === "job") {
        if (!current.flags.jobs_unlocked) return openNpcDialogue(current, npc, ["The six sigils remain asleep. Something in the Hush Vault can wake them."]);
        return { ...current, mode: "menu", menuTab: "jobs", menuIndex: 0, notices: [] };
      }
      if (npc.action === "save") {
        const rested = { ...current, heroes: restoreParty(current.heroes), notices: ["The Last Quiet restores the party and holds this moment."] };
        window.setTimeout(() => persist(rested, false), 0);
        return rested;
      }
      return openNpcDialogue(current, npc);
    });
  }

  function chooseSideQuest(optionId?: string) {
    setState((current) => {
      if (current.mode !== "choice" || !current.choice) return current;
      const selectedId = optionId ?? current.choice.options[current.choice.selected].id;
      let next = removeQuestLens(current);
      next = { ...next, flags: { ...next.flags, sidequest_choice: selectedId, sidequest_complete: true }, choice: undefined };
      if (selectedId === "saved") {
        next.equipmentBag = [...next.equipmentBag, "chorus_token"];
        next.storyLog = [...next.storyLog, { title: "A Town's Small Bell", text: "The emberglass saved Cinderford. Its living chorus may answer the Hollow Star.", act: 2 }];
        return openCutscene(next, "sidequest_saved");
      }
      const heroes = cloneHeroes(next.heroes);
      const talan = heroes.find((hero) => hero.id === "talan")!;
      if (talan.equipment.weapon) next.equipmentBag = [...next.equipmentBag, talan.equipment.weapon];
      talan.equipment.weapon = "noon_edge";
      next.heroes = heroes;
      next.storyLog = [...next.storyLog, { title: "The Cost of Noon", text: "Cinderford evacuated so the emberglass could become a weapon against the Engine.", act: 2 }];
      return openCutscene(next, "sidequest_blade");
    });
  }

  function advanceDialogue() {
    setState((current) => {
      if (current.mode !== "dialogue" || !current.dialogue) return current;
      if (current.dialogue.index < current.dialogue.lines.length - 1) {
        return { ...current, dialogue: { ...current.dialogue, index: current.dialogue.index + 1 } };
      }
      const after = current.dialogue.after ?? {};
      if (after.bossId || after.battleIds) {
        const ids = after.battleIds ?? (after.bossId === "final" ? [FINAL_PHASE_IDS[0]] : after.bossId ? [after.bossId] : []);
        return beginBattle({ ...current, dialogue: undefined }, ids, {
          bossId: after.bossId,
          sourceEventId: after.eventId,
          after: { cutsceneId: after.afterCutsceneId, setFlags: after.setFlags, goTo: after.goTo },
        });
      }
      let next: GameState = {
        ...current,
        mode: "explore",
        dialogue: undefined,
        flags: { ...current.flags, ...after.setFlags },
        completedEvents: after.eventId && !current.completedEvents.includes(after.eventId) ? [...current.completedEvents, after.eventId] : current.completedEvents,
      };
      if (after.goTo) next = { ...next, mapId: after.goTo.mapId, x: after.goTo.x, y: after.goTo.y };
      next = addStoryBeat(next, after.eventId);
      if (current.dialogue.cutsceneId?.startsWith("ending_")) {
        next = { ...next, mode: "ending", flags: { ...next.flags, ending_complete: true, act: 3 } };
      }
      return next;
    });
  }

  function finishVictory(current: GameState): GameState {
    const battle = current.battle!;
    const defeatedDefinitions = battle.enemies.map((enemy) => ENEMIES[enemy.enemyId]);
    const defeatedEnemies = { ...current.defeatedEnemies };
    for (const enemy of battle.enemies) defeatedEnemies[enemy.enemyId] = (defeatedEnemies[enemy.enemyId] ?? 0) + 1;

    if (battle.bossId === "final" && battle.phase && battle.phase < 3) {
      const nextPhaseId = FINAL_PHASE_IDS[battle.phase];
      const transition = battle.phase === 1 ? "final_phase_two" : "final_phase_three";
      const heroes = cloneHeroes(current.heroes).map((hero) => {
        const stats = getHeroStats(hero);
        const revived = hero.hp <= 0 ? Math.ceil(stats.hp * 0.18) : hero.hp;
        return { ...hero, hp: Math.min(stats.hp, revived + Math.ceil(stats.hp * 0.2)), mp: Math.min(stats.mp, hero.mp + Math.ceil(stats.mp * 0.12)), statuses: {} };
      });
      return openCutscene(
        { ...current, heroes, battle: undefined, defeatedEnemies, flags: { ...current.flags, final_phase: battle.phase + 1 } },
        transition,
        { battleIds: [nextPhaseId], bossId: "final", eventId: battle.sourceEventId },
      );
    }

    if (battle.bossId === "final" && battle.phase === 3) {
      let next: GameState = {
        ...current,
        heroes: restoreParty(current.heroes),
        battle: undefined,
        defeatedEnemies,
        flags: { ...current.flags, final_done: true, final_phase: 3 },
        completedEvents: battle.sourceEventId && !current.completedEvents.includes(battle.sourceEventId) ? [...current.completedEvents, battle.sourceEventId] : current.completedEvents,
      };
      next = addStoryBeat(next, "final_event");
      const endingId = current.flags.sidequest_choice === "saved" ? "ending_saved" : current.flags.sidequest_choice === "blade" ? "ending_blade" : "ending_none";
      return openCutscene(next, endingId);
    }

    const xp = defeatedDefinitions.reduce((sum, enemy) => sum + enemy.xp, 0);
    const jp = defeatedDefinitions.reduce((sum, enemy) => sum + enemy.jp, 0);
    const gold = defeatedDefinitions.reduce((sum, enemy) => sum + enemy.gold, 0);
    const before = current.heroes.map((hero) => ({ level: hero.level, rank: hero.jobRanks[hero.jobId] ?? 1 }));
    const heroes = current.heroes.map((hero) => awardProgress(hero, xp, jp));
    const rankMessages: string[] = [];
    heroes.forEach((hero, index) => {
      if (hero.level > before[index].level) rankMessages.push(`${getHeroDefinition(hero.id).name} reached level ${hero.level}!`);
      if ((hero.jobRanks[hero.jobId] ?? 1) > before[index].rank) {
        const rank = hero.jobRanks[hero.jobId];
        const learned = getJob(hero.jobId).abilityIds[rank - 1];
        rankMessages.push(`${getHeroDefinition(hero.id).name}'s ${getJob(hero.jobId).name} rank rose to ${rank}: ${ABILITIES[learned].name} learned!`);
      }
    });

    let equipmentBag = [...current.equipmentBag];
    const inventory = { ...current.inventory };
    let seed = current.rngSeed;
    for (const enemy of defeatedDefinitions) {
      if (!enemy.drop) continue;
      let roll: number;
      [roll, seed] = nextRandom(seed);
      if (roll < (enemy.boss ? 1 : 0.18)) {
        if (ITEMS[enemy.drop]) inventory[enemy.drop] = (inventory[enemy.drop] ?? 0) + 1;
        if (EQUIPMENT[enemy.drop]) equipmentBag = [...equipmentBag, enemy.drop];
      }
    }

    let next: GameState = {
      ...current,
      mode: "explore",
      battle: undefined,
      heroes,
      gold: current.gold + gold,
      inventory,
      equipmentBag,
      defeatedEnemies,
      rngSeed: seed,
      flags: { ...current.flags, ...battle.after?.setFlags },
      completedEvents: battle.sourceEventId && !current.completedEvents.includes(battle.sourceEventId) ? [...current.completedEvents, battle.sourceEventId] : current.completedEvents,
      notices: [`Victory! ${xp} XP · ${jp} JP · ${gold} marks`, ...rankMessages],
    };
    next = addStoryBeat(next, battle.sourceEventId);
    if (battle.after?.goTo) next = { ...next, mapId: battle.after.goTo.mapId, x: battle.after.goTo.x, y: battle.after.goTo.y };
    if (battle.after?.cutsceneId) next = openCutscene(next, battle.after.cutsceneId);
    return next;
  }

  function tickStatuses(heroes: HeroState[], enemies: EnemyState[], log: string[]) {
    for (const hero of heroes) {
      if (hero.hp <= 0) continue;
      const stats = getHeroStats(hero);
      if (hero.statuses.poison) {
        const damage = Math.max(1, Math.floor(stats.hp * 0.06));
        hero.hp = Math.max(0, hero.hp - damage);
        log.push(`${getHeroDefinition(hero.id).name} suffers ${damage} poison damage.`);
      }
      if (hero.statuses.burn) {
        const damage = Math.max(1, Math.floor(stats.hp * 0.05));
        hero.hp = Math.max(0, hero.hp - damage);
        log.push(`${getHeroDefinition(hero.id).name} burns for ${damage}.`);
      }
      if (hero.statuses.regen) hero.hp = Math.min(stats.hp, hero.hp + Math.max(1, Math.floor(stats.hp * 0.07)));
      for (const status of Object.keys(hero.statuses) as StatusId[]) {
        if (status === "stun") continue;
        const remaining = (hero.statuses[status] ?? 1) - 1;
        if (remaining <= 0) delete hero.statuses[status];
        else hero.statuses[status] = remaining;
      }
    }
    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue;
      const definition = ENEMIES[enemy.enemyId];
      if (enemy.statuses.poison) {
        const damage = Math.min(45, Math.max(1, Math.floor(definition.hp * (definition.boss ? 0.02 : 0.06))));
        enemy.hp = Math.max(0, enemy.hp - damage);
        log.push(`${definition.name} suffers ${damage} poison damage.`);
      }
      if (enemy.statuses.burn) {
        const damage = Math.min(55, Math.max(1, Math.floor(definition.hp * 0.05)));
        enemy.hp = Math.max(0, enemy.hp - damage);
      }
      for (const status of Object.keys(enemy.statuses) as StatusId[]) {
        if (status === "stun" || (enemy.statuses[status] ?? 0) > 20) continue;
        const remaining = (enemy.statuses[status] ?? 1) - 1;
        if (remaining <= 0) delete enemy.statuses[status];
        else enemy.statuses[status] = remaining;
      }
    }
  }

  function runEnemyRound(current: GameState): GameState {
    const battle = { ...current.battle!, enemies: cloneEnemies(current.battle!.enemies), log: [...current.battle!.log] };
    const heroes = cloneHeroes(current.heroes);
    let seed = current.rngSeed;
    const roll = () => {
      let value: number;
      [value, seed] = nextRandom(seed);
      return value;
    };
    for (const enemy of battle.enemies) {
      if (enemy.hp <= 0) continue;
      const definition = ENEMIES[enemy.enemyId];
      if (enemy.statuses.stun) {
        delete enemy.statuses.stun;
        battle.log.push(`${definition.name} is stunned and loses its turn.`);
        continue;
      }
      const living = heroes.filter((hero) => hero.hp > 0);
      if (!living.length) break;
      let ability = ABILITIES[definition.abilityIds[Math.floor(roll() * definition.abilityIds.length) % definition.abilityIds.length]];
      if ((enemy.statuses.silence || enemy.mp < ability.cost) && ability.element !== "physical") ability = ABILITIES[definition.abilityIds.find((id) => ABILITIES[id].element === "physical" && ABILITIES[id].cost === 0) ?? "claw"];
      enemy.mp = Math.max(0, enemy.mp - ability.cost);
      if (ability.target === "self" && ability.heal) {
        const healed = Math.round((definition.mag * 2 + 30) * ability.heal);
        enemy.hp = Math.min(definition.hp, enemy.hp + healed);
        battle.log.push(`${definition.name} uses ${ability.name} and restores ${healed} HP.`);
        continue;
      }
      const targets = ability.target === "allEnemies" ? living : [living[Math.floor(roll() * living.length) % living.length]];
      battle.log.push(`${definition.name} uses ${ability.name}.`);
      for (const target of targets) {
        if (target.hp <= 0) continue;
        if (enemy.statuses.blind && ability.element === "physical" && roll() < 0.32) {
          battle.log.push(`${definition.name} misses ${getHeroDefinition(target.id).name}.`);
          continue;
        }
        const stats = getHeroStats(target);
        const magical = ability.element && ability.element !== "physical";
        const offense = magical ? definition.mag : definition.atk;
        const defense = magical ? stats.res : stats.def;
        let damage = Math.max(1, Math.round(offense * (ability.power ?? 1) * 1.82 - defense * 0.72));
        if (enemy.statuses.slow) damage = Math.round(damage * 0.84);
        if (battle.defendingHeroes.includes(target.id) || target.statuses.guard) damage = Math.max(1, Math.floor(damage * 0.48));
        damage = Math.max(1, Math.round(damage * (0.9 + roll() * 0.2)));
        target.hp = Math.max(0, target.hp - damage);
        battle.log.push(`${getHeroDefinition(target.id).name} takes ${damage} damage.`);
        if (ability.status && target.hp > 0 && roll() < (ability.statusChance ?? 0)) {
          target.statuses[ability.status] = ability.status === "stun" ? 1 : 3;
          battle.log.push(`${getHeroDefinition(target.id).name} is ${statusLabel(ability.status).toLowerCase()}ed.`);
        }
      }
    }
    tickStatuses(heroes, battle.enemies, battle.log);
    battle.log = battle.log.slice(-8);
    if (battle.enemies.every((enemy) => enemy.hp <= 0)) return finishVictory({ ...current, heroes, battle, rngSeed: seed });
    if (heroes.every((hero) => hero.hp <= 0)) return { ...current, heroes, battle: undefined, rngSeed: seed, mode: "gameover", notices: ["The party's names fade from the road..."] };

    const turnOrder: string[] = [];
    for (const hero of heroes.filter((entry) => entry.hp > 0)) {
      if (hero.statuses.stun) {
        delete hero.statuses.stun;
        battle.log.push(`${getHeroDefinition(hero.id).name} is stunned and loses this round.`);
      } else turnOrder.push(hero.id);
    }
    if (!turnOrder.length) turnOrder.push(heroes.find((hero) => hero.hp > 0)!.id);
    battle.turnOrder = turnOrder;
    battle.turnIndex = 0;
    battle.round += 1;
    battle.menu = "root";
    battle.selected = 0;
    battle.pendingAction = undefined;
    battle.defendingHeroes = [];
    return { ...current, heroes, battle, rngSeed: seed };
  }

  function resolveHeroAction(current: GameState, targetId?: string): GameState {
    const battle = { ...current.battle!, enemies: cloneEnemies(current.battle!.enemies), log: [...current.battle!.log], defendingHeroes: [...current.battle!.defendingHeroes] };
    const heroes = cloneHeroes(current.heroes);
    const pending = battle.pendingAction!;
    const hero = heroes.find((entry) => entry.id === pending.actorId)!;
    const stats = getHeroStats(hero);
    const heroName = getHeroDefinition(hero.id).name;
    let seed = current.rngSeed;
    const roll = () => {
      let value: number;
      [value, seed] = nextRandom(seed);
      return value;
    };

    if (pending.kind === "attack") {
      const target = battle.enemies.find((enemy) => enemy.uid === targetId && enemy.hp > 0);
      if (!target) return current;
      const definition = ENEMIES[target.enemyId];
      const weapon = hero.equipment.weapon ? EQUIPMENT[hero.equipment.weapon] : undefined;
      const element = weapon?.element ?? "physical";
      if (hero.statuses.blind && roll() < 0.3) battle.log.push(`${heroName}'s attack misses.`);
      else {
        const multiplier = elementMultiplier(element, definition.weaknesses, definition.resists);
        const defense = definition.def * (1 + (target.defenseShift ?? 0));
        let damage = Math.max(1, Math.round(stats.atk * 2.05 - defense * 0.72));
        if (hero.statuses.haste) damage = Math.round(damage * 1.15);
        if (hero.statuses.slow) damage = Math.round(damage * 0.86);
        damage = Math.max(1, Math.round(damage * multiplier * (0.92 + roll() * 0.16)));
        target.hp = Math.max(0, target.hp - damage);
        battle.log.push(`${heroName} attacks ${definition.name} for ${damage}.${multiplier > 1 ? " WEAKNESS!" : multiplier < 1 ? " Resisted." : ""}`);
      }
    }

    if (pending.kind === "ability" && pending.id) {
      const ability = ABILITIES[pending.id];
      if (hero.mp < ability.cost) return { ...current, battle: { ...battle, menu: "ability", selected: 0, log: [...battle.log, "Not enough MP."].slice(-8) } };
      hero.mp -= ability.cost;
      battle.log.push(`${heroName} uses ${ability.name}.`);
      const targetsEnemy = ability.target === "enemy" ? battle.enemies.filter((enemy) => enemy.uid === targetId && enemy.hp > 0) : ability.target === "allEnemies" ? battle.enemies.filter((enemy) => enemy.hp > 0) : [];
      const targetsHero = ability.target === "self" ? [hero] : ability.target === "ally" ? heroes.filter((entry) => entry.id === targetId) : ability.target === "allAllies" ? heroes : [];
      for (const target of targetsEnemy) {
        const definition = ENEMIES[target.enemyId];
        if (ability.power) {
          const magical = ability.element !== "physical";
          const offense = magical ? stats.mag : stats.atk;
          const defense = (magical ? definition.res : definition.def) * (1 + (target.defenseShift ?? 0));
          const multiplier = elementMultiplier(ability.element ?? "physical", definition.weaknesses, definition.resists);
          let damage = Math.max(1, Math.round(offense * ability.power * 2.22 - defense * 0.7));
          if (hero.statuses.haste) damage = Math.round(damage * 1.12);
          if (hero.statuses.slow) damage = Math.round(damage * 0.86);
          damage = Math.max(1, Math.round(damage * multiplier * (0.92 + roll() * 0.16)));
          target.hp = Math.max(0, target.hp - damage);
          battle.log.push(`${definition.name} takes ${damage}.${multiplier > 1 ? " WEAKNESS!" : multiplier < 1 ? " Resisted." : ""}`);
          if (ability.drain) hero.hp = Math.min(stats.hp, hero.hp + Math.floor(damage * 0.5));
        }
        if (ability.status && target.hp > 0) {
          const immune = definition.boss && ability.status === "stun";
          const chance = (ability.statusChance ?? 0) * (definition.boss ? 0.65 : 1);
          if (!immune && roll() < chance) {
            target.statuses[ability.status] = ability.status === "stun" ? 1 : 3;
            battle.log.push(`${definition.name} suffers ${statusLabel(ability.status)}.`);
          }
        }
      }
      for (const target of targetsHero) {
        const targetStats = getHeroStats(target);
        if (ability.revive && target.hp <= 0) target.hp = Math.max(1, Math.floor(targetStats.hp * 0.4));
        else if (ability.heal && target.hp > 0) {
          const healed = Math.round((stats.mag * 2.1 + 28) * ability.heal);
          target.hp = Math.min(targetStats.hp, target.hp + healed);
          battle.log.push(`${getHeroDefinition(target.id).name} recovers ${healed} HP.`);
        }
        if (ability.cleanse) for (const status of NEGATIVE_STATUSES) delete target.statuses[status];
        if (ability.status) target.statuses[ability.status] = ability.status === "guard" ? 1 : 3;
      }
    }

    if (pending.kind === "item" && pending.id) {
      const item = ITEMS[pending.id];
      const target = heroes.find((entry) => entry.id === targetId);
      if (!target || (current.inventory[pending.id] ?? 0) <= 0) return current;
      const targetStats = getHeroStats(target);
      if (item.revive && target.hp <= 0) target.hp = Math.max(1, Math.floor(targetStats.hp * item.revive));
      else {
        if (item.heal && target.hp > 0) target.hp = Math.min(targetStats.hp, target.hp + item.heal);
        if (item.mp && target.hp > 0) target.mp = Math.min(targetStats.mp, target.mp + item.mp);
      }
      if (item.cleanse) for (const status of NEGATIVE_STATUSES) delete target.statuses[status];
      current = { ...current, inventory: { ...current.inventory, [pending.id]: current.inventory[pending.id] - 1 } };
      battle.log.push(`${heroName} uses ${item.name} on ${getHeroDefinition(target.id).name}.`);
    }

    battle.log = battle.log.slice(-8);
    const progressed: GameState = { ...current, heroes, battle, rngSeed: seed };
    if (battle.enemies.every((enemy) => enemy.hp <= 0)) return finishVictory(progressed);
    let nextIndex = battle.turnIndex + 1;
    while (nextIndex < battle.turnOrder.length && heroes.find((entry) => entry.id === battle.turnOrder[nextIndex])!.hp <= 0) nextIndex += 1;
    if (nextIndex >= battle.turnOrder.length) return runEnemyRound(progressed);
    battle.turnIndex = nextIndex;
    battle.menu = "root";
    battle.selected = 0;
    battle.pendingAction = undefined;
    return progressed;
  }

  function activeBattleHero(current = state) {
    const id = current.battle?.turnOrder[current.battle.turnIndex];
    return current.heroes.find((hero) => hero.id === id);
  }

  function battleRootChoice(index: number) {
    setState((current) => {
      if (current.mode !== "battle" || !current.battle) return current;
      const actor = activeBattleHero(current);
      if (!actor) return current;
      if (index === 0) return { ...current, battle: { ...current.battle, menu: "target", selected: 0, pendingAction: { kind: "attack", actorId: actor.id } } };
      if (index === 1) return { ...current, battle: { ...current.battle, menu: "ability", selected: 0 } };
      if (index === 2) return { ...current, battle: { ...current.battle, menu: "item", selected: 0 } };
      if (index === 4) {
        if (current.battle.bossId) return { ...current, battle: { ...current.battle, log: [...current.battle.log, "There is no road away from this battle."].slice(-8) } };
        return { ...current, mode: "explore", battle: undefined, heroes: current.heroes.map((hero) => ({ ...hero, statuses: {} })), notices: ["The party escapes and regains the road."] };
      }
      const heroes = cloneHeroes(current.heroes);
      const hero = heroes.find((entry) => entry.id === actor.id)!;
      const stats = getHeroStats(hero);
      hero.mp = Math.min(stats.mp, hero.mp + 3);
      const battle = { ...current.battle, defendingHeroes: [...current.battle.defendingHeroes, hero.id], log: [...current.battle.log, `${getHeroDefinition(hero.id).name} guards and recovers 3 MP.`].slice(-8) };
      let nextIndex = battle.turnIndex + 1;
      while (nextIndex < battle.turnOrder.length && heroes.find((entry) => entry.id === battle.turnOrder[nextIndex])!.hp <= 0) nextIndex += 1;
      const guarded = { ...current, heroes, battle };
      if (nextIndex >= battle.turnOrder.length) return runEnemyRound(guarded);
      battle.turnIndex = nextIndex;
      battle.menu = "root";
      battle.selected = 0;
      return guarded;
    });
  }

  function battleAbilityChoice(abilityId: string) {
    setState((current) => {
      if (current.mode !== "battle" || !current.battle) return current;
      const actor = activeBattleHero(current);
      if (!actor) return current;
      const ability = ABILITIES[abilityId];
      if (actor.statuses.silence && ability.element !== "physical") return { ...current, battle: { ...current.battle, log: [...current.battle.log, `${getHeroDefinition(actor.id).name} is silenced.`].slice(-8) } };
      if (actor.mp < ability.cost) return { ...current, battle: { ...current.battle, log: [...current.battle.log, "Not enough MP."].slice(-8) } };
      const pending = { kind: "ability" as const, id: abilityId, actorId: actor.id };
      if (["self", "allAllies", "allEnemies"].includes(ability.target)) return resolveHeroAction({ ...current, battle: { ...current.battle, pendingAction: pending } });
      return { ...current, battle: { ...current.battle, menu: "target", selected: 0, pendingAction: pending } };
    });
  }

  function battleItemChoice(itemId: string) {
    setState((current) => {
      if (current.mode !== "battle" || !current.battle) return current;
      const actor = activeBattleHero(current);
      if (!actor) return current;
      return { ...current, battle: { ...current.battle, menu: "target", selected: 0, pendingAction: { kind: "item", id: itemId, actorId: actor.id } } };
    });
  }

  function battleTargetChoices(current = state) {
    const pending = current.battle?.pendingAction;
    if (!pending) return [] as { id: string; label: string }[];
    if (pending.kind === "attack") return current.battle!.enemies.filter((enemy) => enemy.hp > 0).map((enemy) => ({ id: enemy.uid, label: ENEMIES[enemy.enemyId].name }));
    if (pending.kind === "ability" && pending.id) {
      const ability = ABILITIES[pending.id];
      if (ability.target === "enemy") return current.battle!.enemies.filter((enemy) => enemy.hp > 0).map((enemy) => ({ id: enemy.uid, label: ENEMIES[enemy.enemyId].name }));
      return current.heroes.filter((hero) => ability.revive ? hero.hp <= 0 : hero.hp > 0).map((hero) => ({ id: hero.id, label: getHeroDefinition(hero.id).name }));
    }
    if (pending.kind === "item" && pending.id) {
      const item = ITEMS[pending.id];
      return current.heroes.filter((hero) => item.revive ? hero.hp <= 0 : hero.hp > 0).map((hero) => ({ id: hero.id, label: getHeroDefinition(hero.id).name }));
    }
    return [];
  }

  function battleTargetChoice(targetId: string) {
    setState((current) => current.mode === "battle" && current.battle ? resolveHeroAction(current, targetId) : current);
  }

  function battleBack() {
    setState((current) => current.mode === "battle" && current.battle && current.battle.menu !== "root"
      ? { ...current, battle: { ...current.battle, menu: "root", selected: 0, pendingAction: undefined } }
      : current);
  }

  function currentBattleOptionCount(current = state) {
    if (!current.battle) return 0;
    if (current.battle.menu === "root") return 5;
    const actor = activeBattleHero(current);
    if (!actor) return 0;
    if (current.battle.menu === "ability") return getKnownAbilities(actor).length;
    if (current.battle.menu === "item") return Object.keys(current.inventory).filter((id) => (current.inventory[id] ?? 0) > 0 && ITEMS[id]).length;
    if (current.battle.menu === "target") return battleTargetChoices(current).length;
    return 0;
  }

  function moveBattleSelection(delta: number) {
    setState((current) => {
      if (current.mode !== "battle" || !current.battle) return current;
      const count = currentBattleOptionCount(current);
      if (!count) return current;
      return { ...current, battle: { ...current.battle, selected: (current.battle.selected + delta + count) % count } };
    });
  }

  function confirmBattleSelection() {
    if (state.mode !== "battle" || !state.battle) return;
    const selected = state.battle.selected;
    const actor = activeBattleHero(state);
    if (!actor) return;
    if (state.battle.menu === "root") return battleRootChoice(selected);
    if (state.battle.menu === "ability") {
      const abilities = getKnownAbilities(actor);
      if (abilities[selected]) battleAbilityChoice(abilities[selected].id);
      return;
    }
    if (state.battle.menu === "item") {
      const ids = Object.keys(state.inventory).filter((id) => (state.inventory[id] ?? 0) > 0 && ITEMS[id]);
      if (ids[selected]) battleItemChoice(ids[selected]);
      return;
    }
    if (state.battle.menu === "target") {
      const targets = battleTargetChoices(state);
      if (targets[selected]) battleTargetChoice(targets[selected].id);
    }
  }

  function changeJob(heroId: string, jobId: string) {
    setState((current) => {
      if (!current.flags.jobs_unlocked) return current;
      const heroes = cloneHeroes(current.heroes);
      const hero = heroes.find((entry) => entry.id === heroId)!;
      const oldStats = getHeroStats(hero);
      const hpRatio = hero.hp / Math.max(1, oldStats.hp);
      const mpRatio = hero.mp / Math.max(1, oldStats.mp);
      hero.jobId = jobId;
      const newStats = getHeroStats(hero);
      hero.hp = Math.max(hero.hp > 0 ? 1 : 0, Math.round(newStats.hp * hpRatio));
      hero.mp = Math.max(0, Math.round(newStats.mp * mpRatio));
      return { ...current, heroes, notices: [`${getHeroDefinition(heroId).name} changed to ${getJob(jobId).name}.`] };
    });
  }

  function selectHero(index: number) {
    setState((current) => ({ ...current, selectedHero: (index + current.heroes.length) % current.heroes.length }));
  }

  function applyItemOutside(itemId: string, heroId: string) {
    setState((current) => {
      if ((current.inventory[itemId] ?? 0) <= 0) return current;
      const item = ITEMS[itemId];
      const heroes = cloneHeroes(current.heroes);
      const hero = heroes.find((entry) => entry.id === heroId)!;
      const stats = getHeroStats(hero);
      if (item.revive && hero.hp <= 0) hero.hp = Math.max(1, Math.floor(stats.hp * item.revive));
      else {
        if (hero.hp <= 0) return current;
        if (item.heal) hero.hp = Math.min(stats.hp, hero.hp + item.heal);
        if (item.mp) hero.mp = Math.min(stats.mp, hero.mp + item.mp);
      }
      if (item.cleanse) for (const status of NEGATIVE_STATUSES) delete hero.statuses[status];
      return { ...current, heroes, inventory: { ...current.inventory, [itemId]: current.inventory[itemId] - 1 }, notices: [`Used ${item.name} on ${getHeroDefinition(heroId).name}.`] };
    });
  }

  function equipItem(heroId: string, equipmentId: string) {
    setState((current) => {
      const bag = [...current.equipmentBag];
      const bagIndex = bag.indexOf(equipmentId);
      if (bagIndex < 0) return current;
      const equipment = EQUIPMENT[equipmentId];
      const heroes = cloneHeroes(current.heroes);
      const hero = heroes.find((entry) => entry.id === heroId)!;
      const oldStats = getHeroStats(hero);
      const oldHpRatio = hero.hp / Math.max(1, oldStats.hp);
      const oldMpRatio = hero.mp / Math.max(1, oldStats.mp);
      const replaced = hero.equipment[equipment.slot];
      hero.equipment[equipment.slot] = equipmentId;
      bag.splice(bagIndex, 1);
      if (replaced) bag.push(replaced);
      const newStats = getHeroStats(hero);
      hero.hp = Math.max(hero.hp > 0 ? 1 : 0, Math.min(newStats.hp, Math.round(newStats.hp * oldHpRatio)));
      hero.mp = Math.max(0, Math.min(newStats.mp, Math.round(newStats.mp * oldMpRatio)));
      return { ...current, heroes, equipmentBag: bag, notices: [`${getHeroDefinition(heroId).name} equipped ${equipment.name}.`] };
    });
  }

  function buyStock(id: string, type: "item" | "equipment") {
    setState((current) => {
      const price = type === "item" ? ITEMS[id].price : EQUIPMENT[id].price;
      if (current.gold < price) return { ...current, notices: [`You need ${price - current.gold} more marks.`] };
      if (type === "item") return { ...current, gold: current.gold - price, inventory: { ...current.inventory, [id]: (current.inventory[id] ?? 0) + 1 }, notices: [`Bought ${ITEMS[id].name}.`] };
      return { ...current, gold: current.gold - price, equipmentBag: [...current.equipmentBag, id], notices: [`Bought ${EQUIPMENT[id].name}.`] };
    });
  }

  function returnAfterDefeat() {
    setState((current) => {
      const map = MAPS[current.mapId];
      return { ...current, mode: "explore", heroes: restoreParty(current.heroes), x: map.spawn.x, y: map.spawn.y, battle: undefined, notices: ["The road remembers the party at its last safe entrance."] };
    });
  }

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const confirm = key === "enter" || key === "z" || key === " ";
      const cancel = key === "escape" || key === "x";
      const interactiveElement = event.target instanceof HTMLElement && ["BUTTON", "A", "INPUT", "SELECT"].includes(event.target.tagName);
      if (interactiveElement && (key === "enter" || key === " ")) return;
      if (event.repeat && (confirm || cancel)) return;

      if (state.mode === "dialogue" && confirm) {
        event.preventDefault();
        advanceDialogue();
        return;
      }
      if (state.mode === "choice") {
        if (key === "arrowup" || key === "w" || key === "arrowdown" || key === "s") {
          event.preventDefault();
          const delta = key === "arrowup" || key === "w" ? -1 : 1;
          setState((current) => current.choice ? { ...current, choice: { ...current.choice, selected: (current.choice.selected + delta + current.choice.options.length) % current.choice.options.length } } : current);
        } else if (confirm) {
          event.preventDefault();
          chooseSideQuest();
        }
        return;
      }
      if (state.mode === "explore") {
        if (key === "arrowup" || key === "w") { event.preventDefault(); tryMove(0, -1, "up"); }
        else if (key === "arrowdown" || key === "s") { event.preventDefault(); tryMove(0, 1, "down"); }
        else if (key === "arrowleft" || key === "a") { event.preventDefault(); tryMove(-1, 0, "left"); }
        else if (key === "arrowright" || key === "d") { event.preventDefault(); tryMove(1, 0, "right"); }
        else if (confirm) { event.preventDefault(); interact(); }
        else if (cancel || key === "m") { event.preventDefault(); setState((current) => ({ ...current, mode: "menu", menuTab: "party", notices: [] })); }
        return;
      }
      if (state.mode === "battle") {
        if (key === "arrowup" || key === "w") { event.preventDefault(); moveBattleSelection(-1); }
        else if (key === "arrowdown" || key === "s") { event.preventDefault(); moveBattleSelection(1); }
        else if (confirm) { event.preventDefault(); confirmBattleSelection(); }
        else if (cancel) { event.preventDefault(); battleBack(); }
        return;
      }
      if (state.mode === "menu") {
        if (cancel || key === "m") { event.preventDefault(); setState((current) => ({ ...current, mode: "explore", notices: [] })); }
        else if (key === "arrowleft" || key === "a" || key === "arrowright" || key === "d") {
          event.preventDefault();
          const direction = key === "arrowleft" || key === "a" ? -1 : 1;
          setState((current) => {
            const index = MENU_TABS.indexOf(current.menuTab);
            return { ...current, menuTab: MENU_TABS[(index + direction + MENU_TABS.length) % MENU_TABS.length] };
          });
        } else if (key === "arrowup" || key === "w" || key === "arrowdown" || key === "s") {
          event.preventDefault();
          const direction = key === "arrowup" || key === "w" ? -1 : 1;
          selectHero(state.selectedHero + direction);
        }
        return;
      }
      if (state.mode === "shop" && cancel) {
        event.preventDefault();
        setState((current) => ({ ...current, mode: "explore", shopId: undefined, notices: [] }));
      }
      if (state.mode === "title" && confirm && !interactiveElement && !titleHelp) {
        event.preventDefault();
        if (hasSave) loadSave(); else startNewGame();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  useEffect(() => {
    if (arrowsThatNeedFocus(state.mode)) shellRef.current?.focus();
  }, [state.mode]);

  function arrowsThatNeedFocus(mode: GameState["mode"]) {
    return ["explore", "dialogue", "battle", "choice"].includes(mode);
  }

  function tileClass(tile: string) {
    return ({ "#": "wall", "T": "tree", "~": "water", "^": "mountain", ".": "ground", "=": "road", ",": "soil", ":": "sand", "+": "bridge", "*": "star" } as Record<string, string>)[tile] ?? "ground";
  }

  function renderTitle() {
    return (
      <main className="title-screen">
        <div className="title-stars" aria-hidden="true" />
        <div className="ashen-bell" aria-hidden="true"><span /><i /></div>
        <section className="title-card" aria-labelledby="game-title">
          <p className="eyebrow">AN ORIGINAL PIXEL-ART PARTY JRPG</p>
          <h1 id="game-title"><span>{GAME_TITLE}</span><small>{GAME_SUBTITLE}</small></h1>
          <p className="title-copy">Four chosen names. Six forgotten callings. One bell built to make loss impossible.</p>
          <div className="title-actions">
            <button className="primary-button" onClick={startNewGame}>New journey</button>
            <button onClick={loadSave} disabled={!hasSave}>Continue</button>
            <button onClick={() => setTitleHelp((shown) => !shown)}>Controls & campaign</button>
          </div>
          {titleHelp && (
            <div className="title-help">
              <p><b>Move</b> Arrow keys / WASD · <b>Confirm & interact</b> Z / Enter · <b>Cancel</b> X / Esc · <b>Menu</b> M</p>
              <p>A complete 45–60 minute campaign with four regions, three dungeons, job progression, shops, treasure, a consequential side quest, and a three-phase finale. Save from the menu, inns, or the Last Quiet.</p>
            </div>
          )}
          <div className="title-meta"><span>LOCAL SAVE</span><span>KEYBOARD + TOUCH</span><span>v1.0</span></div>
        </section>
        {state.notices.length > 0 && <p className="title-notice" role="status">{state.notices[0]}</p>}
      </main>
    );
  }

  function renderPartyHud(compact = false) {
    return (
      <section className={`party-hud ${compact ? "compact" : ""}`} aria-label="Party status">
        {state.heroes.map((hero) => {
          const { definition, stats, job } = heroDisplay(hero);
          return (
            <div className={`hud-hero ${hero.hp <= 0 ? "ko" : ""}`} key={hero.id}>
              <PixelPerson color={definition.color} accent={definition.accent} small />
              <div className="hud-hero-copy">
                <div className="hud-name"><b>{definition.name}</b><span style={{ color: job.color }}>{job.icon} {job.name} R{hero.jobRanks[hero.jobId]}</span></div>
                <VitalBar value={hero.hp} max={stats.hp} kind="hp" />
                <div className="vital-copy"><span>HP {hero.hp}/{stats.hp}</span><span>MP {hero.mp}/{stats.mp}</span></div>
                {Object.keys(hero.statuses).length > 0 && <div className="status-row">{Object.keys(hero.statuses).map((status) => <span key={status}>{statusLabel(status as StatusId)}</span>)}</div>}
              </div>
            </div>
          );
        })}
      </section>
    );
  }

  function renderMap() {
    const map = MAPS[state.mapId];
    const width = map.rows[0].length;
    return (
      <div className="world-layout">
        <section className="map-column">
          <div className="location-banner"><span>REGION {map.regionNumber}</span><b>{map.name}</b><small>{map.region}</small></div>
          <div className={`tile-map theme-${map.theme}`} style={{ gridTemplateColumns: `repeat(${width}, 1fr)` }} role="img" aria-label={`${map.name}, a tile-based ${map.kind} map. Party at column ${state.x + 1}, row ${state.y + 1}.`}>
            {map.rows.flatMap((row, y) => [...row].map((tile, x) => {
              const npc = map.npcs.find((entry) => entry.x === x && entry.y === y);
              const chest = map.chests.find((entry) => entry.x === x && entry.y === y);
              const exit = map.exits.find((entry) => entry.x === x && entry.y === y);
              const event = map.events.find((entry) => entry.x === x && entry.y === y && !state.completedEvents.includes(entry.id) && allRequirementsMet(state.flags, entry.requires));
              const player = state.x === x && state.y === y;
              return (
                <span className={`tile tile-${tileClass(tile)}`} key={`${x}-${y}`}>
                  <i className="tile-detail" />
                  {exit && <span className="exit-mark" title={exit.label}>⌁</span>}
                  {event?.bossId && <span className={`event-mark ${event.bossId === "final" ? "final" : ""}`}>{event.bossId === "final" ? "✹" : "!"}</span>}
                  {event && !event.bossId && event.trigger === "interact" && <span className="interact-mark" title="Inspect">◇</span>}
                  {chest && <span className={`chest ${state.openedChests.includes(chest.id) ? "open" : ""}`} aria-hidden="true"><i /></span>}
                  {npc && <PixelPerson color={npc.color} accent="#f4d7b2" small />}
                  {player && <PixelPerson color={HEROES[0].color} accent={HEROES[0].accent} facing={state.facing} small />}
                </span>
              );
            }))}
          </div>
          <div className="touch-controls" aria-label="Touch controls">
            <div className="dpad">
              <button aria-label="Move up" onClick={() => tryMove(0, -1, "up")}>▲</button>
              <button aria-label="Move left" onClick={() => tryMove(-1, 0, "left")}>◀</button>
              <button aria-label="Move down" onClick={() => tryMove(0, 1, "down")}>▼</button>
              <button aria-label="Move right" onClick={() => tryMove(1, 0, "right")}>▶</button>
            </div>
            <div className="action-pad"><button className="round-action" onClick={interact}>Z<small>ACT</small></button><button className="round-action muted" onClick={() => setState((current) => ({ ...current, mode: "menu", menuTab: "party" }))}>M<small>MENU</small></button></div>
          </div>
        </section>
        <aside className="explore-sidebar">
          <div className="objective-card"><span>CURRENT THREAD</span><p>{objectiveFor(state)}</p><small>{map.objectiveHint}</small></div>
          {renderPartyHud()}
          <div className="resource-strip"><span><b>{state.gold}</b> marks</span><span><b>{formatTime(state.playSeconds)}</b> journey</span></div>
          <div className="controls-card"><b>KEYS</b><span>WASD / arrows · move</span><span>Z / Enter · interact</span><span>M / Esc · party menu</span></div>
        </aside>
      </div>
    );
  }

  function renderDialogue() {
    const dialogue = state.dialogue!;
    const line = dialogue.lines[dialogue.index];
    const scene = dialogue.cutsceneId ? CUTSCENES[dialogue.cutsceneId] : undefined;
    return (
      <div className="overlay dialogue-overlay">
        {scene?.title && dialogue.index === 0 && <div className="act-card"><span>{scene.title.split("·")[0]}</span><b>{scene.title.split("·")[1]}</b></div>}
        <button className="dialogue-box" onClick={advanceDialogue} aria-live="polite">
          <Portrait id={line.portrait} />
          <span className="dialogue-copy"><b>{line.speaker}</b><p>{line.text}</p><small>Z / ENTER <i>◆</i></small></span>
          <span className="dialogue-progress">{dialogue.index + 1}/{dialogue.lines.length}</span>
        </button>
      </div>
    );
  }

  function renderEnemy(enemy: EnemyState, index: number) {
    const definition = ENEMIES[enemy.enemyId];
    const hpPercent = Math.max(0, (enemy.hp / definition.hp) * 100);
    return (
      <div className={`battle-enemy ${enemy.hp <= 0 ? "defeated" : ""}`} key={enemy.uid} style={{ "--enemy": definition.color, "--enemy-accent": definition.accent, "--enemy-delay": `${index * 0.08}s` } as React.CSSProperties}>
        <div className="enemy-shadow" />
        <div className="enemy-sprite"><i /><b>{definition.glyph}</b><span /></div>
        <strong>{definition.name}</strong>
        <div className="enemy-hp"><span style={{ width: `${hpPercent}%` }} /></div>
        <small>{Math.max(0, enemy.hp)} / {definition.hp} HP</small>
        <div className="enemy-statuses">{Object.keys(enemy.statuses).map((status) => <em key={status}>{statusLabel(status as StatusId)}</em>)}</div>
      </div>
    );
  }

  function renderBattleCommands() {
    const battle = state.battle!;
    const actor = activeBattleHero(state)!;
    const selected = battle.selected;
    const button = (label: string, sub: string, index: number, onClick: () => void, disabled = false) => (
      <button className={selected === index ? "selected" : ""} onClick={onClick} disabled={disabled} key={`${label}-${index}`}><b>{label}</b><small>{sub}</small></button>
    );
    if (battle.menu === "root") {
      return <div className="command-grid">{[
        button("ATTACK", "Weapon strike", 0, () => battleRootChoice(0)),
        button("ARTS", `${getJob(actor.jobId).name} skills`, 1, () => battleRootChoice(1)),
        button("ITEMS", "Use supplies", 2, () => battleRootChoice(2)),
        button("GUARD", "Half harm · +3 MP", 3, () => battleRootChoice(3)),
        button("FLEE", battle.bossId ? "The way is sealed" : "Return to the road", 4, () => battleRootChoice(4), Boolean(battle.bossId)),
      ]}</div>;
    }
    if (battle.menu === "ability") {
      const abilities = getKnownAbilities(actor);
      return <div className="command-list"><div className="command-title"><b>JOB ARTS</b><button onClick={battleBack}>× BACK</button></div>{abilities.map((ability, index) => button(ability.name, `${ability.cost} MP · ${ability.description}`, index, () => battleAbilityChoice(ability.id), actor.mp < ability.cost))}</div>;
    }
    if (battle.menu === "item") {
      const ids = Object.keys(state.inventory).filter((id) => (state.inventory[id] ?? 0) > 0 && ITEMS[id]);
      return <div className="command-list"><div className="command-title"><b>ITEMS</b><button onClick={battleBack}>× BACK</button></div>{ids.length ? ids.map((id, index) => button(ITEMS[id].name, `×${state.inventory[id]} · ${ITEMS[id].description}`, index, () => battleItemChoice(id))) : <p className="empty-copy">No usable items.</p>}</div>;
    }
    const targets = battleTargetChoices(state);
    return <div className="command-list"><div className="command-title"><b>CHOOSE TARGET</b><button onClick={battleBack}>× BACK</button></div>{targets.length ? targets.map((target, index) => button(target.label, "Confirm target", index, () => battleTargetChoice(target.id))) : <p className="empty-copy">No valid target. Choose another action.</p>}</div>;
  }

  function renderBattle() {
    const battle = state.battle!;
    const actor = activeBattleHero(state)!;
    return (
      <div className={`battle-screen theme-${MAPS[state.mapId].theme}`}>
        <header className="battle-header"><span>{battle.bossId ? "FATE ENCOUNTER" : "ROAD ENCOUNTER"}</span><b>ROUND {battle.round}</b>{battle.phase && <em>FINAL PHASE {battle.phase}/3</em>}</header>
        <div className="battle-stage">
          <div className="battle-sky"><i /><i /><i /></div>
          <div className="enemy-line">{battle.enemies.map(renderEnemy)}</div>
          <div className="party-line">{state.heroes.map((hero) => {
            const display = heroDisplay(hero);
            return <div className={`battle-hero ${actor.id === hero.id ? "active" : ""} ${hero.hp <= 0 ? "ko" : ""}`} key={hero.id}><PixelPerson color={display.definition.color} accent={display.definition.accent} /><span>{display.definition.name}</span></div>;
          })}</div>
        </div>
        <div className="battle-interface">
          <div className="battle-party-panel">{renderPartyHud(true)}</div>
          <div className="battle-command-panel"><div className="turn-label"><span>NOW ACTING</span><b style={{ color: getJob(actor.jobId).color }}>{getHeroDefinition(actor.id).name} · {getJob(actor.jobId).name}</b></div>{renderBattleCommands()}</div>
          <div className="battle-log" aria-live="polite"><b>BATTLE LOG</b>{battle.log.slice(-6).map((line, index) => <p key={`${line}-${index}`}>{line}</p>)}</div>
        </div>
      </div>
    );
  }

  function renderHeroSelector() {
    return (
      <div className="hero-selector" aria-label="Choose party member">
        {state.heroes.map((hero, index) => {
          const display = heroDisplay(hero);
          return <button className={state.selectedHero === index ? "selected" : ""} onClick={() => selectHero(index)} key={hero.id}><PixelPerson color={display.definition.color} accent={display.definition.accent} small /><span><b>{display.definition.name}</b><small>{display.job.name} · Lv {hero.level}</small></span></button>;
        })}
      </div>
    );
  }

  function renderMenuPanel() {
    const hero = state.heroes[state.selectedHero];
    const display = heroDisplay(hero);
    if (state.menuTab === "party") {
      return (
        <div className="party-sheet">
          <div className="character-card" style={{ "--character": display.definition.color } as React.CSSProperties}>
            <Portrait id={hero.id} />
            <div><span>{display.definition.epithet}</span><h3>{display.definition.name}</h3><p>{display.definition.bio}</p></div>
          </div>
          <div className="stat-grid">{Object.entries(display.stats).map(([name, value]) => <div key={name}><span>{name.toUpperCase()}</span><b>{value}</b></div>)}</div>
          <div className="current-kit"><div><span>CURRENT JOB</span><b style={{ color: display.job.color }}>{display.job.icon} {display.job.name} · Rank {hero.jobRanks[hero.jobId]}</b><small>{display.job.description}</small></div><div><span>NEXT LEVEL</span><b>{hero.xp} total XP</b><small>Job progress: {hero.jobJp[hero.jobId] ?? 0} JP</small></div></div>
        </div>
      );
    }
    if (state.menuTab === "jobs") {
      return (
        <div className="jobs-panel">
          {!state.flags.jobs_unlocked && <p className="locked-message">The Hush Vault&apos;s Dawn Shard awakens the six callings.</p>}
          <div className="job-grid">{JOBS.map((job) => {
            const rank = hero.jobRanks[job.id] ?? 1;
            return <button disabled={!state.flags.jobs_unlocked} className={hero.jobId === job.id ? "equipped" : ""} style={{ "--job": job.color } as React.CSSProperties} key={job.id} onClick={() => changeJob(hero.id, job.id)}><span className="job-icon">{job.icon}</span><b>{job.name}</b><small>Rank {rank} · {job.description}</small><div className="ability-mini-list">{job.abilityIds.map((id) => <span className={ABILITIES[id].rank <= rank ? "learned" : ""} key={id}>{ABILITIES[id].rank <= rank ? "◆" : "◇"} {ABILITIES[id].name} <em>R{ABILITIES[id].rank}</em></span>)}</div></button>;
          })}</div>
          <p className="menu-footnote">Each hero keeps separate JP and ranks for every job. Rank thresholds are 2, 5, and 9 JP.</p>
        </div>
      );
    }
    if (state.menuTab === "items") {
      const ids = Object.keys(ITEMS).filter((id) => (state.inventory[id] ?? 0) > 0);
      return <div className="inventory-list">{ids.length ? ids.map((id) => <article key={id}><div><b>{ITEMS[id].name}</b><span>×{state.inventory[id]}</span><p>{ITEMS[id].description}</p></div><div className="use-row">{state.heroes.map((target) => <button key={target.id} onClick={() => applyItemOutside(id, target.id)}>Use on {getHeroDefinition(target.id).name}</button>)}</div></article>) : <p className="empty-copy">The supply satchel is empty.</p>}</div>;
    }
    if (state.menuTab === "equipment") {
      const equipped = Object.entries(hero.equipment) as ["weapon" | "armor" | "charm", string | undefined][];
      return (
        <div className="equipment-panel">
          <div className="equipped-slots"><h3>{display.definition.name}&apos;s equipment</h3>{equipped.map(([slot, id]) => <div key={slot}><span>{slot.toUpperCase()}</span><b>{id ? EQUIPMENT[id].name : "— Empty —"}</b><small>{id ? EQUIPMENT[id].description : "Choose a matching item from the travel bag."}</small></div>)}</div>
          <div className="equipment-bag"><h3>Travel bag · {state.equipmentBag.length}</h3>{state.equipmentBag.length ? state.equipmentBag.map((id, index) => { const item = EQUIPMENT[id]; return <button key={`${id}-${index}`} onClick={() => equipItem(hero.id, id)}><span>{item.slot.toUpperCase()}</span><b>{item.name}</b><small>{item.description} · {Object.entries(item.mods).map(([stat, value]) => `${stat.toUpperCase()} +${value}`).join(" · ")}</small></button>; }) : <p className="empty-copy">Open treasure chests or visit a shop to find equipment.</p>}</div>
        </div>
      );
    }
    if (state.menuTab === "journal") {
      return <div className="journal-panel"><div className="objective-large"><span>ACTIVE OBJECTIVE</span><b>{objectiveFor(state)}</b></div>{state.storyLog.map((entry, index) => <article key={`${entry.title}-${index}`}><span>ACT {entry.act}</span><div><b>{entry.title}</b><p>{entry.text}</p></div></article>)}</div>;
    }
    if (state.menuTab === "bestiary") {
      const ids = [...REGULAR_ENEMY_IDS, ...BOSS_IDS, ...FINAL_PHASE_IDS];
      return <div className="bestiary-grid">{ids.map((id) => { const enemy = ENEMIES[id]; const seen = (state.defeatedEnemies[id] ?? 0) > 0; return <article className={seen ? "seen" : "unknown"} key={id}><div className="bestiary-glyph" style={{ color: seen ? enemy.accent : undefined }}>{seen ? enemy.glyph : "?"}</div><div><span>{enemy.boss ? enemy.family.toUpperCase() : `LV ${enemy.level} · ${enemy.family.toUpperCase()}`}</span><b>{seen ? enemy.name : "Unrecorded foe"}</b><p>{seen ? enemy.lore : "Meet and defeat this foe on the road to restore its record."}</p>{seen && <small>Weak: {enemy.weaknesses.join(", ")} · Resist: {enemy.resists.join(", ") || "none"} · Defeated {state.defeatedEnemies[id]}</small>}</div></article>; })}</div>;
    }
    return (
      <div className="system-panel">
        <section><h3>Save & load</h3><p>Saves stay in this browser. Stable exploration and menu states are stored; battles and cutscenes cannot be duplicated.</p><div className="system-actions"><button className="primary-button" onClick={() => persist(state)}>Save journey</button><button onClick={loadSave} disabled={!hasSave}>Load last save</button><button onClick={() => setState(titleState)}>Return to title</button></div></section>
        <section><h3>Keyboard</h3><div className="key-grid"><span><kbd>WASD</kbd> / <kbd>ARROWS</kbd> Move & select</span><span><kbd>Z</kbd> / <kbd>ENTER</kbd> Confirm & interact</span><span><kbd>X</kbd> / <kbd>ESC</kbd> Cancel</span><span><kbd>M</kbd> Party menu</span><span><kbd>TAB</kbd> Focus menu buttons</span></div></section>
        <section><h3>Campaign ledger</h3><div className="ledger"><span><b>4</b> heroes</span><span><b>{JOBS.length}</b> jobs</span><span><b>{Object.values(ABILITIES).filter((ability) => ability.job !== "enemy").length}</b> job arts</span><span><b>{REGULAR_ENEMY_IDS.length}</b> road foes</span><span><b>{BOSS_IDS.length}</b> bosses</span><span><b>3</b> final phases</span><span><b>{new Set(Object.values(MAPS).map((map) => map.region)).size}</b> regions</span><span><b>{Object.values(MAPS).filter((map) => map.kind === "dungeon").length}</b> dungeons</span></div></section>
      </div>
    );
  }

  function renderMenu() {
    return (
      <div className="overlay menu-overlay">
        <section className="game-menu" aria-label="Party menu">
          <header><div><span>PARTY LEDGER</span><h2>{GAME_TITLE}</h2></div><div className="menu-resources"><b>{state.gold} marks</b><span>{formatTime(state.playSeconds)}</span><button onClick={() => setState((current) => ({ ...current, mode: "explore", notices: [] }))}>× CLOSE</button></div></header>
          <nav>{MENU_TABS.map((tab) => <button key={tab} className={state.menuTab === tab ? "active" : ""} onClick={() => setState((current) => ({ ...current, menuTab: tab }))}>{tab}</button>)}</nav>
          {!["journal", "bestiary", "system"].includes(state.menuTab) && renderHeroSelector()}
          <div className="menu-content">{renderMenuPanel()}</div>
          <footer><span>← → CHANGE TAB</span><span>↑ ↓ CHANGE HERO</span><span>ESC / M CLOSE</span></footer>
        </section>
      </div>
    );
  }

  function renderShop() {
    const shop = SHOPS.find((entry) => entry.id === state.shopId)!;
    return (
      <div className="overlay shop-overlay">
        <section className="shop-panel" aria-label={shop.name}>
          <header><div><span>PROVISIONS</span><h2>{shop.name}</h2></div><div><b>{state.gold} marks</b><button onClick={() => setState((current) => ({ ...current, mode: "explore", shopId: undefined, notices: [] }))}>× LEAVE</button></div></header>
          <div className="shop-stock">{shop.stock.map(({ id, type }) => { const stock = type === "item" ? ITEMS[id] : EQUIPMENT[id]; return <article key={`${type}-${id}`}><span>{type}</span><div><b>{stock.name}</b><p>{stock.description}</p>{type === "equipment" && <small>{Object.entries((stock as typeof EQUIPMENT[string]).mods).map(([stat, value]) => `${stat.toUpperCase()} +${value}`).join(" · ")}</small>}</div><button onClick={() => buyStock(id, type)} disabled={state.gold < stock.price}>{stock.price} M</button></article>; })}</div>
          <p className="shop-tip">Equipment enters the travel bag. Open PARTY MENU → EQUIPMENT to wear it.</p>
        </section>
      </div>
    );
  }

  function renderChoice() {
    const choice = state.choice!;
    return (
      <div className="overlay choice-overlay">
        <section className="choice-panel"><span>CONSEQUENTIAL SIDE QUEST</span><h2>{choice.title}</h2><p>{choice.prompt}</p><div>{choice.options.map((option, index) => <button className={choice.selected === index ? "selected" : ""} key={option.id} onMouseEnter={() => setState((current) => current.choice ? { ...current, choice: { ...current.choice, selected: index } } : current)} onClick={() => chooseSideQuest(option.id)}><b>{option.label}</b><small>{option.description}</small></button>)}</div><em>This choice is permanent in the current save.</em></section>
      </div>
    );
  }

  function renderGameOver() {
    return (
      <div className="gameover-screen"><div className="broken-name" aria-hidden="true">◇</div><span>THE ROAD GOES QUIET</span><h2>Your names have not ended here.</h2><p>Return to the current area&apos;s safe entrance with the party restored, or load the last browser save.</p><div><button className="primary-button" onClick={returnAfterDefeat}>Return to safety</button><button onClick={loadSave} disabled={!hasSave}>Load save</button><button onClick={() => setState(titleState)}>Title screen</button></div></div>
    );
  }

  function renderEnding() {
    const outcome = state.flags.sidequest_choice === "saved" ? "Cinderford's bell still rings." : state.flags.sidequest_choice === "blade" ? "Cinderford rises again on the ridge." : "Cinderford rebuilds after the flood.";
    return (
      <main className="ending-screen">
        <div className="dawn-rays" aria-hidden="true" />
        <section><span>CAMPAIGN COMPLETE</span><h1>AN ORDINARY DAWN</h1><p>{outcome} Talan rewrites the Warden oath. Mira opens the song to refusal. Quill signs the order they once carried. Senna begins with a blank page.</p><blockquote>“Third bell wakes whatever we choose next.”</blockquote><div className="ending-stats"><span><b>{formatTime(state.playSeconds)}</b> journey time</span><span><b>{Object.keys(state.defeatedEnemies).length}</b> foes recorded</span><span><b>{state.openedChests.length}</b> treasures opened</span><span><b>{state.storyLog.length}</b> story chapters</span></div><div className="credits"><p>Story, world, characters, systems, and procedural pixel artwork created for <i>{GAME_TITLE}: {GAME_SUBTITLE}</i>.</p><p>Thank you for carrying these names to dawn.</p></div><div className="ending-actions"><button className="primary-button" onClick={startNewGame}>Begin again</button><button onClick={() => setState(titleState)}>Title screen</button></div></section>
      </main>
    );
  }

  if (state.mode === "title") return renderTitle();
  if (state.mode === "ending") return renderEnding();

  return (
    <main className="game-shell" ref={shellRef} tabIndex={-1} aria-label="Bellwake game">
      {state.mode === "battle" ? renderBattle() : state.mode === "gameover" ? renderGameOver() : renderMap()}
      {state.mode === "dialogue" && renderDialogue()}
      {state.mode === "menu" && renderMenu()}
      {state.mode === "shop" && renderShop()}
      {state.mode === "choice" && renderChoice()}
      {state.notices.length > 0 && !["dialogue", "choice", "gameover"].includes(state.mode) && <div className="toast-stack" aria-live="polite">{state.notices.slice(0, 3).map((notice, index) => <div key={`${notice}-${index}`}>{notice}</div>)}</div>}
    </main>
  );
}
