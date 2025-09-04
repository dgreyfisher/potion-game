// src/core/potions.ts
import type {
  CharacterState,
  PartNode,
  PotionSpec,
  SelectorSpec,
  EffectSpec,
  RangeValue,
  PickFromValue,
  ChangeLogEntry,
} from './types';
import { Registry } from './registry';
import { RNG } from './rng';
import {
  getPart,
  getChildren,
  getDescendants,
  setAttr,
} from './character';

// ---------- selector resolution ----------
function resolveSelector(state: CharacterState, sel: SelectorSpec): PartNode[] {
  let base: PartNode[] = [];

  if (!sel.by) {
    base = Object.values(state.parts);
  } else {
    const by = sel.by;
    let originIds: string[] = [];
    if (!by.of || by.of === 'root') originIds = [state.rootPartId];
    else originIds = [by.of];

    let candidates: Set<string> = new Set();
    for (const origin of originIds) {
      let pool: PartNode[] = [];
      const rel = by.relation ?? 'descendants';

      if (rel === 'children') {
        pool = getChildren(state, origin);
      } else if (rel === 'parent') {
        const p = getPart(state, origin);
        if (p.parentId) pool = [getPart(state, p.parentId)];
      } else if (rel === 'ancestors') {
        let cur = getPart(state, origin).parentId;
        while (cur) {
          const pn = getPart(state, cur);
          candidates.add(pn.id);
          cur = pn.parentId;
        }
        continue; // ancestors already added
      } else if (rel === 'siblings') {
        const p = getPart(state, origin);
        if (p.parentId) {
          const parent = getPart(state, p.parentId);
          pool = parent.childrenIds.map(id => getPart(state, id)).filter(n => n.id !== p.id);
        }
      } else {
        // descendants (default): include self + descendants
        pool = [getPart(state, origin), ...getDescendants(state, origin)];
      }

      for (const n of pool) candidates.add(n.id);
    }

    base = [...candidates].map(id => getPart(state, id));

    if (by.typeId) {
      const ids = Array.isArray(by.typeId) ? by.typeId : [by.typeId];
      base = base.filter(p => ids.includes(p.typeId));
    }
    if (by.tag) {
      const tags = Array.isArray(by.tag) ? by.tag : [by.tag];
      base = base.filter(p => tags.some(t => (p.tags ?? []).includes(t)));
    }
    if (by.name) {
      const names = Array.isArray(by.name) ? by.name : [by.name];
      base = base.filter(p => names.includes(p.name));
    }
  }

  if (sel.filter) {
    const f = sel.filter;
    if (f.hasAttr) base = base.filter(p => f.hasAttr!.every(a => Object.hasOwn(p.attrs, a)));
    if (f.tagsAll) base = base.filter(p => f.tagsAll!.every(t => (p.tags ?? []).includes(t)));
    if (f.tagsAny) base = base.filter(p => f.tagsAny!.some(t => (p.tags ?? []).includes(t)));
  }

  if (sel.pick) {
    const { count } = sel.pick;
    if (count !== 'ALL') {
      const picked: PartNode[] = [];
      const pool = base.slice();
      while (picked.length < Math.min(count, pool.length)) {
        const idx = Math.floor(Math.random() * pool.length);
        picked.push(pool.splice(idx, 1)[0]);
      }
      base = picked;
    }
  }

  return base;
}

