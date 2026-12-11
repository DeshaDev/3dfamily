import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCT_TEMPLATES,
  PRICING_OFFERS,
  buildPersonalizedStory,
  computeCreditsAfterPurchase,
  createPurchasedExperience,
  formatProductTitleForChild,
  getProductById,
  getRecommendedNextProducts,
  validateExperienceOrder,
  type ChildProfile,
} from './storyProductEngine';

const SAMI_PROFILE: ChildProfile = {
  name: 'سامي',
  age: 8,
  gender: 'boy',
  interest: 'كرة القدم',
  avatarUrl: '/src/assets/images/sami_hero_standing_1796826538601.jpg',
  avatarLabel: 'سامي',
  hasCustomPhoto: false,
};

const LAYLA_PROFILE: ChildProfile = {
  name: 'ليلى',
  age: 6,
  gender: 'girl',
  interest: 'الرسم',
  avatarUrl: '/src/assets/images/char_layla_gouache_1796817003163.jpg',
  avatarLabel: 'ليلى',
  hasCustomPhoto: false,
};

test('catalog defines all 4 flagship products and 3 one-time pricing offers', () => {
  assert.equal(PRODUCT_TEMPLATES.length, 4);
  assert.equal(PRICING_OFFERS.length, 3);
  const recommended = PRICING_OFFERS.find((o) => o.recommended);
  assert.equal(recommended?.id, 'story_plus_game');
  assert.equal(recommended?.includesGame, true);
});

test('personalizes Arabic grammar and titles accurately for boy vs girl', () => {
  const sharingProduct = getProductById('sharing-joy');
  assert.equal(formatProductTitleForChild(sharingProduct, SAMI_PROFILE), 'سامي يتعلم المشاركة');
  assert.equal(formatProductTitleForChild(sharingProduct, LAYLA_PROFILE), 'ليلى تتعلم المشاركة');

  const boyPages = buildPersonalizedStory('golden-apple', SAMI_PROFILE, undefined, 'a');
  const girlPages = buildPersonalizedStory('golden-apple', LAYLA_PROFILE, undefined, 'b');

  assert.equal(boyPages.length, 4);
  assert.equal(girlPages.length, 4);
  assert.ok(boyPages[0].bodyAr.includes('سامي'));
  assert.ok(boyPages[0].bodyAr.includes('انطلق'));
  assert.ok(girlPages[0].bodyAr.includes('ليلى'));
  assert.ok(girlPages[0].bodyAr.includes('انطلقت'));
  assert.ok(boyPages[2].choices && boyPages[2].choices.length === 2);
});

test('validateExperienceOrder rejects blank child names and out-of-range ages', () => {
  assert.equal(
    validateExperienceOrder({ childName: ' ', childAge: 7, learningGoal: 'الأمانة' }).valid,
    false,
  );
  assert.equal(
    validateExperienceOrder({ childName: 'سامي', childAge: 2, learningGoal: 'الأمانة' }).valid,
    false,
  );
  assert.equal(
    validateExperienceOrder({ childName: 'سامي', childAge: 8, learningGoal: 'الأمانة' }).valid,
    true,
  );
});

test('bundle 3-pack grants 2 remaining prepaid credits and repeat purchases consume them cleanly', () => {
  const afterBundle = computeCreditsAfterPurchase(0, 'bundle_three', false);
  assert.equal(afterBundle, 2);

  const afterSecondOrder = computeCreditsAfterPurchase(afterBundle, 'story_plus_game', true);
  assert.equal(afterSecondOrder, 1);

  const exp = createPurchasedExperience({
    productId: 'honesty-secret',
    offerId: 'story_plus_game',
    child: SAMI_PROFILE,
    learningGoal: 'تعليم الصدق والأمانة',
    randomSuffix: '99AB',
  });
  assert.equal(exp.id, 'EXP-99AB');
  assert.equal(exp.shareUrlPath, '/?page=story-product&exp=EXP-99AB');
  assert.equal(exp.includesGame, true);
});

test('getRecommendedNextProducts surfaces contextual next topics and unpurchased products', () => {
  const recs = getRecommendedNextProducts('golden-apple', ['golden-apple']);
  assert.equal(recs.relatedIdeas.length, 3);
  assert.ok(recs.relatedIdeas.some((r) => r.titleAr.includes('الماء')));
  assert.ok(recs.otherProducts.every((p) => p.id !== 'golden-apple'));
  assert.equal(recs.otherProducts.length, 3);
});
