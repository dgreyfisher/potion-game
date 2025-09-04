// src/core/description.ts
import type {
  CharacterState,
  PartNode,
  AttributeRenderMapNumWord
} from './types';
import { Registry } from './registry';
import { findByType, getChildren } from './character';

function wordFromMap(value: number, map?: AttributeRenderMapNumWord[]): string | null {
  if (!map) return null;
  for (const m of map) if (value <= m.until) return m.word;
  return map[map.length - 1]?.word ?? null;
}
function capitalize(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }

function joinNatural(parts: string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}
function joinSections(sections: string[]): string {
  if (sections.length === 0) return '';
  if (sections.length === 1) return sections[0];
  if (sections.length === 2) return `${sections[0]} and ${sections[1]}`;
  // Use semicolons between sections to keep inner commas readable, Oxford comma before last
  return `${sections.slice(0, -1).join('; ')}, and ${sections[sections.length - 1]}`;
}


// ---------- Body ----------
function describeBody(state: CharacterState): string | null {
  const body = findByType(state, 'Body')[0];
  if (!body) return null;
  const pt = Registry.getPartType('Body')!;
  const height = body.attrs['height'] as number | undefined;
  const fitness = body.attrs['fitness'] as number | undefined;
  const h = typeof height === 'number' ? wordFromMap(height, pt.attributes['height']?.render?.wordMap) : null;
  const f = typeof fitness === 'number' ? wordFromMap(fitness, pt.attributes['fitness']?.render?.wordMap) : null;
  const bits: string[] = [];
  if (h && h !== 'average height') bits.push(h);
  if (f && f !== 'average build') bits.push(f);
  const subject = state.name;
  if (bits.length === 0) return `${subject} looks average.`;
  if (bits.length === 1) return `${subject} is ${bits[0]}.`;
  return `${subject} is ${bits[0]} and ${bits[1]}.`;
}

// ---------- Head ----------
function describeHead(state: CharacterState): string | null {
  const head = findByType(state, 'Head')[0];
  if (!head) return null;
  const kids = getChildren(state, head.id);
  const hair  = kids.find(c => c.typeId === 'Hair');
  const eyes  = kids.find(c => c.typeId === 'Eyes');
  const nose  = kids.find(c => c.typeId === 'Nose');
  const mouth = kids.find(c => c.typeId === 'Mouth');
  const ears  = kids.find(c => c.typeId === 'Ears');

  const frags: string[] = [];
  const hf = hair  ? fragmentHair(hair)   : null; if (hf) frags.push(hf);
  const ef = eyes  ? fragmentEyes(eyes)   : null; if (ef) frags.push(ef);
  const nf = nose  ? fragmentNose(nose)   : null; if (nf) frags.push(nf);
  const mf = mouth ? fragmentMouth(state, mouth) : null; if (mf) frags.push(mf);
  const arf = ears ? fragmentEars(ears)   : null; if (arf) frags.push(arf);
  if (!frags.length) return null;
  const They = capitalize(state.pronouns.subject);
  return `${They} have ${joinNatural(frags)}.`;
}

// ---------- Upper Body ----------
function describeUpperBody(state: CharacterState): string | null {
  const ub = findByType(state, 'UpperBody')[0];
  if (!ub) return null;
  const kids = getChildren(state, ub.id);
const arms   = kids.find(c => c.typeId === 'Arms');
const chest  = kids.find(c => c.typeId === 'Chest');
const stomach= kids.find(c => c.typeId === 'Stomach');
const back   = kids.find(c => c.typeId === 'Back');

let handsFrag: string | null = null;
if (arms) {
  const armKids = getChildren(state, arms.id);
  const hands = armKids.find(c => c.typeId === 'Hands');
  handsFrag = hands ? fragmentHands(hands) : null;
}

const frags: string[] = [];
const af = arms    ? fragmentArms(state, arms)    : null; if (af) frags.push(af);
if (handsFrag) frags.push(handsFrag);
const cf = chest   ? fragmentChest(chest)         : null; if (cf) frags.push(cf);
const sf = stomach ? fragmentStomach(stomach)     : null; if (sf) frags.push(sf);
const bf = back    ? fragmentBack(back)           : null; if (bf) frags.push(bf);

if (!frags.length) return null;
const They = capitalize(state.pronouns.subject);
return `${They} have ${joinNatural(frags)}.`;

}

