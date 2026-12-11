import type { ProductTemplateId } from '../lib/storyProductEngine';

export const STORE_HERO_IMAGE_URL =
  '/src/assets/images/store_hero_storybook_1797004829943.jpg';

export const PRODUCT_COVER_IMAGES: Record<ProductTemplateId, string> = {
  'golden-apple': '/src/assets/images/product_golden_apple_1797004829088.jpg',
  'honesty-secret': '/src/assets/images/product_honesty_park_1797004831026.jpg',
  'clean-teeth': '/src/assets/images/product_clean_teeth_1797004832511.jpg',
  'sharing-joy': '/src/assets/images/product_sharing_play_1797004834429.jpg',
  'custom-topic': '/src/assets/images/custom_topic_storybook_1797012698268.jpg',
};

/**
 * Every story page (1..4) has its own distinct storybook illustration rather than repeating the cover.
 * When AI scene personalization generates child-in-scene illustrations, those override these defaults.
 */
export const PRODUCT_PAGE_SCENES: Record<
  ProductTemplateId,
  readonly [string, string, string, string]
> = {
  'golden-apple': [
    '/src/assets/images/product_golden_apple_1797004829088.jpg',
    '/src/assets/images/apple_page2_orchard_1797012664398.jpg',
    '/src/assets/images/apple_page3_choice_1797012664842.jpg',
    '/src/assets/images/apple_page4_celebration_1797012663679.jpg',
  ],
  'honesty-secret': [
    '/src/assets/images/product_honesty_park_1797004831026.jpg',
    '/src/assets/images/honesty_page2_thought_1797012664210.jpg',
    '/src/assets/images/honesty_page3_choice_1797012666776.jpg',
    '/src/assets/images/honesty_page4_reunion_1797012667423.jpg',
  ],
  'clean-teeth': [
    '/src/assets/images/product_clean_teeth_1797004832511.jpg',
    '/src/assets/images/teeth_page2_brush_1797012693117.jpg',
    '/src/assets/images/teeth_page3_timer_1797012694224.jpg',
    '/src/assets/images/teeth_page4_sparkle_1797012696086.jpg',
  ],
  'sharing-joy': [
    '/src/assets/images/product_sharing_play_1797004834429.jpg',
    '/src/assets/images/sharing_page2_courtyard_1797012696992.jpg',
    '/src/assets/images/sharing_page3_turns_1797012697607.jpg',
    '/src/assets/images/sharing_page4_friendship_1797012699046.jpg',
  ],
  'custom-topic': [
    '/src/assets/images/custom_topic_storybook_1797012698268.jpg',
    '/src/assets/images/apple_page2_orchard_1797012664398.jpg',
    '/src/assets/images/honesty_page3_choice_1797012666776.jpg',
    '/src/assets/images/sharing_page4_friendship_1797012699046.jpg',
  ],
};

export function getStoryPageSceneUrl(
  productId: ProductTemplateId,
  pageNumber: number,
  generatedPageSceneUrls?: Readonly<Record<string, string>>,
): string {
  const customScene = generatedPageSceneUrls?.[String(pageNumber)];
  if (customScene && customScene.trim().length > 0) {
    return customScene;
  }
  const scenes = PRODUCT_PAGE_SCENES[productId] ?? PRODUCT_PAGE_SCENES['custom-topic'];
  const idx = Math.max(0, Math.min(scenes.length - 1, pageNumber - 1));
  return scenes[idx];
}
