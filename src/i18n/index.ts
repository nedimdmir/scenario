import { LOCALES, LANGUAGE_OPTIONS, type TranslationKey } from './locales.ts';
import type { Language } from '../types/project.ts';

export { LOCALES, LANGUAGE_OPTIONS, type TranslationKey };

export function t(lang: Language, key: TranslationKey): string {
  return LOCALES[lang]?.[key] ?? LOCALES.en[key] ?? key;
}

export function getSheetFields(lang: Language, category: 'world' | 'character' | 'item' | 'location' | 'lore') {
  const map: Record<typeof category, { key: string; labelKey: TranslationKey }[]> = {
    world: [
      { key: 'rules', labelKey: 'field_world_rules' },
      { key: 'magicTech', labelKey: 'field_world_magicTech' },
      { key: 'geography', labelKey: 'field_world_geography' },
      { key: 'politics', labelKey: 'field_world_politics' },
      { key: 'economy', labelKey: 'field_world_economy' },
      { key: 'history', labelKey: 'field_world_history' },
    ],
    character: [
      { key: 'role', labelKey: 'field_character_role' },
      { key: 'age', labelKey: 'field_character_age' },
      { key: 'appearance', labelKey: 'field_character_appearance' },
      { key: 'personality', labelKey: 'field_character_personality' },
      { key: 'goal', labelKey: 'field_character_goal' },
      { key: 'flaw', labelKey: 'field_character_flaw' },
      { key: 'backstory', labelKey: 'field_character_backstory' },
      { key: 'arc', labelKey: 'field_character_arc' },
      { key: 'voice', labelKey: 'field_character_voice' },
    ],
    item: [
      { key: 'type', labelKey: 'field_item_type' },
      { key: 'rarity', labelKey: 'field_item_rarity' },
      { key: 'owner', labelKey: 'field_item_owner' },
      { key: 'origin', labelKey: 'field_item_origin' },
      { key: 'powers', labelKey: 'field_item_powers' },
      { key: 'lore', labelKey: 'field_item_lore' },
    ],
    location: [
      { key: 'region', labelKey: 'field_location_region' },
      { key: 'type', labelKey: 'field_location_type' },
      { key: 'atmosphere', labelKey: 'field_location_atmosphere' },
      { key: 'inhabitants', labelKey: 'field_location_inhabitants' },
      { key: 'significance', labelKey: 'field_location_significance' },
    ],
    lore: [
      { key: 'type', labelKey: 'field_lore_type' },
      { key: 'origin', labelKey: 'field_lore_origin' },
      { key: 'rules', labelKey: 'field_lore_rules' },
      { key: 'figures', labelKey: 'field_lore_figures' },
    ],
  };
  return map[category].map((f) => ({ key: f.key, label: t(lang, f.labelKey) }));
}
