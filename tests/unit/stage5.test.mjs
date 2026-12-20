import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const EXPECTED_CHINESE_URL =
  'https://notebooklm.google.com/notebook/0d9a0a4b-2aed-4643-b8a4-9e9e24a948c6';
const EXPECTED_SCIENCE_URL =
  'https://notebooklm.google.com/notebook/d21cbeb9-492a-408a-a1e7-924107193198';
const EXPECTED_DICT_URL = 'https://dict.concised.moe.edu.tw/';

async function loadLinksModule() {
  return import('../../src/config/links.js');
}

function collectFilesRecursively(dirPath) {
  const result = [];
  if (!fs.existsSync(dirPath)) return result;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      result.push(...collectFilesRecursively(fullPath));
    } else if (entry.isFile()) {
      result.push(fullPath);
    }
  }
  return result;
}

test('SUBJECT_LINKS 涵蓋五科且僅國文具 NotebookLM 與查辭典網址，英數自社為空', async () => {
  const { SUBJECT_LINKS } = await loadLinksModule();

  assert.deepEqual(Object.keys(SUBJECT_LINKS), [
    'chinese',
    'english',
    'math',
    'science',
    'social',
  ]);

  assert.equal(SUBJECT_LINKS.chinese.askUrl, EXPECTED_CHINESE_URL);
  assert.equal(SUBJECT_LINKS.science.askUrl, '');
  assert.equal(SUBJECT_LINKS.english.askUrl, '');
  assert.equal(SUBJECT_LINKS.math.askUrl, '');
  assert.equal(SUBJECT_LINKS.social.askUrl, '');

  assert.deepEqual(SUBJECT_LINKS.chinese.extraLinks, [
    {
      id: 'dictionary',
      label: '查辭典',
      url: EXPECTED_DICT_URL,
    },
  ]);
  assert.deepEqual(SUBJECT_LINKS.english.extraLinks, []);
  assert.deepEqual(SUBJECT_LINKS.math.extraLinks, []);
  assert.deepEqual(SUBJECT_LINKS.science.extraLinks, []);
  assert.deepEqual(SUBJECT_LINKS.social.extraLinks, []);
});

test('所有外部網址集中在 src/config/links.js 且設定物件已凍結防誤改', async () => {
  const { SUBJECT_LINKS } = await loadLinksModule();

  assert.equal(Object.isFrozen(SUBJECT_LINKS), true);
  for (const subjectId of Object.keys(SUBJECT_LINKS)) {
    assert.equal(Object.isFrozen(SUBJECT_LINKS[subjectId]), true);
    assert.equal(Object.isFrozen(SUBJECT_LINKS[subjectId].extraLinks), true);
  }

  const configPath = path.resolve('src', 'config', 'links.js');
  const filesToInspect = [
    path.resolve('index.html'),
    ...collectFilesRecursively(path.resolve('src')),
  ].filter((filePath) => path.resolve(filePath) !== configPath);

  for (const filePath of filesToInspect) {
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(
      content.includes('notebooklm.google.com'),
      false,
      `${filePath} 不應直接寫死 NotebookLM 網址`,
    );
    assert.equal(
      content.includes('dict.concised.moe.edu.tw'),
      false,
      `${filePath} 不應直接寫死辭典網址`,
    );
  }
});

test('isValidExternalUrl 只允許 https://，http:// 與非法值皆回傳 false', async () => {
  const { isValidExternalUrl } = await loadLinksModule();

  assert.equal(isValidExternalUrl(EXPECTED_CHINESE_URL), true);
  assert.equal(isValidExternalUrl(EXPECTED_SCIENCE_URL), true);
  assert.equal(isValidExternalUrl(EXPECTED_DICT_URL), true);

  // http:// 必須回傳 false（只允許 https://）
  assert.equal(isValidExternalUrl('http://dict.concised.moe.edu.tw/'), false);
  assert.equal(isValidExternalUrl('http://notebooklm.google.com/notebook/abc'), false);
  assert.equal(isValidExternalUrl('http://example.com'), false);

  // 空白、非字串與不安全協議皆回傳 false
  assert.equal(isValidExternalUrl(''), false);
  assert.equal(isValidExternalUrl('   '), false);
  assert.equal(isValidExternalUrl(null), false);
  assert.equal(isValidExternalUrl(undefined), false);
  assert.equal(isValidExternalUrl('javascript:alert(1)'), false);
  assert.equal(isValidExternalUrl('ftp://example.com'), false);
  assert.equal(isValidExternalUrl('not-a-valid-url'), false);
  assert.equal(isValidExternalUrl('https://'), false);
});