// ---------- Lower Body ----------
function describeLowerBody(state: CharacterState): string | null {
  const lb = findByType(state, 'LowerBody')[0];
  if (!lb) return null;
  const kids = getChildren(state, lb.id);
const hips  = kids.find(c => c.typeId === 'Hips');
const butt  = kids.find(c => c.typeId === 'Butt');
const legs  = kids.find(c => c.typeId === 'Legs');

let feetFrag: string | null = null;
if (legs) {
  const legKids = getChildren(state, legs.id);
  const feet = legKids.find(c => c.typeId === 'Feet');
  feetFrag = feet ? fragmentFeet(feet) : null;
}

const frags: string[] = [];
const hf = hips ? fragmentHips(hips) : null; if (hf) frags.push(hf);
const bf = butt ? fragmentButt(butt) : null; if (bf) frags.push(bf);
const lf = legs ? fragmentLegs(legs) : null; if (lf) frags.push(lf);
if (feetFrag) frags.push(feetFrag);


if (!frags.length) return null;
const They = capitalize(state.pronouns.subject);
return `${They} have ${joinNatural(frags)}.`;

}

// ---------- Fragments (head) ----------
function fragmentHair(hair: PartNode): string | null {
  const pt = Registry.getPartType('Hair')!;
  const len = hair.attrs['length'] as number | undefined;
  const color = hair.attrs['color'] as string | undefined;
  const descs: string[] = (hair.attrs['descriptors'] as string[] | undefined) ?? [];
  const lenWord = typeof len === 'number' ? wordFromMap(len, pt.attributes['length']?.render?.wordMap) : null;
  const salient = (lenWord && lenWord !== 'shoulder-length') || descs.length > 0 || (color && color !== 'brown');
  if (!salient) return null;
  const d = descs.length ? `${descs.join(' ')} ` : '';
  const c = color && color !== 'brown' ? `${color} ` : '';
  const l = lenWord ? `${lenWord} ` : '';
  return `${d}${l}${c}hair`.replace(/\s+/g, ' ').trim();
}

function fragmentEyes(eyes: PartNode): string | null {
  const color = eyes.attrs['color'] as string | undefined;
  const shape = eyes.attrs['shape'] as string | undefined;
  const glow = eyes.attrs['glow'] as boolean | undefined;
  const descs: string[] = (eyes.attrs['descriptors'] as string[] | undefined) ?? [];
  const bits: string[] = [];
  if (descs.length) bits.push(descs.join(' '));
  if (color && color !== 'brown') bits.push(color);
  if (shape && shape !== 'round') bits.push(shape);
  let result = bits.length ? bits.join(' ') + ' eyes' : null;
  if (glow) result = result ? result.replace(' eyes', ' eyes that faintly glow') : 'eyes that faintly glow';
  return result;
}

function fragmentNose(nose: PartNode): string | null {
  const shape = nose.attrs['shape'] as string | undefined;
  const descs: string[] = (nose.attrs['descriptors'] as string[] | undefined) ?? [];
  if ((!shape || shape === 'straight') && descs.length === 0) return null;
  const d = descs.length ? `${descs.join(' ')} ` : '';
  const s = shape && shape !== 'straight' ? `${shape} ` : '';
  return `${d}${s}nose`.trim();
}

function fragmentMouth(state: CharacterState, mouth: PartNode): string | null {
  const kids = getChildren(state, mouth.id);
  const lips = kids.find(c => c.typeId === 'Lips');
  const teeth= kids.find(c => c.typeId === 'Teeth');
  const lf = lips ? fragmentLips(lips) : null;
  const tf = teeth? fragmentTeeth(teeth) : null;
  if (!lf && !tf) return null;
  if (lf && tf) return `${lf}; ${tf}`;
  return lf ?? tf;
}

function fragmentLips(lips: PartNode): string | null {
  const pt = Registry.getPartType('Lips')!;
  const full = lips.attrs['fullness'] as number | undefined;
  const color= lips.attrs['color'] as string | undefined;
  const descs: string[] = (lips.attrs['descriptors'] as string[] | undefined) ?? [];
  const fw = typeof full === 'number' ? wordFromMap(full, pt.attributes['fullness']?.render?.wordMap) : null;
  const salient = (fw && fw !== 'soft') || (color && color !== 'natural-pink') || descs.length > 0;
  if (!salient) return null;
  const d = descs.length ? `${descs.join(' ')} ` : '';
  const f = fw && fw !== 'soft' ? `${fw} ` : '';
  const c = color && color !== 'natural-pink' ? `${color} ` : '';
  return `${d}${f}${c}lips`.replace(/\s+/g, ' ').trim();
}

