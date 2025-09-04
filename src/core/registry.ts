// src/core/registry.ts
import type {
  PartTypeSpec,
  SpeciesProfile,
  PotionSpec,
} from './types';

import partTypesFile from '../data/partTypes.human.json';
import speciesHuman from '../data/species.human.json';
import potionsFile from '../data/potions.sample.json';

type PartTypesFile = { version: number; partTypes: PartTypeSpec[] };
type PotionsFile = { potions: PotionSpec[] };

const ptf = partTypesFile as PartTypesFile;
const potions = (potionsFile as PotionsFile).potions;
const human = speciesHuman as SpeciesProfile;

const partTypeMap = new Map<string, PartTypeSpec>();
ptf.partTypes.forEach((p) => partTypeMap.set(p.id, p));

const potionMap = new Map<string, PotionSpec>();
potions.forEach((p) => potionMap.set(p.id, p));

const speciesMap = new Map<string, SpeciesProfile>([[human.id, human]]);

export const Registry = {
  getPartType(id: string): PartTypeSpec | undefined {
    return partTypeMap.get(id);
  },
  getAllPartTypes(): PartTypeSpec[] {
    return [...partTypeMap.values()];
  },
  getSpecies(id: string): SpeciesProfile | undefined {
    return speciesMap.get(id);
  },
  getPotion(id: string): PotionSpec | undefined {
    return potionMap.get(id);
  },
  listPotions(): PotionSpec[] {
    return [...potionMap.values()];
  },
};