test('getSubjectAskAction 依設定回傳「去提問」或「準備中」', async () => {
  const { getSubjectAskAction } = await loadLinksModule();

  assert.deepEqual(getSubjectAskAction('chinese'), {
    subjectId: 'chinese',
    available: true,
    label: '去提問',
    url: EXPECTED_CHINESE_URL,
  });

  for (const pendingSubject of ['english', 'math', 'science', 'social']) {
    assert.deepEqual(getSubjectAskAction(pendingSubject), {
      subjectId: pendingSubject,
      available: false,
      label: '準備中',
      url: null,
    });
  }

  assert.deepEqual(getSubjectAskAction('unknown'), {
    subjectId: 'unknown',
    available: false,
    label: '準備中',
    url: null,
  });

  // 若設定檔誤填 http:// 網址，亦視為未就緒（準備中）
  const httpOnlyConfig = {
    english: { askUrl: 'http://notebooklm.google.com/notebook/insecure', extraLinks: [] },
  };
  assert.deepEqual(getSubjectAskAction('english', httpOnlyConfig), {
    subjectId: 'english',
    available: false,
    label: '準備中',
    url: null,
  });
});

test('getSubjectExtraLinks 正確回傳國文查辭典並過濾非 https 網址', async () => {
  const { getSubjectExtraLinks } = await loadLinksModule();

  assert.deepEqual(getSubjectExtraLinks('chinese'), [
    {
      id: 'dictionary',
      label: '查辭典',
      url: EXPECTED_DICT_URL,
    },
  ]);

  for (const subjectId of ['english', 'math', 'science', 'social', 'unknown']) {
    assert.deepEqual(getSubjectExtraLinks(subjectId), []);
  }

  const mixedConfig = {
    chinese: {
      askUrl: EXPECTED_CHINESE_URL,
      extraLinks: [
        { id: 'insecure', label: '不安全連結', url: 'http://dict.concised.moe.edu.tw/' },
        { id: 'empty', label: '空連結', url: '' },
        { id: 'valid', label: '安全辭典', url: EXPECTED_DICT_URL },
      ],
    },
  };
  assert.deepEqual(getSubjectExtraLinks('chinese', mixedConfig), [
    { id: 'valid', label: '安全辭典', url: EXPECTED_DICT_URL },
  ]);
});

test('getAllSubjectResourceGroups 反映五科順序與單點設定檔更新', async () => {
  const { getAllSubjectResourceGroups } = await loadLinksModule();

  const defaultGroups = getAllSubjectResourceGroups();
  assert.equal(defaultGroups.length, 5);
  assert.deepEqual(
    defaultGroups.map((group) => group.subject.id),
    ['chinese', 'english', 'math', 'science', 'social'],
  );
  assert.deepEqual(
    defaultGroups.map((group) => group.askAction.available),
    [true, false, false, false, false],
  );
  assert.equal(defaultGroups[0].extraLinks.length, 1);

  // 模擬只修改單一設定檔：替英文與自然補上網址、將國文暫時清空
  const updatedConfig = {
    chinese: {
      askUrl: '',
      extraLinks: [{ id: 'dictionary', label: '查辭典', url: EXPECTED_DICT_URL }],
    },
    english: {
      askUrl: 'https://notebooklm.google.com/notebook/english-ready-demo',
      extraLinks: [],
    },
    math: { askUrl: '', extraLinks: [] },
    science: { askUrl: EXPECTED_SCIENCE_URL, extraLinks: [] },
    social: { askUrl: '', extraLinks: [] },
  };

  const updatedGroups = getAllSubjectResourceGroups(updatedConfig);
  const chineseGroup = updatedGroups.find((group) => group.subject.id === 'chinese');
  const englishGroup = updatedGroups.find((group) => group.subject.id === 'english');
  const scienceGroup = updatedGroups.find((group) => group.subject.id === 'science');

  assert.equal(chineseGroup.askAction.available, false);
  assert.equal(chineseGroup.askAction.label, '準備中');
  assert.equal(chineseGroup.askAction.url, null);
  assert.equal(englishGroup.askAction.available, true);
  assert.equal(englishGroup.askAction.label, '去提問');
  assert.equal(
    englishGroup.askAction.url,
    'https://notebooklm.google.com/notebook/english-ready-demo',
  );
  assert.equal(scienceGroup.askAction.available, true);
  assert.equal(scienceGroup.askAction.label, '去提問');
  assert.equal(scienceGroup.askAction.url, EXPECTED_SCIENCE_URL);
});
