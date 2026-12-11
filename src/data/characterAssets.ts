import type { CharacterId } from '../lib/characterEngine';

export const HERO_FAMILY_IMAGE_URL =
  '/src/assets/images/hero_family_gouache_1796817008231.jpg';

export const SAMI_ORIGINAL_PHOTO_URL =
  '/assets/aistudio/04b68f16-69fd-4990-9249-e8bcca199fa2_24fe1708.webp';

export const SAMI_CUTOUT_WHITE_URL =
  '/src/assets/images/sami_cutout_white_1796825569500.jpg';

export const SAMI_GAME_CHARACTER_URL =
  '/src/assets/images/sami_hero_standing_1796826538601.jpg';

export const SAMI_SPRITE_URLS = {
  standing: '/src/assets/images/sami_hero_standing_1796826538601.jpg',
  runA: '/src/assets/images/sami_hero_run_a_1796826542713.jpg',
  runB: '/src/assets/images/sami_hero_run_b_1796826546153.jpg',
  jump: '/src/assets/images/sami_hero_jump_1796826545522.jpg',
} as const;

export const DEFAULT_CHARACTER_IMAGES: Record<CharacterId, string> = {
  sami: SAMI_GAME_CHARACTER_URL,
  boy: '/src/assets/images/char_adam_gouache_1796817001514.jpg',
  girl: '/src/assets/images/char_layla_gouache_1796817003163.jpg',
  father: '/src/assets/images/char_karim_gouache_1796817006165.jpg',
  mother: '/src/assets/images/char_salma_gouache_1796817007365.jpg',
};
