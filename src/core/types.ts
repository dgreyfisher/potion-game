// Core primitive helpers
export type Scalar = number;
export type Color = string;        // hex or token (e.g., "blue", "iridescent-violet")
export type Descriptor = string;   // free tokens like "piercing", "iridescent"

// ================== Attribute Specs (what applies to a part type) ==================
export type AttributeType = 'number' | 'string' | 'boolean' | 'enum' | 'string[]';

export interface AttributeRenderMapNumWord {
  until: number;        // inclusive upper bound (0..1 or domain-relevant)
  word: string;         // e.g., "short", "long"
}

export interface AttributeSpec {
  type: AttributeType;
  default?: any;        // default value for fresh characters
  range?: { min: number; max: number }; // for number types
  enum?: string[];      // for enum/string constrained choices
  distribution?: 'uniform' | 'normal' | 'categorical';
  omitIfDefault?: boolean;        // if equal to default, description can skip
  salience?: { weight: number; threshold?: number }; // controls mention priority
  render?: {
    unit?: string;                      // e.g., "cm"
    wordMap?: AttributeRenderMapNumWord[]; // map numeric to words ("short", "tall")
  };
}

// ================== Part Type Registry ==================
export interface PartTypeSpec {
  id: string;               // e.g., "Eyes"
  displayName: string;      // user-facing
  tags?: string[];          // semantic tags: "colorable", "visible", "countable"
  attributes: Record<string, AttributeSpec>;
  templates?: {
    short?: string[];       // e.g., "{descriptors} {color} eyes"
    long?: string[];
  };
  omission?: {
    omitIfNormalAmount?: boolean;      // skip "amount" if equals species normal
    omitIfNoSalientAttrs?: boolean;    // skip whole part if nothing notable
  };
}

// ================== Species Profile ==================
export interface BodySchemaNode {
  typeId: string;           // must exist in registry
  name?: string;            // e.g., "Head"
  tags?: string[];
  amount?: number;          // default count (e.g., Eyes=2)
  children?: BodySchemaNode[];
}

export interface SpeciesProfile {
  id: string;
  name: string;
  normalCounts: Record<string, number>; // by PartType id
  distributions?: Record<string, any>;  // e.g., { heightZ: { mean: 0, sd: 1 } }
  bodySchema: BodySchemaNode;           // hierarchical tree
}

// ================== Character Graph ==================
export interface PartLink {
  to: string;               // target partId
  weight: number;           // propagation weight (0..1)
  attrs?: string[];         // which attributes flow along this link (optional)
}

export interface PartNode {
  id: string;               // unique per character
  typeId: string;           // references PartTypeSpec.id
  name: string;             // "Head", "Left Hand", etc.
  parentId?: string;
  childrenIds: string[];
  links?: PartLink[];
  tags?: string[];
  attrs: Record<string, any>; // actual values (subset of attributes in PartType)
}

export interface Pronouns {
  subject: string;   // they
  object: string;    // them
  possessive: string;// their
}

export interface Change {
  partId: string;
  attr: string;
  before: any;
  after: any;
}

export interface ChangeLogEntry {
  round: number;
  time: number;      // epoch ms
  potionId: string;
  changes: Change[];
  expiresAtRound?: number;
  narration?: { during?: string; after?: string };
}

export interface CharacterState {
  id: string;
  name: string;
  pronouns: Pronouns;
  speciesId: string;
  rootPartId: string;
  parts: Record<string, PartNode>;
  rngSeed: number;
  history: ChangeLogEntry[];
  round: number;
}

// ================== Potions ==================
export type EffectOp =
  | 'SET' | 'ADD' | 'MULT' | 'TOGGLE'
  | 'RANDOM_IN_RANGE' | 'PICK_FROM'
  | 'APPEND_DESCRIPTOR' | 'REMOVE_DESCRIPTOR';

export interface RangeValue { min: number; max: number; distribution?: 'uniform'|'normal'; }
export interface PickFromValue { options: string[]; weights?: number[]; }

export type EffectValue = number | string | boolean | RangeValue | PickFromValue;

export interface EffectSpec {
  op: EffectOp;
  attr: string;               // attribute key on the part (e.g., "color", "length")
  value?: EffectValue;        // depends on op
  clamp?: { min?: number; max?: number }; // for numeric ops
}

export type PropagationTarget = 'children' | 'descendants' | 'parent' | 'ancestors' | 'links';

export interface PropagationRule {
  matchAttr: string;          // exact attr name or a simple pattern like "size" family
  to: PropagationTarget;
  factor: number;             // multiply the delta by this factor as it propagates
  decay?: number;             // optional per-depth decay (0..1)
  maxDepth?: number;
}

export interface SelectorBy {
  typeId?: string | string[]; // e.g., "Eyes" or ["Hair","Eyes"]
  tag?: string | string[];    // e.g., "colorable"
  name?: string | string[];   // match by part name
  relation?: 'children'|'descendants'|'parent'|'ancestors'|'siblings'|'links';
  of?: 'root' | string;       // base node id (use 'root' for Body)
  depth?: number;             // for descendants/ancestors
}

export interface SelectorFilter {
  hasAttr?: string[];         // require these attrs exist
  tagsAll?: string[];         // part must include all
  tagsAny?: string[];         // part must include any
}

export interface SelectorPick {
  count: number | 'ALL';
  weightedBy?: 'random' | 'salience';
}

export interface SelectorSpec {
  by?: SelectorBy;
  filter?: SelectorFilter;
  pick?: SelectorPick;
}

export interface PotionSpec {
  id: string;
  name: string;
  rarity?: 'common'|'uncommon'|'rare'|'epic'|'legendary';
  weirdness?: number;         // 0..100
  tags?: string[];
  selectors: SelectorSpec[];  // resolved in order; union of parts
  effects: EffectSpec[];      // applied to each selected part in order
  propagation?: PropagationRule[]; // optional overrides
  duration?: { type: 'permanent' | 'rounds'; rounds?: number; reversible?: boolean; stacking?: 'stack'|'refresh'|'ignore' };
  narration?: { during?: string; after?: string };
}
