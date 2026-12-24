import type { LootCharacterDef } from './types';

/**
 * Original Rot Raid cast. Add more loot creatures here and reference their id
 * from a level's `loot.characterId`.
 */
export const CHARACTERS: Record<string, LootCharacterDef> = {
  wobblet: {
    id: 'wobblet',
    name: 'Wobblet',
    species: 'Jelly snacker',
    blurb: 'A wobbly little snack-beast with one big eye and no sense of danger.',
  },
};

export const HERO = {
  id: 'nib',
  name: 'Nib',
  role: 'Grime-runner',
  blurb: 'Small, quick, and always hungry enough to raid a grub vault.',
} as const;

export function getLootCharacter(id: string): LootCharacterDef {
  const character = CHARACTERS[id];
  if (!character) {
    throw new Error(`Unknown loot character: ${id}`);
  }
  return character;
}
