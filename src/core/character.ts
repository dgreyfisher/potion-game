// src/core/character.ts
import type {
  AttributeSpec,
  BodySchemaNode,
  CharacterState,
  PartNode,
  PartTypeSpec,
  SpeciesProfile,
  Pronouns,
  Change,
} from './types';
import { RNG } from './rng';
import { Registry } from './registry';

// Default "normal human" band for numeric attributes
const NORMAL_BAND = { min: 0.4, max: 0.7 };

// Box–Muller normal, truncated to [min,max] with a few retries
function truncatedNormal(mean: number, sd: number, rng: RNG, min = 0, max = 1, retries = 12): number {
  for (let i = 0; i < retries; i++) {
    const u = 1 - rng.next();
    const v = 1 - rng.next();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    const n = mean + sd * z;
    if (n >= min && n <= max) return n;
  }
  // fallback: clamp to band midpoint if we somehow miss repeatedly
  return Math.min(max, Math.max(min, mean));
}



function sampleNumber(attrKey: string, spec: AttributeSpec, rng: RNG, species: SpeciesProfile): number {
  // Effective band = intersection of spec range and the normal human band
  const bandMin = spec.range?.min !== undefined ? Math.max(spec.range.min, NORMAL_BAND.min) : NORMAL_BAND.min;
  const bandMax = spec.range?.max !== undefined ? Math.min(spec.range.max, NORMAL_BAND.max) : NORMAL_BAND.max;

  // Prefer species distribution if available (height/fitness already present)
  const distKey = (attrKey === 'height' || attrKey === 'fitness') ? attrKey : undefined;
  if (distKey && species.distributions && (species.distributions as any)[distKey]) {
    const { mean = 0.5, sd = 0.15 } = (species.distributions as any)[distKey];
    const n = truncatedNormal(mean, sd, rng, bandMin, bandMax);
    // clamp to 0..1 just in case, then to band
    const clamped = Math.max(0, Math.min(1, n));
    return Math.max(bandMin, Math.min(bandMax, clamped));
  }

  // Otherwise: sample uniformly within the band around default feel.
  // (We could bias toward the default, but uniform is simple & predictable.)
  const min = bandMin;
  const max = bandMax;
  return rng.float(min, max);
}


function sampleString(attrKey: string, spec: AttributeSpec, partType: PartTypeSpec, rng: RNG, species: SpeciesProfile): string {
  // Hair/Eyes colors from species distributions if present
  if (attrKey === 'color') {
    const key = partType.id === 'Hair' ? 'hairColor' : (partType.id === 'Eyes' ? 'eyeColor' : null);
    if (key && species.distributions && (species.distributions as any)[key]) {
      const d = (species.distributions as any)[key];
      return rng.weightedPick(d.options, d.weights);
    }
  }
  // fallback to default (or any enum)
  if (spec.enum && spec.enum.length) return rng.pick(spec.enum);
  if (typeof spec.default === 'string') return spec.default;
  return '';
}

function defaultValueFor(spec: AttributeSpec): any {
  if (spec.type === 'number') return typeof spec.default === 'number' ? spec.default : 0;
  if (spec.type === 'boolean') return !!spec.default;
  if (spec.type === 'string[]') return Array.isArray(spec.default) ? [...spec.default] : [];
  return spec.default ?? null;
}

let idCounter = 0;
function makeId(prefix: string) {
  idCounter += 1;
  return `${prefix}_${idCounter.toString(36)}`;
}

function initAttrsFor(partType: PartTypeSpec, rng: RNG, species: SpeciesProfile): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, spec] of Object.entries(partType.attributes)) {
    if (spec.type === 'number') {
      out[key] = sampleNumber(key, spec, rng, species);
    } else if (spec.type === 'boolean') {
      out[key] = typeof spec.default === 'boolean' ? spec.default : false;
    } else if (spec.type === 'string') {
      out[key] = sampleString(key, spec, partType, rng, species);
    } else if (spec.type === 'enum') {
      out[key] = spec.default ?? (spec.enum?.[0] ?? null);
    } else if (spec.type === 'string[]') {
      out[key] = Array.isArray(spec.default) ? [...spec.default] : [];
    } else {
      out[key] = defaultValueFor(spec);
    }
  }
  return out;
}

function buildGraphFromSchema(node: BodySchemaNode, parentId: string | undefined, rng: RNG, species: SpeciesProfile, parts: Record<string, PartNode>): string {
  const pt = Registry.getPartType(node.typeId);
  if (!pt) throw new Error(`Unknown part type in schema: ${node.typeId}`);
  const id = makeId(node.name ?? pt.displayName);
  const part: PartNode = {
    id,
    typeId: pt.id,
    name: node.name ?? pt.displayName,
    parentId,
    childrenIds: [],
    tags: pt.tags ?? [],
    attrs: initAttrsFor(pt, rng, species),
  };
  parts[id] = part;
  if (node.children && node.children.length) {
    for (const child of node.children) {
      const childId = buildGraphFromSchema(child, id, rng, species, parts);
      part.childrenIds.push(childId);
    }
  }
  return id;
}

export function createCharacter(
  name = 'Jill',
  pronouns: Pronouns = { subject: 'they', object: 'them', possessive: 'their' },
  speciesId = 'Human',
  seed = Date.now() & 0xffffffff
): CharacterState {
  const species = Registry.getSpecies(speciesId);
  if (!species) throw new Error(`Unknown species: ${speciesId}`);
  const rng = new RNG(seed);
  const parts: Record<string, PartNode> = {};
  const rootPartId = buildGraphFromSchema(species.bodySchema, undefined, rng, species, parts);
  const cs: CharacterState = {
    id: makeId('char'),
    name,
    pronouns,
    speciesId,
    rootPartId,
    parts,
    rngSeed: seed,
    history: [],
    round: 1,
  };
  return cs;
}

// ------- helpers used by potions/description -------
export function findByType(state: CharacterState, typeId: string): PartNode[] {
  return Object.values(state.parts).filter(p => p.typeId === typeId);
}
export function getPart(state: CharacterState, id: string): PartNode {
  const p = state.parts[id];
  if (!p) throw new Error(`Missing part ${id}`);
  return p;
}
export function getChildren(state: CharacterState, id: string): PartNode[] {
  return getPart(state, id).childrenIds.map(cid => getPart(state, cid));
}
export function getDescendants(state: CharacterState, id: string): PartNode[] {
  const out: PartNode[] = [];
  const queue = [id];
  while (queue.length) {
    const cur = queue.shift()!;
    const children = getChildren(state, cur);
    for (const c of children) {
      out.push(c);
      queue.push(c.id);
    }
  }
  return out;
}
export function partsByTag(state: CharacterState, tag: string): PartNode[] {
  return Object.values(state.parts).filter(p => (p.tags ?? []).includes(tag));
}

// shallow clone for change tracking
export function setAttr(state: CharacterState, partId: string, attr: string, nextVal: any): Change | null {
  const part = state.parts[partId];

  // NEW: only mutate if this attribute actually exists on the part
  if (!Object.prototype.hasOwnProperty.call(part.attrs, attr)) {
    return null;
  }

  const before = part.attrs[attr];
  if (before === nextVal) return null;
  part.attrs = { ...part.attrs, [attr]: nextVal };
  return { partId, attr, before, after: nextVal };
}

