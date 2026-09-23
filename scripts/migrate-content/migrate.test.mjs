import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  ARTICLES_DIR,
  SCHEMA_VERSION,
  buildManifest,
  deserializeManifest,
  extractTitle,
  hashBuffer,
  listRootArticles,
  makeStableId,
  parseArticleFilename,
  serializeManifest,
  validateManifest,
} from './lib.mjs';
import { migrate, parseArgs, rollback, verify } from './migrate.mjs';

const FIXED_NOW = new Date('2026-10-23T14:53:56.000Z');

function makeTempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'yjkr-migrate-'));
}

function writeLegacyArticle(root, filename, content) {
  fs.writeFileSync(path.join(root, filename), content, 'utf8');
}

function sampleArticle(title, marker = '独占') {
  return `${title}✅ 信誉平台：example ✅${marker}\n\n正文段落\n`;
}

test('parseArticleFilename handles category-prefixed and unprefixed names', () => {
  assert.deepEqual(
    parseArticleFilename('{2024知识导航版：快3所有计划平台攻略发布官网-鸿闻.md'),
    {
      originalFilename: '{2024知识导航版：快3所有计划平台攻略发布官网-鸿闻.md',
      category: '2024知识导航版',
      titleFromFilename: '快3所有计划平台攻略发布官网',
      source: '鸿闻',
    },
  );
  assert.deepEqual(
    parseArticleFilename('{2026专业专题站大发老师计划单带回血技巧-顺丰直播.md'),
    {
      originalFilename: '{2026专业专题站大发老师计划单带回血技巧-顺丰直播.md',
      category: null,
      titleFromFilename: '2026专业专题站大发老师计划单带回血技巧',
      source: '顺丰直播',
    },
  );
  // Hyphens inside the title do not confuse source extraction (last hyphen wins).
  assert.equal(
    parseArticleFilename('{2026专题：A-B计划-澎湃刊登.md').titleFromFilename,
    'A-B计划',
  );
});

test('parseArticleFilename rejects malformed inputs', () => {
  assert.throws(() => parseArticleFilename('plain.txt'), /expected \.md/);
  assert.throws(() => parseArticleFilename('no-brace.md'), /leading/);
  assert.throws(() => parseArticleFilename('{no-source.md'), /Empty source tag/);
  assert.throws(() => parseArticleFilename('{标题-.md'), /Cannot extract source/);
  assert.throws(() => parseArticleFilename('{：标题-来源.md'), /Empty title/);
  assert.throws(() => parseArticleFilename(null), /expected \.md/);
});

test('extractTitle reads the first line up to the checkmark and falls back cleanly', () => {
  assert.equal(extractTitle(sampleArticle('大发回血一对一'), 'fallback'), '大发回血一对一');
  assert.equal(extractTitle('\r\n\r\n  标题二  ✅ 其他\r\n正文', 'fallback'), '标题二');
  assert.equal(extractTitle('   ', 'fallback'), 'fallback');
  assert.equal(extractTitle('✅ 只有标记', 'fallback'), 'fallback');
  assert.equal(extractTitle('A   B ✅ x', 'fallback'), 'A B');
});

test('hashBuffer and makeStableId are deterministic and collision-aware', () => {
  const digest = hashBuffer(Buffer.from('hello', 'utf8'));
  assert.equal(
    digest,
    '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
  );
  assert.equal(makeStableId(digest), 'art-2cf24dba5fb0');
  const used = new Set(['art-2cf24dba5fb0']);
  assert.equal(makeStableId(digest, used), 'art-2cf24dba5fb0a30');
  assert.throws(() => makeStableId('not-a-hash'), /Invalid SHA-256/);
});

test('buildManifest/validateManifest serialize deterministically and enforce schema', () => {
  const entry = {
    id: 'art-abcdef123456',
    originalFilename: '{2026：标题-来源.md',
    path: `${ARTICLES_DIR}/art-abcdef123456.md`,
    sha256: 'a'.repeat(64),
    title: '标题',
    source: '来源',
    category: '2026',
    size: 12,
  };
  const manifest = buildManifest(FIXED_NOW.toISOString(), [entry]);
  assert.equal(manifest.schemaVersion, SCHEMA_VERSION);
  assert.equal(manifest.count, 1);
  const text = serializeManifest(manifest);
  assert.equal(deserializeManifest(text).articles[0].id, entry.id);

  assert.throws(() => deserializeManifest('{bad json'), /not valid JSON/);
  assert.throws(() => validateManifest({ ...manifest, schemaVersion: 99 }), /schemaVersion/);
  assert.throws(() => validateManifest({ ...manifest, articles: {} }), /must be an array/);
  assert.throws(() => validateManifest({ ...manifest, count: 2 }), /count/);
  assert.throws(() => validateManifest({ ...manifest, articles: [entry, entry] }), /duplicate id/);
  assert.throws(
    () => validateManifest({ ...manifest, articles: [{ ...entry, sha256: 'xyz' }] }),
    /invalid sha256/,
  );
  assert.throws(
    () => validateManifest({ ...manifest, articles: [{ ...entry, source: '' }] }),
    /missing string field/,
  );
});