function fragmentTeeth(teeth: PartNode): string | null {
  const shape = teeth.attrs['shape'] as string | undefined;
  const color = teeth.attrs['color'] as string | undefined;
  const descs: string[] = (teeth.attrs['descriptors'] as string[] | undefined) ?? [];
  const salient = (shape && shape !== 'straight') || (color && color !== 'white') || descs.length > 0;
  if (!salient) return null;
  const d = descs.length ? `${descs.join(' ')} ` : '';
  const s = shape && shape !== 'straight' ? `${shape} ` : '';
  const c = color && color !== 'white' ? `${color} ` : '';
  return `${d}${s}${c}teeth`.replace(/\s+/g, ' ').trim();
}

function fragmentEars(ears: PartNode): string | null {
  const pt = Registry.getPartType('Ears')!;
  const size = ears.attrs['size'] as number | undefined;
  const shape= ears.attrs['shape'] as string | undefined;
  const descs: string[] = (ears.attrs['descriptors'] as string[] | undefined) ?? [];
  const sw = typeof size === 'number' ? wordFromMap(size, pt.attributes['size']?.render?.wordMap) : null;
  const salient = (sw && sw !== 'average-sized') || (shape && shape !== 'round') || descs.length > 0;
  if (!salient) return null;
  const d  = descs.length ? `${descs.join(' ')} ` : '';
  const s  = sw && sw !== 'average-sized' ? `${sw} ` : '';
  const sh = shape && shape !== 'round' ? `${shape} ` : '';
  return `${d}${s}${sh}ears`.replace(/\s+/g, ' ').trim();
}

// ---------- Fragments (upper) ----------
function fragmentArms(state: CharacterState, arms: PartNode): string | null {
  const pt = Registry.getPartType('Arms')!;
  const len = arms.attrs['length'] as number | undefined;
  const fit = arms.attrs['fitness'] as number | undefined;
  const descs: string[] = (arms.attrs['descriptors'] as string[] | undefined) ?? [];
  const lw = typeof len === 'number' ? wordFromMap(len, pt.attributes['length']?.render?.wordMap) : null;
  const fw = typeof fit === 'number' ? wordFromMap(fit, pt.attributes['fitness']?.render?.wordMap) : null;
  const bits: string[] = [];
  if (descs.length) bits.push(descs.join(' '));
  if (lw && lw !== 'average-length') bits.push(lw);
  if (fw && fw !== 'toned') bits.push(fw);
  if (!bits.length) return null;
  return `${bits.join(' ')} arms`.trim();
}

function fragmentHands(hands: PartNode): string | null {
  const pt = Registry.getPartType('Hands')!;
  const size = hands.attrs['size'] as number | undefined;
  const descs: string[] = (hands.attrs['descriptors'] as string[] | undefined) ?? [];

  const sizeWord = typeof size === 'number'
    ? wordFromMap(size, pt.attributes['size']?.render?.wordMap)
    : null;

  // Only mention if not average or has descriptors
  const salient = (sizeWord && sizeWord !== 'average-sized') || descs.length > 0;
  if (!salient) return null;

  const d = descs.length ? `${descs.join(' ')} ` : '';
  const s = sizeWord && sizeWord !== 'average-sized' ? `${sizeWord} ` : '';
  return `${d}${s}hands`.replace(/\s+/g, ' ').trim();
}

function fragmentChest(chest: PartNode): string | null {
  const pt = Registry.getPartType('Chest')!;
  const size = chest.attrs['size'] as number | undefined;
  const descs: string[] = (chest.attrs['descriptors'] as string[] | undefined) ?? [];
  const sw = typeof size === 'number' ? wordFromMap(size, pt.attributes['size']?.render?.wordMap) : null;
  const bits: string[] = [];
  if (descs.length) bits.push(descs.join(' '));
  if (sw && sw !== 'average chest') bits.push(sw);
  if (!bits.length) return null;
  return bits.join(' ');
}

