const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '_agent' || entry.name === 'tailieu') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name === 'data.js') out.push(full);
  }
  return out;
}

function loadQuizData(file) {
  const code = fs.readFileSync(file, 'utf8');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: file });
  return sandbox.window.quizData || sandbox.quizData;
}

function extractOriginalAnswer(question) {
  const text = String(question || '');
  const match = text.match(/Đáp án đúng gốc là\s+"([^"]+)"/i);
  return match ? match[1].trim() : '';
}

let changedFiles = 0;
let changedQuestions = 0;

for (const file of walk(root)) {
  const data = loadQuizData(file);
  if (!data || !Array.isArray(data.questions)) continue;

  let changed = false;
  for (const question of data.questions) {
    if (question.type !== 'short') continue;
    const originalAnswer = extractOriginalAnswer(question.question);
    if (!originalAnswer) continue;

    if (question.correct !== originalAnswer) {
      question.correct = originalAnswer;
      changed = true;
      changedQuestions += 1;
    }
  }

  if (changed) {
    const output = `window.quizData = ${JSON.stringify(data, null, 4)};\n`;
    fs.writeFileSync(file, output, 'utf8');
    changedFiles += 1;
    console.log(path.relative(root, file));
  }
}

console.log(`Updated ${changedQuestions} short answers in ${changedFiles} files.`);
