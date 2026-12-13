/** Trusted, pure game rules. No I/O, model SDK, wall clock or framework dependency. */
export const ENGINE_VERSION = "one-life/0.1.0";
export const FLOOR_NAMES = [
  "The Sunken Cells",
  "The Iron Gallery",
  "The Moss Crypt",
  "The Drowned Reliquary",
  "The Ossuary",
];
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
export function createState(seed: string): State {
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
    inventory: { blade: 0, mail: 0, potion: 0, ether: 0 },
    stock: { blade: 2, mail: 2, potion: 4, ether: 2 },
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
export function generateFloor(seed: string, floor: number): Room[] {
  const rng = stream(seed, "floor", floor),
    loot = stream(seed, "loot", floor);
  const kinds: Room["kind"][] = [
    "entry",
    "battle",
    "trap",
    "battle",
    "treasure",
    floor === 5 ? "boss" : "stairs",
    "shrine",
  ];
  const names = [
    "Landing",
    "Broken watchpost",
    "Needle passage",
    "Sealed gallery",
    "Abandoned cache",
    floor === 5 ? "Bone Warden" : "Descent",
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
        hp = boss ? 160 : 17 + floor * 5 + Math.floor(rng() * 6);
      return {
        id: `f${floor}r${i}e${j}`,
        name: boss ? "Bone Warden" : creatures[floor - 1],
        hp,
        maxHp: hp,
        attack: boss ? 15 : 4 + floor * 2,
        armor: boss ? 4 : floor === 2 ? 3 : 1,
        intent: boss
          ? "Raises its hammer: next round strikes the front two. Guard to halve damage."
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
    if (heroes.length && s.gold >= 12) actions.push({ type: "rest" });
    if (s.status === "town" && heroes.length) actions.push({ type: "enter" });
    if (s.status === "returned") {
      if (s.bone > 0) {
        actions.push({ type: "material", choice: "sell" });
        if (s.gold >= 10)
          for (const h of heroes)
            actions.push({ type: "material", choice: "craft", actor: h.id });
      }
      if (s.bone === 0) actions.push({ type: "finish" });
    }
  }
  const combat =
    s.status === "dungeon" && current(s).enemies.some((e) => e.hp > 0);
  if (!combat) {
    for (const h of heroes)
      for (const item of ["blade", "mail"])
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
    region: "Region I · floors 1–5 of a planned 20",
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
        ? living(s).slice(0, 2)
        : living(s).slice(0, 1);
    for (const h of targets) {
      const heavy = e.boss && e.intent.startsWith("Raises"),
        raw = e.attack + (heavy ? 12 : 0) - h.armor;
      const damage = Math.max(
        1,
        Math.floor(raw * (s.guarding.includes(h.id) ? 0.5 : 1)),
      );
      h.hp -= damage;
      s.note += ` ${e.name} hits ${h.name} for ${damage}.`;
    }
    if (e.boss)
      e.intent = e.intent.startsWith("Raises")
        ? "Sweeps one front member. Next round it will raise its hammer."
        : "Raises its hammer: next round strikes the front two. Guard to halve damage.";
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
    case "equip":
      hero().gear.push(a.item!);
      s.inventory[a.item!]--;
      if (a.item === "blade") hero().attack += 4;
      else hero().armor += 3;
      s.note = `${hero().name} equips ${a.item}.`;
      break;
    case "formation":
      s.active = a.order!;
      s.note = "Formation changed. The first living member protects the rear.";
      break;
    case "rest":
      s.gold -= 12;
      for (const h of living(s)) {
        h.hp = h.maxHp;
        h.mana = h.maxMana;
      }
      s.note = "Paid 12 gold for rest. The dead do not return.";
      break;
    case "enter":
      s.status = "dungeon";
      s.floor = 1;
      s.rooms = generateFloor(s.seed, 1);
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
            8 + s.floor * 2 - h.armor - (h.role === "rogue" ? 6 : 0),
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
            h.hp = Math.min(h.maxHp, h.hp + 8);
            h.mana = Math.min(h.maxMana, h.mana + 4);
          }
          r.resolved = true;
          s.note += " The fountain restores 8 HP and 4 mana once.";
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
            s.floorsCleared = 5;
            s.bone = 1;
            s.note +=
              " The Bone Warden is defeated. Return to town with its heartbone.";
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
      s.rooms = generateFloor(s.seed, s.floor);
      s.room = "r0";
      s.acted = [];
      s.guarding = [];
      s.note = `Descended to ${FLOOR_NAMES[s.floor - 1]}.`;
      break;
    case "return":
      s.status = "returned";
      s.room = "";
      s.rooms = [];
      s.acted = [];
      s.guarding = [];
      s.note =
        "Returned to Hearth & Hollow. Rest costs 12; fallen seats may be replaced from the remaining recruits.";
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
      s.note =
        "Region I complete. The other fifteen floors are not implemented.";
      break;
  }
  casualties(s);
  return s;
}
