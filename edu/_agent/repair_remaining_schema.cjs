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

function load(file) {
  const sandbox = { window: {}, quizData: undefined, module: { exports: {} }, exports: {} };
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file, timeout: 1000 });
  return sandbox.window.quizData || sandbox.quizData || sandbox.module.exports;
}

function save(file, data) {
  fs.writeFileSync(file, `window.quizData = ${JSON.stringify(data, null, 4)};\n`, 'utf8');
}

function objectCorrectToArray(correct, length) {
  if (!correct || Array.isArray(correct) || typeof correct !== 'object') return null;
  return Array.from({ length }, (_, index) => correct[index] === true || correct[String(index)] === true);
}

function splitEmbeddedStatements(question) {
  const text = String(question || '');
  const paren = text.match(/^(.*?)(?:\(|:)\s*((?:\d+\s*[-.)]|[a-d]\s*[.)]).*)\)?\.?$/i);
  const source = paren ? paren[2] : text;
  const prefix = paren ? paren[1].trim().replace(/[:(]\s*$/, '') : text;

  const numberParts = [...source.matchAll(/(?:^|[;\s])(\d+)\s*[-.)]\s*([^;]+?)(?=(?:[;\s]\d+\s*[-.)])|$)/g)]
    .map(match => match[2].replace(/[).]\s*$/, '').trim())
    .filter(Boolean);
  if (numberParts.length >= 2) return { stem: prefix, options: numberParts };

  const letterParts = [...source.matchAll(/(?:^|[;\s])([a-d])\s*[.)]\s*([^;]+?)(?=(?:[;\s][a-d]\s*[.)])|$)/gi)]
    .map(match => match[2].replace(/[).]\s*$/, '').trim())
    .filter(Boolean);
  if (letterParts.length >= 2) return { stem: prefix, options: letterParts };

  return null;
}

let changedFiles = 0;
for (const file of walk(rootDir)) {
  let data;
  try { data = load(file); } catch (_) { continue; }
  if (!data || !Array.isArray(data.questions)) continue;

  let changed = false;
  for (const q of data.questions) {
    if (!q || q.type !== 'truefalse') continue;

    if (Array.isArray(q.options) && !Array.isArray(q.correctAnswers)) {
      const arr = objectCorrectToArray(q.correct, q.options.length);
      if (arr) {
        q.correctAnswers = arr;
        q.correct = arr;
        changed = true;
      }
    }

    if ((!Array.isArray(q.options) || q.options.length < 2) && Array.isArray(q.correctAnswers)) {
      const split = splitEmbeddedStatements(q.question);
      if (split && split.options.length === q.correctAnswers.length) {
        q.question = split.stem || q.question;
        q.options = split.options;
        q.correct = q.correctAnswers;
        changed = true;
      }
    }
  }

  if (changed) {
    save(file, data);
    changedFiles++;
    console.log(path.relative(rootDir, file).replace(/\\/g, '/'));
  }
}
console.log(`Changed files: ${changedFiles}`);