test('parseArgs validates flags and root option', () => {
  assert.deepEqual(parseArgs([]), { root: parseArgs([]).root, check: false, rollback: false });
  assert.equal(parseArgs(['--check', '--root', 'tmp']).check, true);
  assert.equal(parseArgs(['--rollback']).rollback, true);
  assert.throws(() => parseArgs(['--root']), /requires a directory/);
  assert.throws(() => parseArgs(['--unknown']), /Unknown argument/);
  assert.throws(() => parseArgs(['--check', '--rollback']), /cannot be used together/);
});

test('migrate -> verify -> rollback round trip preserves original bytes', () => {
  const root = makeTempRoot();
  try {
    const nameA = '{2026专题：Alpha计划-来源甲.md';
    const nameB = '{2026无冒号版Beta计划-来源乙.md';
    const contentA = sampleArticle('Alpha计划', 'A');
    const contentB = sampleArticle('Beta计划', 'B');
    writeLegacyArticle(root, nameA, contentA);
    writeLegacyArticle(root, nameB, contentB);

    const manifest = migrate({ root, now: FIXED_NOW });
    assert.equal(manifest.count, 2);
    assert.equal(manifest.generatedAt, FIXED_NOW.toISOString());
    assert.equal(listRootArticles(root, fs).length, 0);
    assert.equal(fs.readdirSync(path.join(root, ARTICLES_DIR)).length, 2);

    const byName = new Map(manifest.articles.map((entry) => [entry.originalFilename, entry]));
    assert.equal(byName.get(nameA).title, 'Alpha计划');
    assert.equal(byName.get(nameA).source, '来源甲');
    assert.equal(byName.get(nameA).category, '2026专题');
    assert.equal(byName.get(nameB).category, null);
    assert.equal(byName.get(nameB).source, '来源乙');
    assert.equal(
      fs.readFileSync(path.join(root, byName.get(nameA).path), 'utf8'),
      contentA,
    );

    assert.equal(verify({ root }).count, 2);

    // Tampering with a migrated file must be detected.
    const tamperedPath = path.join(root, byName.get(nameA).path);
    fs.writeFileSync(tamperedPath, `${contentA}TAMPER`, 'utf8');
    assert.throws(() => verify({ root }), /Hash mismatch/);
    assert.throws(() => rollback({ root }), /failed hash verification/);

    // Restore and rollback cleanly.
    fs.writeFileSync(tamperedPath, contentA, 'utf8');
    assert.equal(rollback({ root }), 2);
    assert.equal(fs.existsSync(path.join(root, 'content')), false);
    assert.equal(fs.readFileSync(path.join(root, nameA), 'utf8'), contentA);
    assert.equal(fs.readFileSync(path.join(root, nameB), 'utf8'), contentB);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('migrate and verify reject empty or inconsistent baselines', () => {
  const root = makeTempRoot();
  try {
    assert.throws(() => migrate({ root, now: FIXED_NOW }), /No root-level Markdown/);
    assert.throws(() => verify({ root }), /Missing manifest/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('verify detects duplicate paths and unmigrated root articles', () => {
  const root = makeTempRoot();
  try {
    const name = '{2026专题：Gamma-来源.md';
    writeLegacyArticle(root, name, sampleArticle('Gamma'));
    const manifest = migrate({ root, now: FIXED_NOW });
    writeLegacyArticle(root, '{2026专题：Extra-来源.md', sampleArticle('Extra'));
    assert.throws(() => verify({ root }), /Unmigrated root-level/);
    assert.equal(verify({ root, allowRootArticles: true }).count, manifest.count);

    const manifestPath = path.join(root, 'content', 'manifest.json');
    const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    data.count = 2;
    data.articles[1] = { ...data.articles[0], id: 'art-dup', originalFilename: '{dup-来源.md' };
    fs.writeFileSync(manifestPath, serializeManifest(data), 'utf8');
    assert.throws(() => verify({ root, allowRootArticles: true }), /Duplicate destination path/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
