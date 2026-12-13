/** Trusted, pure game rules. No I/O, model SDK, wall clock or framework dependency. */
export const ENGINE_VERSION = "one-life/0.2.0";
export const FLOOR_NAMES = [
  "The Sunken Cells",
  "The Iron Gallery",
  "The Moss Crypt",
  "The Drowned Reliquary",
  "The Ossuary",
  "The Mirror Steps",
  "The Silver Archive",
  "The Prism Vault",
  "The Shattered Court",
  "The Glass Observatory",
  "The Cinder Road",
  "The Furnace",
  "The Ember Shrine",
  "The Ash Barracks",
  "The Regent's Pyre",
  "The Starless Stair",
  "The Hollow Choir",
  "The Black Reservoir",
  "The Last Watch",
  "The Final Gate",
];
export type Difficulty = "story" | "standard" | "veteran";
export const DIFFICULTIES = {
  story: { enemyHealth: 0.75, enemyAttack: 0.65, trap: 0.7, fountain: 1.5 },
  standard: { enemyHealth: 1, enemyAttack: 1, trap: 1, fountain: 1 },
  veteran: { enemyHealth: 1.4, enemyAttack: 1.65, trap: 1.5, fountain: 0.5 },
} as const;
export const BOSSES = [
  "Bone Warden",
  "Glass Seer",
  "Ash Regent",
  "The Last Gate",
];
export type Settings = {
  totalFloors: 5 | 10 | 15 | 20;
  difficulty: Difficulty;
};
export type Role =
  | "vanguard"
  | "ranger"
  | "arcanist"
  | "healer"
  | "rogue"
  | "sentinel";
export type Hero = {
  id: string;
  name: string;
  role: Role;
  fee: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  attack: number;
  armor: number;
  xp: number;
  level: number;
  gear: string[];
};
export type Enemy = {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  armor: number;
  intent: string;
  boss: boolean;
};
export type Room = {
  id: string;
  kind: "entry" | "battle" | "trap" | "treasure" | "shrine" | "stairs" | "boss";
  name: string;
  exits: string[];
  enemies: Enemy[];
  resolved: boolean;
  visited: boolean;
  loot: number;
};
export type State = {
  version: string;
  seed: string;
  totalFloors: Settings["totalFloors"];
  difficulty: Difficulty;
  clearedBosses: number[];
  townVisits: number[];
  turn: number;
  status: "town" | "dungeon" | "returned" | "complete" | "dead";
  gold: number;
  roster: Hero[];
  active: string[];
  recruited: string[];
  dead: string[];
  inventory: Record<string, number>;
  stock: Record<string, number>;
  floor: number;
  floorsCleared: number;
  room: string;
  rooms: Room[];
  acted: string[];
  guarding: string[];
  bossDefeated: boolean;
  bone: number;
  materialChoice: "none" | "sold" | "crafted";
  note: string;
};
export type Action = {
  type: string;
  actor?: string;
  target?: string;
  item?: string;
  room?: string;
  order?: string[];
  choice?: string;
};
export type Observation = ReturnType<typeof observe>;
export const ITEMS: Record<
  string,
  { price: number; slot?: string; description: string }
