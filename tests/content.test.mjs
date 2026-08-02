import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";
import { createServer } from "vite";

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
after(async () => server.close());

const data = await server.ssrLoadModule("/app/game/data.ts");
const world = await server.ssrLoadModule("/app/game/world.ts");
const engine = await server.ssrLoadModule("/app/game/engine.ts");

test("content ledger meets the complete-campaign requirements", () => {
  assert.equal(data.HEROES.length, 4);
  assert.ok(data.JOBS.length >= 6);
  const jobArts = Object.values(data.ABILITIES).filter((ability) => ability.job !== "enemy");
  assert.ok(jobArts.length >= 24);
  assert.ok(data.JOBS.every((job) => job.abilityIds.length >= 4));
  assert.ok(data.REGULAR_ENEMY_IDS.length >= 20);
  assert.equal(data.BOSS_IDS.length, 4);
  assert.ok(data.FINAL_PHASE_IDS.length >= 3);
  assert.ok(new Set(Object.values(data.MAPS).map((map) => map.region)).size >= 4);
  assert.ok(Object.values(data.MAPS).filter((map) => map.kind === "dungeon").length >= 3);
});

test("all content cross-references are valid and placed on maps", () => {
  const chestIds = new Set();
  const eventIds = new Set();
  const encountered = new Set();
  const bossEvents = new Set();
  for (const map of Object.values(data.MAPS)) {
    assert.ok(map.rows.length > 0, `${map.id} has rows`);
    const width = map.rows[0].length;
    assert.ok(map.rows.every((row) => row.length === width), `${map.id} has rectangular rows`);
    const onMap = ({ x, y }) => y >= 0 && y < map.rows.length && x >= 0 && x < width;
    for (const entity of [...map.exits, ...map.npcs, ...map.chests, ...map.events]) assert.ok(onMap(entity), `${map.id} entity is in bounds`);
    for (const exit of map.exits) assert.ok(data.MAPS[exit.to], `${map.id} exit ${exit.to} exists`);
    for (const npc of map.npcs) if (npc.shopId) assert.ok(data.SHOPS.some((shop) => shop.id === npc.shopId));
    for (const chest of map.chests) {
      assert.ok(!chestIds.has(chest.id), `chest ID ${chest.id} is unique`);
      chestIds.add(chest.id);
      assert.ok(chest.equipment ? data.EQUIPMENT[chest.itemId] : data.ITEMS[chest.itemId], `${chest.id} reward exists`);
    }
    for (const event of map.events) {
      assert.ok(!eventIds.has(event.id), `event ID ${event.id} is unique`);
      eventIds.add(event.id);
      if (event.cutsceneId) assert.ok(data.CUTSCENES[event.cutsceneId], `${event.id} cutscene exists`);
      if (event.afterCutsceneId) assert.ok(data.CUTSCENES[event.afterCutsceneId], `${event.id} aftermath exists`);
      if (event.bossId && event.bossId !== "final") {
        assert.ok(data.ENEMIES[event.bossId]?.boss, `${event.bossId} exists as boss`);
        bossEvents.add(event.bossId);
      }
    }
    for (const group of map.encounterPool ?? []) for (const id of group) {
      assert.ok(data.ENEMIES[id], `${map.id} encounter ${id} exists`);
      encountered.add(id);
    }
  }
  assert.deepEqual(new Set(data.BOSS_IDS), bossEvents);
  assert.ok(data.REGULAR_ENEMY_IDS.every((id) => encountered.has(id)), "every regular enemy is reachable in an encounter pool");
});

test("every spawn, exit, event, NPC, and treasure is reachable on its tile map", () => {
  for (const map of Object.values(data.MAPS)) {
    const width = map.rows[0].length;
    const key = (x, y) => `${x},${y}`;
    const passable = (x, y) => y >= 0 && y < map.rows.length && x >= 0 && x < width && world.WALKABLE_TILES.has(map.rows[y][x]);
    assert.ok(passable(map.spawn.x, map.spawn.y), `${map.id} spawn is walkable`);
    const seen = new Set([key(map.spawn.x, map.spawn.y)]);
    const queue = [[map.spawn.x, map.spawn.y]];
    while (queue.length) {
      const [x, y] = queue.shift();
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (passable(nx, ny) && !seen.has(key(nx, ny))) { seen.add(key(nx, ny)); queue.push([nx, ny]); }
      }
    }
    const reachableOrAdjacent = ({ x, y }) => seen.has(key(x, y)) || [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].some(([nx, ny]) => seen.has(key(nx, ny)));
    for (const exit of map.exits) assert.ok(seen.has(key(exit.x, exit.y)), `${map.id} exit ${exit.label} is reachable`);
    for (const event of map.events) assert.ok(event.trigger === "step" ? seen.has(key(event.x, event.y)) : reachableOrAdjacent(event), `${map.id} event ${event.id} is reachable`);
    for (const npc of map.npcs) assert.ok(reachableOrAdjacent(npc), `${map.id} NPC ${npc.id} is reachable`);
    for (const chest of map.chests) assert.ok(reachableOrAdjacent(chest), `${map.id} chest ${chest.id} is reachable`);
  }
});

