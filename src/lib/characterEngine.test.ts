import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARABIC_CHARACTERS,
  buildNanoBananaPrompt,
  computeFamilySheetLayout,
  filterCharacters,
  validateGenerationRequest,
} from './characterEngine';

test('ARABIC_CHARACTERS defines Sami and all four family characters', () => {
  assert.equal(ARABIC_CHARACTERS.length, 5);
  const ids = ARABIC_CHARACTERS.map((c) => c.id);
  assert.deepEqual(ids, ['sami', 'boy', 'girl', 'father', 'mother']);
  const sami = ARABIC_CHARACTERS.find((c) => c.id === 'sami');
  assert.equal(sami?.nameAr, 'سامي');
  assert.equal(sami?.backdropHex, '#FFFFFF');
  assert.ok(sami?.subjectPromptEn.toLowerCase().includes('plaid'));
  const mother = ARABIC_CHARACTERS.find((c) => c.id === 'mother');
  assert.ok(mother?.roleAr.includes('محجبة'));
  assert.ok(mother?.subjectPromptEn.toLowerCase().includes('hijab'));
});

test('filterCharacters filters by children, parents, and all', () => {
  assert.equal(filterCharacters(ARABIC_CHARACTERS, 'all').length, 5);
  const children = filterCharacters(ARABIC_CHARACTERS, 'children');
  assert.equal(children.length, 3);
  assert.deepEqual(
    children.map((c) => c.id),
    ['sami', 'boy', 'girl'],
  );

  const parents = filterCharacters(ARABIC_CHARACTERS, 'parents');
  assert.equal(parents.length, 2);
  assert.deepEqual(
    parents.map((c) => c.id),
    ['father', 'mother'],
  );
});

test('buildNanoBananaPrompt includes bespoke gouache style, character specifics, expression, background, and custom note', () => {
  const prompt = buildNanoBananaPrompt({
    targetId: 'mother',
    artStyleId: 'gouache_storybook',
    expressionId: 'celebrate',
    backgroundId: 'transparent_cutout',
    resolution: '2K',
    aspectRatio: '3:4',
    customNote: 'holding a small wooden star',
  });

  assert.ok(prompt.includes('gouache'));
  assert.ok(prompt.includes('hijab'));
  assert.ok(prompt.includes('clapping'));
  assert.ok(prompt.includes('transparent background'));
  assert.ok(prompt.includes('holding a small wooden star'));

  const otsimoPrompt = buildNanoBananaPrompt({
    targetId: 'boy',
    artStyleId: 'otsimo_soft',
    expressionId: 'happy_wave',
    backgroundId: 'pastel_solid',
    resolution: '2K',
    aspectRatio: '3:4',
  });
  assert.ok(otsimoPrompt.includes('Otsimo'));
});

test('buildNanoBananaPrompt builds cohesive 4-member family prompt', () => {
  const prompt = buildNanoBananaPrompt({
    targetId: 'family',
    expressionId: 'happy_wave',
    backgroundId: 'classroom_soft',
    resolution: '4K',
    aspectRatio: '16:9',
  });

  assert.ok(prompt.includes('Arab family of four'));
  assert.ok(prompt.includes('father'));
  assert.ok(prompt.includes('hijabi mother'));
  assert.ok(prompt.includes('boy'));
  assert.ok(prompt.includes('girl'));
});

test('validateGenerationRequest rejects invalid resolutions and oversized custom notes', () => {
  assert.equal(
    validateGenerationRequest({
      targetId: 'boy',
      expressionId: 'happy_wave',
      backgroundId: 'pastel_solid',
      resolution: '1K',
      aspectRatio: '3:4',
    }).valid,
    true,
  );

  // Nano Banana 3 does not support 512 resolution
  assert.equal(
    validateGenerationRequest({
      targetId: 'boy',
      expressionId: 'happy_wave',
      backgroundId: 'pastel_solid',
      resolution: '512' as unknown as '1K',
      aspectRatio: '3:4',
    }).valid,
    false,
  );

  assert.equal(
    validateGenerationRequest({
      targetId: 'girl',
      expressionId: 'reading_learn',
      backgroundId: 'pure_white',
      resolution: '2K',
      aspectRatio: '1:1',
      customNote: 'أ'.repeat(245),
    }).valid,
    false,
  );
});

test('computeFamilySheetLayout lays out 4 non-overlapping tiles inside canvas bounds', () => {
  const rects = computeFamilySheetLayout(2400, 1350, 4, true);
  assert.equal(rects.length, 4);

  for (let i = 0; i < rects.length; i++) {
    assert.ok(rects[i].x > 0);
    assert.ok(rects[i].width > 300);
    assert.ok(rects[i].x + rects[i].width < 2400);
    assert.ok(rects[i].y + rects[i].height < 1350);
    if (i > 0) {
      assert.ok(rects[i].x > rects[i - 1].x + rects[i - 1].width);
    }
  }
});
