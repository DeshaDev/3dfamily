import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLAGSHIP_STORE_PRODUCTS,
  MARKET_CURRENCIES,
  PRICING_OFFERS,
  buildCustomScenariosForGoal,
  buildPersonalizedStory,
  computeCreditsAfterPurchase,
  createPurchasedExperience,
  formatProductTitleForChild,
  getOfferPriceForCurrency,
  getProductById,
  getRecommendedNextProducts,
  isGoalCustomized,
  validateEducationalTopic,
  validateExperienceOrder,
  type ChildProfile,
} from './storyProductEngine';

const SAMI_PROFILE: ChildProfile = {
  name: 'سامي',
  age: 7,
  gender: 'boy',
  interest: 'كرة القدم',
  avatarUrl: '/sami.png',
  avatarLabel: 'سامي',
  hasCustomPhoto: false,
};

const LAYLA_PROFILE: ChildProfile = {
  name: 'ليلى',
  age: 6,
  gender: 'girl',
  interest: 'الرسم',
  avatarUrl: '/layla.png',
  avatarLabel: 'ليلى',
  hasCustomPhoto: false,
};

test('storefront catalog ships 4 flagship products and puts Story+Game FIRST as primary offer', () => {
  assert.equal(FLAGSHIP_STORE_PRODUCTS.length, 4);
  assert.equal(PRICING_OFFERS.length, 3);
  assert.equal(PRICING_OFFERS[0].id, 'story_plus_game');
  assert.equal(PRICING_OFFERS[0].recommended, true);
  assert.equal(PRICING_OFFERS[2].id, 'bundle_three');
  assert.equal(PRICING_OFFERS[2].isSecondaryBundle, true);
  assert.equal(MARKET_CURRENCIES.length, 4);
  assert.equal(getOfferPriceForCurrency('story_plus_game', 'SAR').formattedAr, '39 ر.س');
  assert.equal(getOfferPriceForCurrency('story_plus_game', 'EGP').formattedAr, '199 ج.م');
});

test('custom parent goal like food waste generates a genuinely different story and custom scenarios', () => {
  const foodWasteGoal = 'أريد تعليم طفلي عدم الإسراف في الطعام';
  assert.equal(isGoalCustomized('golden-apple', foodWasteGoal), true);
  assert.equal(
    isGoalCustomized('golden-apple', getProductById('golden-apple').defaultGoalAr),
    false,
  );

  const pages = buildPersonalizedStory('golden-apple', SAMI_PROFILE, foodWasteGoal, 'a');
  assert.equal(pages.length, 4);
  assert.ok(pages[0].bodyAr.includes('مائدة') || pages[0].headingAr.includes('مائدة'));
  assert.ok(!pages[0].headingAr.includes('البستان السحري'));
  assert.ok(pages[3].bodyAr.includes('كمية') || pages[3].bodyAr.includes('الكمية'));

  const scenarios = buildCustomScenariosForGoal(SAMI_PROFILE, foodWasteGoal);
  assert.equal(scenarios.length, 4);
  assert.ok(scenarios[0].situationAr.includes('بوفيه'));
});

test('educational topic guardrails allow safe goals and block unsafe/medical requests', () => {
  assert.equal(validateEducationalTopic('عدم الإسراف في الطعام واحترام النعمة').allowed, true);
  assert.equal(validateEducationalTopic('قصير').allowed, false);
  assert.equal(validateEducationalTopic('تشخيص طبي لحالة طفلي').allowed, false);
  assert.equal(validateEducationalTopic('تعليم العنف والسلاح').allowed, false);
});

test('personalizes titles and grammar for boy vs girl and separates parent notes from child body', () => {
  const sharing = getProductById('sharing-joy');
  assert.equal(formatProductTitleForChild(sharing, LAYLA_PROFILE), 'ليلى تتعلم المشاركة');
  assert.equal(formatProductTitleForChild(sharing, SAMI_PROFILE), 'سامي يتعلم المشاركة');

  const pages = buildPersonalizedStory('honesty-secret', LAYLA_PROFILE, undefined, 'b');
  assert.equal(pages.length, 4);
  assert.ok(pages[0].bodyAr.includes('ليلى'));
  assert.ok(pages[1].parentDesignNoteAr.includes('الضمير الداخلي'));
  assert.ok(!pages[1].bodyAr.includes('موعظة جاف'));
});

test('order validation rejects empty name and out-of-range age', () => {
  assert.equal(
    validateExperienceOrder({ childName: 'ا', childAge: 6, learningGoal: 'تعليم الأمانة والصدق' }).valid,
    false,
  );
  assert.equal(
    validateExperienceOrder({ childName: 'سامي', childAge: 18, learningGoal: 'تعليم الأمانة والصدق' }).valid,
    false,
  );
  assert.equal(
    validateExperienceOrder({ childName: 'سامي', childAge: 7, learningGoal: 'فهم فوائد الفواكه المتنوعة' }).valid,
    true,
  );
});

test('purchased experience generates tokenized cross-device share path and manages 3-pack credits', () => {
  const exp = createPurchasedExperience({
    productId: 'honesty-secret',
    offerId: 'bundle_three',
    currency: 'SAR',
    paymentStatus: 'paid',
    child: SAMI_PROFILE,
    learningGoal: 'تطبيق الأمانة والصدق',
    randomSuffix: '9X2A',
    accessToken: 'abc123token',
  });

  assert.equal(exp.id, 'EXP-9X2A');
  assert.equal(exp.shareUrlPath, '/?page=story-product&exp=EXP-9X2A&token=abc123token');
  assert.equal(exp.includesGame, true);
  assert.equal(exp.amountFormatted, '82 ر.س');
  assert.equal(computeCreditsAfterPurchase(0, 'bundle_three', false), 2);
  assert.equal(computeCreditsAfterPurchase(2, 'story_plus_game', true), 1);
});

test('smart next-topic recommendations consider age, purchased history, and game score', () => {
  const recs = getRecommendedNextProducts('golden-apple', ['golden-apple', 'honesty-secret'], {
    childAge: 6,
    gameScore: 2,
    gameMaxScore: 6,
  });
  assert.equal(recs.relatedIdeas.length, 3);
  assert.ok(recs.relatedIdeas[0].reasonAr.length > 5);
  assert.deepEqual(
    recs.otherProducts.map((p) => p.id).sort(),
    ['clean-teeth', 'sharing-joy'],
  );
});