test("main campaign gates resolve monotonically without the optional side quest", () => {
  const flags = { briefed: true };
  const reachableMaps = new Set(["lumenhollow"]);
  const completedEvents = new Set();
  let changed = true;
  let passes = 0;
  const meets = (requirement) => !requirement || flags[requirement.flag] === (requirement.equals ?? true);
  while (changed && passes++ < 50) {
    changed = false;
    for (const mapId of [...reachableMaps]) {
      const map = data.MAPS[mapId];
      for (const exit of map.exits) if (meets(exit.requires) && !reachableMaps.has(exit.to)) { reachableMaps.add(exit.to); changed = true; }
      for (const event of map.events) {
        if (completedEvents.has(event.id) || !(event.requires ?? []).every(meets)) continue;
        completedEvents.add(event.id);
        for (const [flag, value] of Object.entries(event.setFlags ?? {})) if (flags[flag] !== value) { flags[flag] = value; changed = true; }
      }
    }
  }
  assert.equal(reachableMaps.size, Object.keys(data.MAPS).length);
  for (const flag of ["boss1_done", "boss2_done", "reconciled", "boss3_done", "star_camp_seen", "final_resolve", "boss4_done", "final_done"]) assert.equal(flags[flag], true, `${flag} is reachable`);
  assert.equal(flags.sidequest_choice, undefined, "optional branch never gates the main route");
});

test("jobs, abilities, enemies, shops, and final phases have complete implementations", () => {
  for (const job of data.JOBS) for (const id of job.abilityIds) {
    const ability = data.ABILITIES[id];
    assert.ok(ability);
    assert.equal(ability.job, job.id);
    assert.ok(ability.description.length > 12);
    assert.ok(ability.rank >= 1 && ability.rank <= 4);
  }
  for (const enemy of Object.values(data.ENEMIES)) {
    assert.ok(enemy.hp > 0 && enemy.atk > 0 && enemy.def > 0);
    assert.ok(enemy.abilityIds.every((id) => data.ABILITIES[id]), `${enemy.id} abilities exist`);
  }
  for (const shop of data.SHOPS) for (const stock of shop.stock) assert.ok(stock.type === "item" ? data.ITEMS[stock.id] : data.EQUIPMENT[stock.id]);
  assert.deepEqual(data.FINAL_PHASE_IDS.map((id) => data.ENEMIES[id].phase), [1, 2, 3]);
});

test("new game, saves, and both side-quest outcomes retain a valid campaign state", () => {
  const fresh = engine.newGameState();
  assert.equal(fresh.heroes.length, 4);
  assert.equal(fresh.dialogue.cutsceneId, "opening");
  assert.ok(engine.isSaveState({ ...fresh, mode: "explore", dialogue: undefined }));
  const savedBranch = { ...fresh, mode: "explore", dialogue: undefined, flags: { ...fresh.flags, sidequest_choice: "saved", final_done: true } };
  const bladeBranch = { ...fresh, mode: "explore", dialogue: undefined, flags: { ...fresh.flags, sidequest_choice: "blade", final_done: true } };
  assert.ok(engine.isSaveState(savedBranch));
  assert.ok(engine.isSaveState(bladeBranch));
  assert.notEqual(savedBranch.flags.sidequest_choice, bladeBranch.flags.sidequest_choice);
  const cleaned = engine.sanitizeLoadedState({ ...savedBranch, x: 0, equipmentBag: ["not_real"], inventory: { moss_tonic: 2, not_real: 99 } });
  assert.equal(cleaned.x, 0, "valid edge coordinates survive loading");
  assert.deepEqual(cleaned.equipmentBag, []);
  assert.deepEqual(cleaned.inventory, { moss_tonic: 2 });
});

test("story has three acts, foreshadowing, reversal, conflict, choice, and resolved endings", async () => {
  const storyText = Object.values(data.CUTSCENES).flatMap((scene) => scene.lines.map((line) => line.text)).join(" ");
  for (const phrase of ["ACT I", "ACT II", "ACT III"]) assert.match(Object.values(data.CUTSCENES).map((scene) => scene.title ?? "").join(" "), new RegExp(phrase));
  assert.match(storyText, /living chime/i);
  assert.match(storyText, /never approaching|caused it/i);
  assert.match(storyText, /I am not Larkfall's grave/i);
  assert.match(storyText, /I was wrong/i);
  assert.ok(data.CUTSCENES.ending_saved.lines.length >= 10);
  assert.ok(data.CUTSCENES.ending_blade.lines.length >= 10);
  assert.ok(data.CUTSCENES.ending_none.lines.length >= 8);
  const sources = await Promise.all(["../app/game/data.ts", "../app/game/world.ts", "../app/game/BellwakeGame.tsx"].map((path) => readFile(new URL(path, import.meta.url), "utf8")));
  assert.doesNotMatch(sources.join("\n"), /\b(TODO|TBD|lorem ipsum|coming soon)\b/i);
});
