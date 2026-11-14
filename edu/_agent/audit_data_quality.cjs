const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rootDir = path.resolve(__dirname, '..');

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (name === '_agent' || name === 'tailieu') continue;
      walk(full, out);
    } else if (name === 'data.js' || name === 'data.json') {
      out.push(full);
    }
  }
  return out;
}

function loadData(file) {
  const content = fs.readFileSync(file, 'utf8');
  if (!content.trim()) throw new Error('File rong');
  if (file.endsWith('.json')) return JSON.parse(content);

  const sandbox = {
    window: {},
    quizData: undefined,
    module: { exports: {} },
    exports: {}
  };
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(content, sandbox, { filename: file, timeout: 1000 });
  return sandbox.window.quizData || sandbox.quizData || sandbox.module.exports;
}

function normalizeType(type) {
  const map = {
    choice: 'multiple',
    'multiple-choice': 'multiple',
    multiple_choice: 'multiple',
    tf: 'truefalse',
    true_false: 'truefalse',
    'true-false': 'truefalse',
    short_answer: 'short',
    fill: 'short',
    writing: 'essay'
  };
  return map[type] || type;
}

function isPlaceholderText(text) {
  const value = String(text || '').trim();
  if (!value) return true;
  return /^(dap an|option|phuong an|cau hoi|question|\.\.\.)$/i.test(removeMarks(value));
}

function removeMarks(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function validateQuestion(q, index) {
  const issues = [];
  const type = normalizeType(q.type);
  const label = `Cau ${index + 1}`;

  if (!type) issues.push(`${label}: thieu type`);
  if (!['multiple', 'truefalse', 'short', 'essay'].includes(type)) {
    issues.push(`${label}: type khong ho tro "${q.type}"`);
  }
  if (!q.question || String(q.question).trim().length < 8) {
    issues.push(`${label}: noi dung cau hoi rong/qua ngan`);
  }

  if (type === 'multiple') {
    const options = Array.isArray(q.options) ? q.options : [];
    const correct = q.correct ?? q.answer;
    const optionSet = options.map(o => String(o).trim().toUpperCase()).join('|');
    if (options.length < 2) issues.push(`${label}: trac nghiem thieu options`);
    if (options.some(isPlaceholderText)) issues.push(`${label}: co phuong an rong/placeholder`);
    if (optionSet === 'A|B|C|D' && /cau hoi thuong xuyen|placeholder|demo|cau hoi|question/i.test(removeMarks(q.question))) {
      issues.push(`${label}: co phuong an rong/placeholder`);
    }
    if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) {
      issues.push(`${label}: correct khong hop le`);
    }
    if (options.length > 0 && new Set(options.map(o => String(o).trim())).size !== options.length) {
      issues.push(`${label}: phuong an bi trung`);
    }
  } else if (type === 'truefalse') {
    const options = Array.isArray(q.options) ? q.options : [];
    const answers = Array.isArray(q.correctAnswers) ? q.correctAnswers : (Array.isArray(q.correct) ? q.correct : []);
    if (options.length < 2) issues.push(`${label}: Dung/Sai thieu phat bieu`);
    if (options.some(isPlaceholderText)) issues.push(`${label}: co phat bieu rong/placeholder`);
    if (answers.length !== options.length) issues.push(`${label}: so dap an Dung/Sai khong khop so phat bieu`);
    if (answers.some(a => typeof a !== 'boolean')) issues.push(`${label}: dap an Dung/Sai phai la boolean`);
  } else if (type === 'short') {
    const correct = q.correct ?? q.answer;
    if (correct === undefined || correct === null || String(correct).trim() === '') {
      issues.push(`${label}: tra loi ngan thieu dap an`);
    }
  }

  return issues;
}

function validateFile(file) {
  const rel = path.relative(rootDir, file).replace(/\\/g, '/');
  const issues = [];
  let data = null;
  let questionCount = 0;

  try {
    data = loadData(file);
  } catch (error) {
    return { file: rel, severity: 'fatal', questionCount, issues: [`Khong parse duoc: ${error.message}`] };
  }

  if (!data || typeof data !== 'object') {
    return { file: rel, severity: 'fatal', questionCount, issues: ['Khong co object quizData'] };
  }
  if (!data.title || String(data.title).trim().length < 3) issues.push('Thieu title');
  if (!data.config || typeof data.config !== 'object') issues.push('Thieu config');
  if (!data.config?.testDuration || !Number.isFinite(Number(data.config.testDuration))) issues.push('Thieu testDuration hop le');
  if (!Array.isArray(data.questions)) {
    return { file: rel, severity: 'fatal', questionCount, issues: [...issues, 'Thieu mang questions'] };
  }

  questionCount = data.questions.length;
  if (questionCount === 0) issues.push('Mang questions rong');
  if (questionCount === 1 && /cau hoi thuong xuyen|placeholder|demo|test/i.test(removeMarks(data.questions[0]?.question))) {
    issues.push('Noi dung co ve la placeholder/demo, khong phai de that');
  }
  if (questionCount < 5) issues.push(`So cau qua it (${questionCount})`);

  data.questions.forEach((q, index) => {
    issues.push(...validateQuestion(q || {}, index));
  });

  const severity = issues.some(i => /rong|Khong parse|Thieu mang|placeholder|qua it|thieu options|correct khong hop le/i.test(i))
    ? 'error'
    : (issues.length ? 'warn' : 'ok');

  return { file: rel, severity, questionCount, issues };
}

const results = walk(rootDir).map(validateFile).sort((a, b) => {
  const order = { fatal: 0, error: 1, warn: 2, ok: 3 };
  return order[a.severity] - order[b.severity] || a.file.localeCompare(b.file);
});

const reportPath = path.join(__dirname, 'data_quality_report.json');
fs.writeFileSync(reportPath, JSON.stringify(results, null, 2), 'utf8');

const bad = results.filter(r => r.severity !== 'ok');
console.log(`Scanned ${results.length} data files.`);
console.log(`Problem files: ${bad.length}`);
for (const item of bad.slice(0, 200)) {
  console.log(`\n[${item.severity}] ${item.file} (${item.questionCount} cau)`);
  item.issues.slice(0, 12).forEach(issue => console.log(`- ${issue}`));
  if (item.issues.length > 12) console.log(`- ... ${item.issues.length - 12} loi khac`);
}
console.log(`\nFull report: ${reportPath}`);
