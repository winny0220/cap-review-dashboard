import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SUBJECT_LINKS,
  getSubjectAskAction,
  getSubjectExtraLinks,
} from '../../src/config/links.js';
import { SUBJECTS } from '../../src/data/constants.js';

function extractCssVar(cssText, varName) {
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = cssText.match(new RegExp(`${escaped}\\s*:\\s*([^;]+);`));
  return match ? match[1].trim().toUpperCase() : null;
}

test('自然已清空網址改為準備中，國文維持「去提問」與「查辭典」', () => {
  assert.equal(SUBJECT_LINKS.science.askUrl, '');
  assert.deepEqual(getSubjectAskAction('science'), {
    subjectId: 'science',
    available: false,
    label: '準備中',
    url: null,
  });
  assert.deepEqual(getSubjectExtraLinks('science'), []);

  const chineseAsk = getSubjectAskAction('chinese');
  assert.equal(chineseAsk.available, true);
  assert.equal(chineseAsk.label, '去提問');
  assert.equal(
    chineseAsk.url,
    'https://notebooklm.google.com/notebook/0d9a0a4b-2aed-4643-b8a4-9e9e24a948c6',
  );
  assert.deepEqual(getSubjectExtraLinks('chinese'), [
    {
      id: 'dictionary',
      label: '查辭典',
      url: 'https://dict.concised.moe.edu.tw/',
    },
  ]);
});

test('主要動作按鈕色 --accent-primary 與國文科目色及五科色票明確區分，不再撞磚紅', () => {
  const tokensCss = fs.readFileSync(path.resolve('src', 'styles', 'tokens.css'), 'utf8');
  const accentPrimary = extractCssVar(tokensCss, '--accent-primary');
  const subjectChinese = extractCssVar(tokensCss, '--subject-chinese');

  assert.ok(accentPrimary, 'tokens.css 必須定義 --accent-primary');
  assert.ok(subjectChinese, 'tokens.css 必須定義 --subject-chinese');
  assert.notEqual(accentPrimary, '#B4533C', '--accent-primary 不應維持原本易與國文混淆的磚紅色');
  assert.notEqual(accentPrimary, subjectChinese, '--accent-primary 不可與國文色相同');

  for (const subject of SUBJECTS) {
    assert.notEqual(
      accentPrimary,
      subject.color.toUpperCase(),
      `--accent-primary 不應與 ${subject.label} 色票撞色`,
    );
  }
});

test('新增／編輯表單照片預覽 max-height 限制在 120px 以內，避免將「移除照片」推至捲動區外', () => {
  const componentsCss = fs.readFileSync(path.resolve('src', 'styles', 'components.css'), 'utf8');
  const previewBlockMatch = componentsCss.match(/\.form-photo-preview\s*\{([^}]+)\}/);
  assert.ok(previewBlockMatch, 'components.css 必須定義 .form-photo-preview 規則');

  const maxHeightMatch = previewBlockMatch[1].match(/max-height\s*:\s*(\d+)px/);
  assert.ok(maxHeightMatch, '.form-photo-preview 必須設定 px 單位的 max-height');

  const maxHeightPx = Number(maxHeightMatch[1]);
  assert.ok(
    maxHeightPx > 0 && maxHeightPx <= 120,
    `.form-photo-preview max-height 應 <= 120px，目前為 ${maxHeightPx}px`,
  );
});
