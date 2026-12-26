import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gasDir = path.resolve(__dirname, '..', 'gas');

function loadGasScript(filename, context) {
  const html = fs.readFileSync(path.join(gasDir, filename), 'utf8');
  const match = html.match(/<script>([\s\S]*?)<\/script>/i);
  if (!match) throw new Error(`No <script> block found in ${filename}`);
  vm.runInContext(match[1], context, { filename });
}

function createStudioContext() {
  const sandbox = { console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  loadGasScript('Presets.html', ctx);
  loadGasScript('SkillGenerator.html', ctx);
  loadGasScript('PreviewRenderer.html', ctx);
  return ctx;
}

test('sanitizeSkillSlug produces clean lowercase kebab-case', () => {
  const ctx = createStudioContext();
  const { sanitizeSkillSlug } = ctx.StudioPresets;

  assert.equal(sanitizeSkillSlug('Ms. Patel Grade 5 Studio!'), 'ms-patel-grade-5-studio');
  assert.equal(sanitizeSkillSlug('   ---   '), 'classroom-aesthetic');
  assert.equal(sanitizeSkillSlug('STEM_Math / Science 2026'), 'stem-math-science-2026');
});

test('computeContrastRatio matches WCAG reference values', () => {
  const ctx = createStudioContext();
  const { computeContrastRatio, getContrastGrade } = ctx.StudioPresets;

  assert.equal(computeContrastRatio('#000000', '#FFFFFF'), 21);
  assert.equal(computeContrastRatio('#FFFFFF', '#FFFFFF'), 1);

  const aaa = getContrastGrade(computeContrastRatio('#111827', '#FFFFFF'));
  assert.equal(aaa.level, 'AAA');
  assert.equal(aaa.pass, true);

  const fail = getContrastGrade(computeContrastRatio('#94A3B8', '#FFFFFF'));
  assert.equal(fail.pass, false);
});

test('generateSkillMarkdown outputs valid YAML frontmatter and all three artifact sections', () => {
  const ctx = createStudioContext();
  const profile = ctx.StudioPresets.getDefaultProfile();
  profile.meta.skillName = 'Mr. Jerred Grade 8 Inquiry';
  profile.meta.skillSlug = 'mr-jerred-grade-8-inquiry';
  profile.meta.teacherName = 'Mr. Jerred';
  profile.handouts.enabledTypes = ['guided-notes', 'lab-sheet'];
  profile.slides.enabledTypes = ['lesson-hook', 'worked-example'];
  profile.websites.enabledTypes = ['unit-hub', 'study-guide'];

  const md = ctx.StudioSkillGenerator.generateSkillMarkdown(profile);

  assert.match(md, /^---\nname: mr-jerred-grade-8-inquiry\ndescription: >-/);
  assert.match(md, /## 2\. Core Visual System \(Design Tokens\)/);
  assert.match(md, /--color-primary: #0F766E;/);
  assert.match(md, /### Enabled Handout Types[\s\S]*\*\*Guided Notes\*\*[\s\S]*\*\*Lab \/ Inquiry Sheet\*\*/);
  assert.match(md, /### Enabled Slide Types[\s\S]*\*\*Lesson Hook \/ Agenda\*\*[\s\S]*\*\*Worked Example\*\*/);
  assert.match(md, /### Enabled Website Types[\s\S]*\*\*Unit Hub \/ Course Home\*\*[\s\S]*\*\*Interactive Study Guide\*\*/);
  assert.match(md, /US\/Canadian Letter \(8\.5 × 11 in\)/);
});

test('validateGeminiExtraction clamps invalid values and auto-fixes low text contrast', () => {
  const ctx = createStudioContext();
  const base = ctx.StudioPresets.getDefaultProfile();

  const result = ctx.StudioPresets.validateGeminiExtraction(
    {
      rationale: 'Soft pastel worksheet',
      archetype: 'nonexistent-vibe',
      palette: {
        primary: '#123456',
        background: '#FFFFFF',
        text: '#EEEEEE', // intentionally unreadable on white
      },
      cornerRadius: 999,
      formality: -3,
      fontPairing: 'clean-stem',
    },
    base
  );

  assert.equal(result.patch.archetype, base.personality.archetype);
  assert.equal(result.patch.cornerRadius, 20);
  assert.equal(result.patch.formality, 1);
  assert.equal(result.patch.fontPairing, 'clean-stem');
  assert.equal(result.patch.palette.text, '#111827');
  assert.ok(result.warnings.length > 0);
});

test('PreviewRenderer generates handout, slide, and website HTML without throwing', () => {
  const ctx = createStudioContext();
  const profile = ctx.StudioPresets.getDefaultProfile();

  const handout = ctx.StudioPreview.renderHandoutPreview(profile, 'lab-sheet', true);
  assert.match(handout, /grayscale\(100%\)/);
  assert.match(handout, /Trial Data Table/);

  const slide = ctx.StudioPreview.renderSlidePreview(profile, 'worked-example');
  assert.match(slide, /Worked Example/);
  assert.match(slide, /Back-of-Room Ready/);

  const site = ctx.StudioPreview.renderWebsitePreview(profile, 'unit-hub', false);
  assert.match(site, /classroom\.sd76\.ab\.ca\//);
});
