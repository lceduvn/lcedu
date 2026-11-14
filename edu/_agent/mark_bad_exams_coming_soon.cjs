const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..', '..');
const report = JSON.parse(fs.readFileSync(path.join(rootDir, 'eduspace/_agent/data_quality_report.json'), 'utf8'));
const listPath = path.join(rootDir, 'eduspace/list_data.js');

const badFiles = new Set(
  report
    .filter(item => item.severity === 'error' && item.questionCount <= 2)
    .map(item => '/eduspace/' + item.file.replace(/\/data\.js$/, '/'))
);

const content = fs.readFileSync(listPath, 'utf8');
const start = content.indexOf('const quizList = ');
const header = content.slice(0, start);
const script = content.slice(start).replace('const quizList = ', 'module.exports = ');
const temp = path.join(rootDir, 'eduspace/_agent/.list_data_tmp.cjs');
fs.writeFileSync(temp, script, 'utf8');
delete require.cache[require.resolve(temp)];
const list = require(temp);
fs.unlinkSync(temp);

let changed = 0;
for (const item of list) {
  if (!item.url || item.url.startsWith('http')) continue;
  const normalizedUrl = item.url.endsWith('/') ? item.url : item.url + '/';
  if (badFiles.has(normalizedUrl)) {
    item.isComingSoon = true;
    item.buttonText = 'Đang rà soát';
    item.description = `${item.description || ''} (Đang rà soát lại dữ liệu đề trước khi mở làm bài.)`.trim();
    changed++;
  }
}

fs.writeFileSync(listPath, header + 'const quizList = ' + JSON.stringify(list, null, 4) + ';\n', 'utf8');
console.log(`Marked coming soon: ${changed}`);
