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
    } else if (name === 'data.js') {
      out.push(full);
    }
  }
  return out;
}

function loadData(file) {
  const content = fs.readFileSync(file, 'utf8');
  const sandbox = { window: {}, quizData: undefined, module: { exports: {} }, exports: {} };
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(content, sandbox, { filename: file, timeout: 1000 });
  return sandbox.window.quizData || sandbox.quizData || sandbox.module.exports;
}

function titleFromPath(file) {
  const parts = path.relative(rootDir, file).split(path.sep);
  return parts.slice(0, -1).join(' / ');
}

function normalizeQuestion(q) {
  let changed = false;
  if (!q || typeof q !== 'object') return { changed, q };

  if (q.type === 'choice' || q.type === 'multiple-choice' || q.type === 'multiple_choice') {
    q.type = 'multiple';
    changed = true;
  }
  if (q.type === 'true-false' || q.type === 'true_false' || q.type === 'tf') {
    q.type = 'truefalse';
    changed = true;
  }
  if (q.type === 'fill' || q.type === 'short_answer') {
    q.type = 'short';
    changed = true;
  }
  if (q.type === 'writing') {
    q.type = 'essay';
    changed = true;
  }

  if (q.type === 'multiple') {
    if (q.correct === undefined && q.answer !== undefined) {
      q.correct = q.answer;
      changed = true;
    }
    if (typeof q.correct === 'string' && /^[A-D]$/i.test(q.correct.trim())) {
      q.correct = q.correct.trim().toUpperCase().charCodeAt(0) - 65;
      changed = true;
    }
  }

  if (q.type === 'truefalse') {
    if (!Array.isArray(q.options) && Array.isArray(q.statements)) {
      q.options = q.statements;
      changed = true;
    }
    if (!Array.isArray(q.correctAnswers) && Array.isArray(q.correct)) {
      q.correctAnswers = q.correct;
      changed = true;
    }
    if (Array.isArray(q.correctAnswers)) {
      const normalized = q.correctAnswers.map(value => {
        if (typeof value === 'string') return /^(true|đúng|dung|d|yes)$/i.test(value.trim());
        return value === true;
      });
      if (JSON.stringify(normalized) !== JSON.stringify(q.correctAnswers)) {
        q.correctAnswers = normalized;
        changed = true;
      }
      if (JSON.stringify(q.correct) !== JSON.stringify(q.correctAnswers)) {
        q.correct = q.correctAnswers;
        changed = true;
      }
    }
  }

  return { changed, q };
}

function writeData(file, data) {
  fs.writeFileSync(file, `window.quizData = ${JSON.stringify(data, null, 4)};\n`, 'utf8');
}

let changedFiles = 0;
for (const file of walk(rootDir)) {
  let data;
  try {
    data = loadData(file);
  } catch (_) {
    continue;
  }
  if (!data || typeof data !== 'object') continue;

  let changed = false;
  if (!data.title) {
    data.title = titleFromPath(file);
    changed = true;
  }
  if (!data.config || typeof data.config !== 'object') {
    data.config = {};
    changed = true;
  }
  if (!Number.isFinite(Number(data.config.testDuration))) {
    data.config.testDuration = 1200;
    changed = true;
  }
  if (Array.isArray(data.questions)) {
    data.questions.forEach(q => {
      const result = normalizeQuestion(q);
      if (result.changed) changed = true;
    });
  }

  if (changed) {
    writeData(file, data);
    changedFiles++;
    console.log(path.relative(rootDir, file).replace(/\\/g, '/'));
  }
}

console.log(`Changed files: ${changedFiles}`);