function fragmentStomach(stomach: PartNode): string | null {
  const pt = Registry.getPartType('Stomach')!;
  const tone = stomach.attrs['tone'] as number | undefined;
  const descs: string[] = (stomach.attrs['descriptors'] as string[] | undefined) ?? [];
  const tw = typeof tone === 'number' ? wordFromMap(tone, pt.attributes['tone']?.render?.wordMap) : null;
  const bits: string[] = [];
  if (descs.length) bits.push(descs.join(' '));
  if (tw && tw !== 'flat stomach') bits.push(tw);
  if (!bits.length) return null;
  return bits.join(' ');
}

function fragmentBack(back: PartNode): string | null {
  const pt = Registry.getPartType('Back')!;
  const width = back.attrs['width'] as number | undefined;
  const posture = back.attrs['posture'] as string | undefined;
  const descs: string[] = (back.attrs['descriptors'] as string[] | undefined) ?? [];
  const ww = typeof width === 'number' ? wordFromMap(width, pt.attributes['width']?.render?.wordMap) : null;
  const bits: string[] = [];
  if (descs.length) bits.push(descs.join(' '));
  if (ww && ww !== 'average back') bits.push(ww);
  if (posture && posture !== 'straight') bits.push(`${posture} posture`);
  if (!bits.length) return null;
  return bits.join(' ');
}

// ---------- Fragments (lower) ----------
function fragmentHips(hips: PartNode): string | null {
  const pt = Registry.getPartType('Hips')!;
  const width = hips.attrs['width'] as number | undefined;
  const descs: string[] = (hips.attrs['descriptors'] as string[] | undefined) ?? [];
  const ww = typeof width === 'number' ? wordFromMap(width, pt.attributes['width']?.render?.wordMap) : null;
  const bits: string[] = [];
  if (descs.length) bits.push(descs.join(' '));
  if (ww && ww !== 'average hips') bits.push(ww);
  if (!bits.length) return null;
  return bits.join(' ');
}

function fragmentButt(butt: PartNode): string | null {
  const pt = Registry.getPartType('Butt')!;
  const full = butt.attrs['fullness'] as number | undefined;
  const descs: string[] = (butt.attrs['descriptors'] as string[] | undefined) ?? [];
  const fw = typeof full === 'number' ? wordFromMap(full, pt.attributes['fullness']?.render?.wordMap) : null;
  const bits: string[] = [];
  if (descs.length) bits.push(descs.join(' '));
  if (fw && fw !== 'round butt') bits.push(fw);
  if (!bits.length) return null;
  return bits.join(' ');
}

function fragmentLegs(legs: PartNode): string | null {
  const pt = Registry.getPartType('Legs')!;
  const len = legs.attrs['length'] as number | undefined;
  const fit = legs.attrs['fitness'] as number | undefined;
  const descs: string[] = (legs.attrs['descriptors'] as string[] | undefined) ?? [];
  const lw = typeof len === 'number' ? wordFromMap(len, pt.attributes['length']?.render?.wordMap) : null;
  const fw = typeof fit === 'number' ? wordFromMap(fit, pt.attributes['fitness']?.render?.wordMap) : null;
  const bits: string[] = [];
  if (descs.length) bits.push(descs.join(' '));
  if (lw && lw !== 'average-length') bits.push(lw);
  if (fw && fw !== 'toned') bits.push(fw);
  if (!bits.length) return null;
  return `${bits.join(' ')} legs`.trim();
}

function fragmentFeet(feet: PartNode): string | null {
  const pt = Registry.getPartType('Feet')!;
  const size = feet.attrs['size'] as number | undefined;
  const descs: string[] = (feet.attrs['descriptors'] as string[] | undefined) ?? [];

  const sizeWord = typeof size === 'number'
    ? wordFromMap(size, pt.attributes['size']?.render?.wordMap)
    : null;

  const salient = (sizeWord && sizeWord !== 'average feet') || descs.length > 0;
  if (!salient) return null;

  const d = descs.length ? `${descs.join(' ')} ` : '';
  const s = sizeWord && sizeWord !== 'average feet' ? `${sizeWord} ` : '';
  return `${d}${s}feet`.replace(/\s+/g, ' ').trim();
}

export function inspectCharacter(state: CharacterState): string {
  const lines: string[] = [];
  const l1 = describeBody(state);      if (l1) lines.push(l1);
  const l2 = describeHead(state);      if (l2) lines.push(l2);
  const l3 = describeUpperBody(state); if (l3) lines.push(l3);
  const l4 = describeLowerBody(state); if (l4) lines.push(l4);
  return lines.join(' ');
}