> = {
  blade: { price: 18, slot: "weapon", description: "+4 attack" },
  steelblade: { price: 40, slot: "weapon", description: "+8 attack" },
  runemail: { price: 40, slot: "armor", description: "+6 armor" },
  starblade: { price: 80, slot: "weapon", description: "+12 attack" },
  starmail: { price: 80, slot: "armor", description: "+9 armor" },
  mail: { price: 18, slot: "armor", description: "+3 armor" },
  potion: { price: 8, description: "Restore 24 HP" },
  ether: { price: 8, description: "Restore 8 mana" },
};
const clone = <T>(v: T): T => structuredClone(v);
export function stable(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => JSON.stringify(k) + ":" + stable(v))
        .join(",") +
      "}"
    );
  return JSON.stringify(value);
}
export function hash(text: string): number {
  let n = 2166136261;
  for (const c of text) {
    n ^= c.charCodeAt(0);
    n = Math.imul(n, 16777619);
  }
  return n >>> 0;
}
/** Independently derived, stable streams: adding a loot roll cannot move the floor/combat stream. */
export function stream(
  seed: string,
  domain: "floor" | "loot" | "combat",
  floor: number,
) {
  let n = hash(`${ENGINE_VERSION}|${seed}|${domain}|${floor}`);
  return () => {
    n += 0x6d2b79f5;
    let t = n;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function createState(
  seed: string,
  settings: Partial<Settings> = {},
): State {
  const totalFloors = settings.totalFloors ?? 5,
    difficulty = settings.difficulty ?? "standard";
  if (
    ![5, 10, 15, 20].includes(totalFloors) ||
    !Object.hasOwn(DIFFICULTIES, difficulty)
  )
    throw new Error("Invalid campaign settings");
  if (!seed || seed.length > 100)
    throw new Error("Seed must have 1–100 characters");
  const specs: [
    string,
    string,
    Role,
    number,
    number,
    number,
    number,
    number,
  ][] = [
    ["juno", "Juno", "vanguard", 14, 48, 0, 10, 3],
    ["vale", "Vale", "ranger", 14, 37, 4, 12, 1],
    ["orin", "Orin", "arcanist", 16, 32, 16, 9, 1],
    ["mira", "Mira", "healer", 16, 37, 20, 7, 2],
    ["kest", "Kest", "rogue", 12, 35, 8, 11, 1],
    ["bram", "Bram", "sentinel", 12, 45, 4, 9, 3],
  ];
  return {
    version: ENGINE_VERSION,
    seed,
    totalFloors,
    difficulty,
    clearedBosses: [],
    townVisits: [],
    turn: 0,
    status: "town",
    gold: 110,
    roster: specs.map(([id, name, role, fee, hp, mana, attack, armor]) => ({
      id,
      name,
      role,
      fee,
      hp,
      maxHp: hp,
      mana,
      maxMana: mana,
      attack,
      armor,
      xp: 0,
      level: 1,
      gear: [],
    })),
    active: [],
    recruited: [],
    dead: [],
    inventory: {
      blade: 0,
      mail: 0,
      potion: 0,
      ether: 0,
      steelblade: 0,
      runemail: 0,
      starblade: 0,
      starmail: 0,
    },
    stock: {
      blade: 2,
      mail: 2,
      potion: 4,
      ether: 2,
      steelblade: 0,
      runemail: 0,
      starblade: 0,
      starmail: 0,
    },
    floor: 0,
    floorsCleared: 0,
    room: "",
    rooms: [],
    acted: [],
    guarding: [],
    bossDefeated: false,
    bone: 0,
    materialChoice: "none",
    note: "Six adventurers. Four seats. One life. The starting purse is 110 gold.",
  };
}
export function generateFloor(
  seed: string,
  floor: number,
  difficulty: Difficulty = "standard",
): Room[] {
  if (!Number.isInteger(floor) || floor < 1 || floor > 20)
    throw new Error("Floor outside campaign");
  const tuning = DIFFICULTIES[difficulty],
    region = Math.floor((floor - 1) / 5);
  const bossFloor = floor % 5 === 0;
  const rng = stream(seed, "floor", floor),
    loot = stream(seed, "loot", floor);
  const kinds: Room["kind"][] = [
    "entry",
    "battle",
    "trap",
    "battle",
    "treasure",
    bossFloor ? "boss" : "stairs",
    "shrine",
  ];
  const names = [
    "Landing",
    "Broken watchpost",
    "Needle passage",
    "Sealed gallery",
    "Abandoned cache",
    bossFloor ? BOSSES[region] : "Descent",
    "Quiet fountain",
  ];
  const edges: number[][] = [
    [1, 2],
    [0, 3],
    [0, 6],
    [1, 4, 5],
    [3, 6],
    [3],
    [2, 4],
  ];
  if (rng() > 0.5) {
    edges[1].push(4);
    edges[4].push(1);
  }
  const creatures = [
    "Cell rat",
    "Iron guard",
    "Spore husk",
    "Drowned archer",
    "Bone sentry",
  ];
  return kinds.map((kind, i) => {
    const count =
      kind === "battle" ? 1 + (rng() > 0.35 ? 1 : 0) : kind === "boss" ? 1 : 0;
    const enemies = Array.from({ length: count }, (_, j) => {
      const boss = kind === "boss",
        hp = Math.floor(
          (boss ? 160 + region * 100 : 17 + floor * 5 + Math.floor(rng() * 6)) *
            tuning.enemyHealth,
        );
      return {
        id: `f${floor}r${i}e${j}`,
        name: boss
          ? BOSSES[region]
          : [
              creatures,
              [
                "Mirror shade",
                "Silver keeper",
                "Prism knight",
                "Glass duelist",
                "Seer acolyte",
              ],
              [
                "Cinder hound",
                "Furnace keeper",
                "Ember witch",
                "Ash captain",
                "Pyre knight",
              ],
              [
                "Starless hunter",
                "Choir shade",
                "Reservoir horror",
                "Last sentinel",
                "Gate herald",
              ],
            ][region][(floor - 1) % 5],
        hp,
        maxHp: hp,
        attack: Math.floor(
          (boss ? 15 + region * 7 : 4 + floor * 1.7) * tuning.enemyAttack,
        ),
        armor: boss ? 4 + region * 2 : (floor % 5 === 2 ? 3 : 1) + region,
        intent: boss
          ? bossIntent(region, true)
          : floor % 5 === 4 && region > 0
            ? "Drains 2 mana from the front member, then strikes."
            : "Strike the first living member of the formation.",
        boss,
      };
    });
    return {
      id: `r${i}`,
      kind,
      name: names[i],
      exits: edges[i].map((n) => `r${n}`).sort(),
      enemies,
      resolved: kind === "entry" || kind === "stairs",
      visited: i === 0,
      loot: 10 + floor * 3 + Math.floor(loot() * 12),
    };
  });
}
function bossIntent(region: number, heavy: boolean) {
  if (!heavy)
    return "Recovers: strikes the front member; next round charges its special attack.";
  return [
    "Raises its hammer: next round strikes the front two. Guard to halve damage.",
    "Raises its mirror: next round strikes the rear two. Guard to halve damage.",
    "Raises its pyre: next round scorches the entire party. Guard to halve damage.",
    "Raises the gate: next round strikes the front two and drains their mana. Guard to halve damage.",
  ][region];
}
export const restPrice = (s: State) =>
  12 + Math.max(0, Math.ceil(s.floor / 5) - 1) * 8;
const living = (s: State) =>
  s.active
    .map((id) => s.roster.find((h) => h.id === id)!)
    .filter((h) => h.hp > 0);
const current = (s: State) => s.rooms.find((r) => r.id === s.room)!;
function permutations<T>(a: T[]): T[][] {
  return a.length === 0
    ? [[]]
    : a.flatMap((x, i) =>
        permutations(a.filter((_, j) => j !== i)).map((rest) => [x, ...rest]),
      );
}
export function legalActions(s: State): Action[] {
  if (s.status === "dead" || s.status === "complete") return [];
  const heroes = living(s),
    actions: Action[] = [];
  if (s.status === "town" || s.status === "returned") {
    if (heroes.length < 4)
      for (const h of s.roster)
        if (!s.recruited.includes(h.id) && s.gold >= h.fee)
          actions.push({ type: "recruit", actor: h.id });
    for (const [item, { price }] of Object.entries(ITEMS))
      if (s.gold >= price && s.stock[item] > 0)
        actions.push({ type: "buy", item });
    if (heroes.length && s.gold >= restPrice(s)) actions.push({ type: "rest" });
    if (s.status === "town" && heroes.length) actions.push({ type: "enter" });
    if (s.status === "returned") {
      if (s.bone > 0) {
        actions.push({ type: "material", choice: "sell" });
        if (s.gold >= 10)
          for (const h of heroes)
            actions.push({ type: "material", choice: "craft", actor: h.id });
      }
      if (s.bone === 0)
        actions.push({ type: s.floor < s.totalFloors ? "continue" : "finish" });
    }
  }
  const combat =
    s.status === "dungeon" && current(s).enemies.some((e) => e.hp > 0);
  if (!combat) {
    for (const h of heroes)
      for (const item of [
        "blade",
        "mail",
        "steelblade",
        "runemail",
        "starblade",
        "starmail",
      ])
        if (s.inventory[item] > 0 && !h.gear.includes(item))
          actions.push({ type: "equip", actor: h.id, item });
    if (heroes.length > 1)
      for (const order of permutations(heroes.map((h) => h.id)))
        if (stable(order) !== stable(s.active))
          actions.push({ type: "formation", order });
  }
  if (s.status === "dungeon") {
    if (combat) {
      for (const h of heroes.filter((h) => !s.acted.includes(h.id))) {
        for (const e of current(s).enemies.filter((e) => e.hp > 0)) {
          actions.push({ type: "attack", actor: h.id, target: e.id });
          if (h.role === "arcanist" && h.mana >= 3)
            actions.push({ type: "skill", actor: h.id, target: e.id });
        }
        actions.push({ type: "guard", actor: h.id });
        if (h.role === "healer" && h.mana >= 3)
          for (const target of heroes.filter((t) => t.hp < t.maxHp))
            actions.push({ type: "skill", actor: h.id, target: target.id });
        for (const target of heroes) {
          if (s.inventory.potion > 0 && target.hp < target.maxHp)
            actions.push({
              type: "use",
              actor: h.id,
              target: target.id,
              item: "potion",
            });
          if (s.inventory.ether > 0 && target.mana < target.maxMana)
            actions.push({
              type: "use",
              actor: h.id,
              target: target.id,
              item: "ether",
            });
        }
      }
    } else {
      for (const room of current(s).exits) actions.push({ type: "move", room });
      if (current(s).kind === "stairs") actions.push({ type: "descend" });
      if (s.bossDefeated && current(s).kind === "boss")
        actions.push({ type: "return" });
      for (const h of heroes) {
        if (s.inventory.potion > 0 && h.hp < h.maxHp)
          actions.push({
            type: "use",
            actor: h.id,
            target: h.id,
            item: "potion",
          });
        if (s.inventory.ether > 0 && h.mana < h.maxMana)
          actions.push({
            type: "use",
            actor: h.id,
            target: h.id,
            item: "ether",
          });
        const healer = heroes.find((a) => a.role === "healer" && a.mana >= 3);
        if (healer && h.hp < h.maxHp)
          actions.push({ type: "skill", actor: healer.id, target: h.id });
      }
    }
  }
  return actions;
}
/** The only object a policy/model receives. No seed, unseen contents, map or mutable state reference. */
export function observe(s: State) {
  const room = s.status === "dungeon" ? current(s) : null;
  return clone({
    version: s.version,
    turn: s.turn,
    status: s.status,
    gold: s.gold,
    floor: s.floor,
    totalFloors: s.totalFloors,
    difficulty: s.difficulty,
    tuning: DIFFICULTIES[s.difficulty],
    region: `Region ${Math.max(1, Math.ceil(s.floor / 5))} · ${s.totalFloors}-floor campaign`,
    clearedBosses: s.clearedBosses,
    restPrice: restPrice(s),
    floorName:
      s.status === "dungeon" ? FLOOR_NAMES[s.floor - 1] : "Hearth & Hollow",
    room: room
      ? {
          id: room.id,
          name: room.name,
          kind: room.kind,
          exits: room.exits,
          enemies: room.enemies.filter((e) => e.hp > 0),
        }
      : null,
    knownRooms: s.rooms
      .filter((r) => r.visited)
      .map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind,
        exits: r.exits,
        resolved: r.resolved,
      })),
    party: living(s),
    fallen: s.roster
      .filter((h) => s.dead.includes(h.id))
      .map((h) => ({ id: h.id, name: h.name, level: h.level })),
    recruits:
      s.status === "town" || s.status === "returned"
        ? s.roster.filter((h) => !s.recruited.includes(h.id))
        : [],
    inventory: s.inventory,
    shop:
      s.status === "town" || s.status === "returned"
        ? Object.entries(ITEMS).map(([id, item]) => ({
            id,
            ...item,
            stock: s.stock[id],
          }))
        : [],
    bossDefeated: s.bossDefeated,
    bone: s.bone,
    materialChoice: s.materialChoice,
    note: s.note,
    legalActions: legalActions(s),
  });
}
function casualties(s: State) {
  for (const h of s.roster)
    if (s.recruited.includes(h.id) && h.hp <= 0 && !s.dead.includes(h.id)) {
      h.hp = 0;
      s.dead.push(h.id);
    }
  if (s.active.length && !living(s).length) {
    s.status = "dead";
    s.note += " The party is gone. This expedition can never resume.";
  }
}
function award(s: State, xp: number) {
  for (const h of living(s)) {
    h.xp += xp;
    while (h.xp >= h.level * 18) {
      h.xp -= h.level * 18;
      h.level++;
      h.maxHp += 7;
      h.hp += 7;
      h.attack += 2;
      h.maxMana += 2;
      h.mana += 2;
    }
  }
}
function retaliation(s: State) {
  const room = current(s),
    enemies = room.enemies.filter((e) => e.hp > 0);
  if (!enemies.length) {
    room.resolved = true;
    s.acted = [];
    s.guarding = [];
    return;
  }
  if (!living(s).every((h) => s.acted.includes(h.id))) return;
  for (const e of enemies) {
    const targets =
      e.boss && e.intent.startsWith("Raises")
        ? s.floor === 10
          ? living(s).slice(-2)
          : s.floor === 15
            ? living(s)
            : living(s).slice(0, 2)
        : living(s).slice(0, 1);
    for (const h of targets) {
      const heavy = e.boss && e.intent.startsWith("Raises"),
        raw = e.attack + (heavy ? 12 : 0) - h.armor;
      const damage = Math.max(
        1,
        Math.floor(raw * (s.guarding.includes(h.id) ? 0.5 : 1)),
      );
      h.hp -= damage;
      if (e.intent.includes("mana")) h.mana = Math.max(0, h.mana - 2);
      s.note += ` ${e.name} hits ${h.name} for ${damage}.`;
    }
    if (e.boss)
      e.intent = bossIntent(
        Math.floor((s.floor - 1) / 5),
        !e.intent.startsWith("Raises"),
      );
    casualties(s);
    if (s.status === "dead") break;
  }
  s.acted = [];
  s.guarding = [];
}
/** Validate before cloning/applying. Invalid actions cannot change state, gold or the turn counter. */
export function step(before: State, action: unknown): State {
  if (!legalActions(before).some((a) => stable(a) === stable(action)))
    throw new Error("Invalid action for this observation");
  const a = action as Action,
    s = clone(before);
  s.turn++;
  s.note = "";
  const hero = () => s.roster.find((h) => h.id === a.actor)!;
  switch (a.type) {
    case "recruit": {
      const h = hero();
      s.gold -= h.fee;
      s.recruited.push(h.id);
      s.active = s.active.filter((id) => !s.dead.includes(id));
      s.active.push(h.id);
      s.note = `${h.name} joins for ${h.fee} gold.`;
      break;
    }
    case "buy":
      s.gold -= ITEMS[a.item!].price;
      s.stock[a.item!]--;
      s.inventory[a.item!]++;
      s.note = `Bought ${a.item}. Stock is finite.`;
      break;
    case "equip": {
      const h = hero(),
        item = a.item!,
        slot = ITEMS[item].slot;
      const bonuses: Record<string, number> = {
        blade: 4,
        steelblade: 8,
        starblade: 12,
        mail: 3,
        runemail: 6,
        starmail: 9,
      };
      const previous = h.gear.find((g) => ITEMS[g]?.slot === slot);
      if (previous) {
        h.gear = h.gear.filter((g) => g !== previous);
        s.inventory[previous]++;
      }
      h.gear.push(item);
      s.inventory[item]--;
      const gain = bonuses[item] - (previous ? bonuses[previous] : 0);
      if (slot === "weapon") h.attack += gain;
      else h.armor += gain;
      s.note = `${h.name} equips ${item}${previous ? `, replacing ${previous}` : ""}.`;
      break;
    }
    case "formation":
      s.active = a.order!;
      s.note = "Formation changed. The first living member protects the rear.";
      break;
    case "rest":
      const paid = restPrice(s);
      s.gold -= paid;
      for (const h of living(s)) {
        h.hp = h.maxHp;
        h.mana = h.maxMana;
      }
      s.note = `Paid ${paid} gold for rest. The dead do not return.`;
      break;
    case "enter":
      s.status = "dungeon";
      s.floor = 1;
      s.rooms = generateFloor(s.seed, 1, s.difficulty);
      s.room = "r0";
      s.note = "The first region opens. Only explored rooms are revealed.";
      break;
    case "move": {
      s.room = a.room!;
      const r = current(s);
      r.visited = true;
      s.note = `Entered ${r.name}.`;
      if (!r.resolved) {
        if (r.kind === "trap") {
          const h = living(s)[0];
          const damage = Math.max(
            1,
            Math.floor((8 + s.floor * 2) * DIFFICULTIES[s.difficulty].trap) -
              h.armor -
              (h.role === "rogue" ? 6 : 0),
          );
          h.hp -= damage;
          r.resolved = true;
          s.note += ` Needles strike ${h.name} for ${damage}.`;
          casualties(s);
        }
        if (r.kind === "treasure") {
          s.gold += r.loot;
          s.inventory.potion++;
          r.resolved = true;
          s.note += ` Found ${r.loot} gold and a potion.`;
        }
        if (r.kind === "shrine") {
          for (const h of living(s)) {
            h.hp = Math.min(
              h.maxHp,
              h.hp + Math.floor(8 * DIFFICULTIES[s.difficulty].fountain),
            );
            h.mana = Math.min(
              h.maxMana,
              h.mana + Math.floor(4 * DIFFICULTIES[s.difficulty].fountain),
            );
          }
          r.resolved = true;
          s.note +=
            " The fountain restores health and mana once, scaled by the visible difficulty tuning.";
        }
      }
      break;
    }
    case "attack":
    case "skill": {
      const h = hero(),
        target = s.roster.find((t) => t.id === a.target);
      if (a.type === "skill") {
        h.mana -= 3;
        if (h.role === "healer" && target) {
          target.hp = Math.min(target.maxHp, target.hp + 18 + h.level * 2);
          s.note = `${h.name} heals ${target.name}.`;
        }
      }
      if (a.type === "attack" || h.role === "arcanist") {
        const e = current(s).enemies.find((e) => e.id === a.target)!;
        const damage = Math.max(
          1,
          h.attack +
            (a.type === "skill" ? 10 : 0) -
            (a.type === "skill" ? 0 : e.armor),
        );
        e.hp = Math.max(0, e.hp - damage);
        s.note = `${h.name} ${a.type === "skill" ? "casts at" : "strikes"} ${e.name} for ${damage}.`;
        if (!e.hp) {
          s.gold += 5 + s.floor * 2;
          award(s, 5 + s.floor * 2);
          s.note += ` ${e.name} falls; the survivors gain XP.`;
          if (e.boss) {
            s.bossDefeated = true;
            s.floorsCleared = s.floor;
            s.clearedBosses.push(s.floor);
            s.bone = 1;
            s.note += ` ${e.name} is defeated. Return to town with its trophy.`;
            if (s.floor === 20) {
              s.status = "complete";
              s.note += " All four regions conquered. One life completed.";
            }
          }
        }
      }
      if (current(s).enemies.some((e) => e.hp > 0)) s.acted.push(h.id);
      retaliation(s);
      break;
    }
    case "guard":
      s.guarding.push(a.actor!);
      s.acted.push(a.actor!);
      s.note = `${hero().name} guards.`;
      retaliation(s);
      break;
    case "use": {
      const t = s.roster.find((h) => h.id === a.target)!;
      s.inventory[a.item!]--;
      if (a.item === "potion") t.hp = Math.min(t.maxHp, t.hp + 24);
      else t.mana = Math.min(t.maxMana, t.mana + 8);
      s.note = `${hero().name} uses ${a.item} on ${t.name}.`;
      if (current(s).enemies.some((e) => e.hp > 0)) {
        s.acted.push(a.actor!);
        retaliation(s);
      }
      break;
    }
    case "descend":
      s.floorsCleared = s.floor;
      s.floor++;
      s.rooms = generateFloor(s.seed, s.floor, s.difficulty);
      s.room = "r0";
      s.acted = [];
      s.guarding = [];
      s.note = `Descended to ${FLOOR_NAMES[s.floor - 1]}.`;
      break;
    case "continue":
      s.floor++;
      s.status = "dungeon";
      s.rooms = generateFloor(s.seed, s.floor, s.difficulty);
      s.room = "r0";
      s.bossDefeated = false;
      s.materialChoice = "none";
      s.note = `Entered region ${Math.ceil(s.floor / 5)}. Earlier floors cannot be revisited.`;
      break;
    case "return":
      if (!s.townVisits.includes(s.floor)) {
        s.townVisits.push(s.floor);
        if (s.floor < s.totalFloors) {
          s.stock.potion += 4;
          s.stock.ether += 3;
          if (s.floor === 5) {
            s.stock.steelblade = 2;
            s.stock.runemail = 2;
          }
          if (s.floor === 10) {
            s.stock.starblade = 2;
            s.stock.starmail = 2;
          }
        }
      }
      s.status = "returned";
      s.room = "";
      s.rooms = [];
      s.acted = [];
      s.guarding = [];
      s.note = `Returned to Hearth & Hollow. Rest costs ${restPrice(s)}; fallen seats may be replaced from remaining recruits. Supplies arrive only once per cleared region.`;
      break;
    case "material":
      s.bone--;
      if (a.choice === "sell") {
        s.gold += 50;
        s.materialChoice = "sold";
        s.note = "Sold the heartbone for 50 gold.";
      } else {
        s.gold -= 10;
        hero().armor += 4;
        hero().gear.push("bone-ward");
        s.materialChoice = "crafted";
        s.note = `Paid 10 gold and the heartbone to craft a ward for ${hero().name}.`;
      }
      break;
    case "finish":
      s.status = "complete";
      s.note = `Expedition complete: ${s.totalFloors} floors. This trial is unranked.`;
      break;
  }
  casualties(s);
  return s;
}