// ---------- effect ops ----------
function applyEffectToPart(
  state: CharacterState,
  part: PartNode,
  eff: EffectSpec,
  rng: RNG
) {
  const attr = eff.attr;
  const before = part.attrs[attr];
  let after = before;

  const clampNum = (n: number) => {
    if (eff.clamp) {
      if (typeof eff.clamp.min === 'number') n = Math.max(eff.clamp.min, n);
      if (typeof eff.clamp.max === 'number') n = Math.min(eff.clamp.max, n);
    }
    return n;
  };

  switch (eff.op) {
    case 'SET':
      after = eff.value as any;
      break;
    case 'ADD':
      after = clampNum(Number(before ?? 0) + Number(eff.value ?? 0));
      break;
    case 'MULT':
      after = clampNum(Number(before ?? 0) * Number(eff.value ?? 1));
      break;
    case 'TOGGLE':
      after = !Boolean(before);
      break;
    case 'RANDOM_IN_RANGE': {
      const rv = eff.value as RangeValue;
      const delta = rv
        ? (rv.min + (rv.max - rv.min) * rng.next())
        : (rng.next() * 0.2);
      after = clampNum(Number(before ?? 0) + delta);
      break;
    }
    case 'PICK_FROM': {
      const pv = eff.value as PickFromValue;
      after = rng.weightedPick(pv.options, pv.weights);
      break;
    }
    case 'APPEND_DESCRIPTOR': {
      const v = typeof eff.value === 'string' ? eff.value : '';
      const arr: string[] = Array.isArray(before) ? before.slice() : [];
      if (v && !arr.includes(v)) arr.push(v);
      after = arr;
      break;
    }
    case 'REMOVE_DESCRIPTOR': {
      const v = typeof eff.value === 'string' ? eff.value : '';
      const arr: string[] = Array.isArray(before) ? before.slice() : [];
      after = arr.filter(x => x !== v);
      break;
    }
    default:
      return null;
  }

  return after;
}

// ---------- narration helpers ----------
function humanList(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function formatNarration(
  potion: PotionSpec,
  targetParts: PartNode[],
  changes: ChangeLogEntry['changes']
): { during?: string; after?: string } | undefined {
  const n = potion.narration;
  if (!n || (!n.during && !n.after)) return undefined;

  const targets = humanList(targetParts.map(p => p.name));

  // try to infer a "newColor" and a representative numeric delta
  const colorAfter = Array.from(new Set(
    changes.filter(c => c.attr === 'color').map(c => String(c.after))
  ));
  const newColor = colorAfter.length === 1
    ? colorAfter[0]
    : (colorAfter.length > 1 ? colorAfter.slice(0, 3).join(', ') + (colorAfter.length > 3 ? '…' : '') : undefined);

  const numChange = changes.find(c => typeof c.before === 'number' && typeof c.after === 'number');
  let delta: string | undefined;
  if (numChange) {
    const d = Number(numChange.after) - Number(numChange.before);
    delta = (d >= 0 ? '+' : '') + d.toFixed(2);
  }

  const replace = (tmpl?: string) =>
    tmpl
      ? tmpl
          .replace(/{target}/g, targets || 'her body')
          .replace(/{newColor}/g, newColor ?? 'a new hue')
          .replace(/{delta}/g, delta ?? '+?')
      : undefined;

  const during = replace(n.during);
  // Optionally append duration hint
  let after = replace(n.after);
  if (potion.duration?.type === 'rounds' && potion.duration.rounds) {
    after = after ? `${after} (temporary: ${potion.duration.rounds} rounds)` : `Temporary: ${potion.duration.rounds} rounds.`;
  }

  return { during, after };
}

// ---------- main entry ----------
export function applyPotion(
  state: CharacterState,
  potion: PotionSpec,
  roundTime = Date.now()
): ChangeLogEntry {
  const rng = new RNG(state.rngSeed ^ state.round);
  const selectedParts: PartNode[] = potion.selectors.flatMap(sel => resolveSelector(state, sel));

  const changes = [];
  for (const part of selectedParts) {
    for (const eff of potion.effects) {
      const after = applyEffectToPart(state, part, eff, rng);
      if (after === null || after === undefined) continue;
      const ch = setAttr(state, part.id, eff.attr, after);
      if (ch) changes.push(ch);
    }
  }

  const narration = formatNarration(potion, selectedParts, changes);

  const entry: ChangeLogEntry = {
    round: state.round,
    time: roundTime,
    potionId: potion.id,
    changes,
    narration
  };
  state.history.push(entry);
  state.round += 1;
  return entry;
}
