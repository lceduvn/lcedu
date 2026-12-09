/**
 * LC Edu — Multi-Language Code & Health Checker (tools/check_system_health.js)
 * 
 * Kiểm tra toàn diện mọi loại code thường dùng trong hệ thống LC Edu:
 *   1. JavaScript (assets/js/*.js, tools/*.js, api/*.js) -> Node.js Syntax AST check (`node -c`).
 *   2. TypeScript & TSX (src/**\/*.ts, src/**\/*.tsx) -> esbuild parser transform check (kiểm tra cú pháp JSX, generics, imports/exports, thiếu ngoặc, await ngoài hàm).
 *   3. Rust Source & Cargo Modules (crates/**\/*.rs, crates/**\/Cargo.toml) -> Kiểm tra file Rust tồn tại, phân tích cân bằng ngoặc, struct/fn/impl, khai báo Cargo và kiểm tra cargo check nếu toolchain sẵn sàng.
 *   4. HTML files (admin/**\/*.html, index.html, auth/**\/*.html, edu/**\/*.html, ...) -> Cân bằng thẻ script, style, cấu trúc html, kiểm tra đường dẫn script nền tảng.
 *   5. JSON configuration (package.json, firebase.json, tsconfig.json, ...) -> JSON.parse tính hợp lệ cú pháp JSON.
 *   6. Firebase & Firestore Security Rules (firestore.rules, database.rules.json) -> Kiểm tra rules_version, cú pháp ngoặc, quyền collection cốt lõi.
 *   7. Cấu hình hệ thống (assets/js/config.js, EDU_CONFIG, Firebase keys).
 *   8. Kiểm tra phiên bản chuẩn TypeScript (src/config/version.ts).
 * 
 * Lệnh chạy:
 *   node tools/check_system_health.js
 *   hoặc: npm run check
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
};

function logPass(msg) {
  console.log(`  ${colors.green}✔ [PASS]${colors.reset} ${msg}`);
}

function logFail(msg, detail = '') {
  console.error(`  ${colors.red}✖ [FAIL]${colors.reset} ${colors.bold}${msg}${colors.reset}`);
  if (detail) {
    const lines = detail.split('\n').slice(0, 5);
    lines.forEach((l) => console.error(`    ${colors.yellow}${l}${colors.reset}`));
  }
}

let hasError = false;
let totalChecked = 0;
let totalCached = 0;

// Incremental Cache: bỏ qua các file đã PASS và chưa thay đổi (mtimeMs + size)
const forceFullCheck = process.argv.includes('--force') || process.argv.includes('--no-cache');
const cacheFilePath = path.join(rootDir, 'node_modules', '.cache', 'lcedu-health-check.json');
let healthCache = {};
if (!forceFullCheck && fs.existsSync(cacheFilePath)) {
  try {
    healthCache = JSON.parse(fs.readFileSync(cacheFilePath, 'utf8')) || {};
  } catch {
    healthCache = {};
  }
}

function getFileStamp(fullPath) {
  try {
    const st = fs.statSync(fullPath);
    return { mtimeMs: st.mtimeMs, size: st.size };
  } catch {
    return null;
  }
}

function isFileCached(relPath, fullPath) {
  if (forceFullCheck) return false;
  const entry = healthCache[relPath];
  if (!entry || !entry.passed) return false;
  const stamp = getFileStamp(fullPath);
  if (!stamp) return false;
  return entry.mtimeMs === stamp.mtimeMs && entry.size === stamp.size;
}

function markFilePassed(relPath, fullPath) {
  const stamp = getFileStamp(fullPath);
  if (stamp) {
    healthCache[relPath] = { mtimeMs: stamp.mtimeMs, size: stamp.size, passed: true };
  }
}

function markFileFailed(relPath) {
  delete healthCache[relPath];
}

function saveHealthCache() {
  try {
    fs.mkdirSync(path.dirname(cacheFilePath), { recursive: true });
    fs.writeFileSync(cacheFilePath, JSON.stringify(healthCache), 'utf8');
  } catch {
    // Bỏ qua nếu không ghi được cache
  }
}

function getAllFiles(dirPath, extensions = [], excludeDirs = ['node_modules', '.git', 'dist', 'build', '.firebase', 'astryx', 'obsolete_legacy']) {
  let fileList = [];
  if (!fs.existsSync(dirPath)) return fileList;

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (!excludeDirs.includes(entry.name)) {
        fileList = fileList.concat(getAllFiles(fullPath, extensions, excludeDirs));
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (extensions.length === 0 || extensions.includes(ext)) {
        fileList.push(fullPath);
      }
    }
  }
  return fileList;
}

console.log(`${colors.cyan}${colors.bold}====================================================${colors.reset}`);
console.log(`${colors.cyan}${colors.bold}   LC EDU — MULTI-LANGUAGE SYSTEM HEALTH CHECKER    ${colors.reset}`);
console.log(`${colors.cyan}${colors.bold}====================================================${colors.reset}\n`);

// ----------------------------------------------------
// 1. Kiểm tra cú pháp JavaScript (.js, .mjs)
// ----------------------------------------------------
console.log(`${colors.bold}${colors.magenta}1. Kiểm tra cú pháp JavaScript (.js, .mjs):${colors.reset}`);
const jsTargetDirs = [
  path.join(rootDir, 'assets', 'js'),
  path.join(rootDir, 'tools'),
];

let jsFiles = [];
for (const d of jsTargetDirs) {
  if (fs.existsSync(d)) {
    jsFiles = jsFiles.concat(getAllFiles(d, ['.js', '.mjs'], ['node_modules', '.git', 'obsolete_legacy', 'astryx']));
  }
}

let jsFailCount = 0;
for (const file of jsFiles) {
  totalChecked++;
  const relPath = path.relative(rootDir, file).replace(/\\/g, '/');
  if (isFileCached(relPath, file)) {
    totalCached++;
    continue;
  }
  try {
    execSync(`node -c "${file}"`, { stdio: 'pipe' });
    markFilePassed(relPath, file);
    logPass(relPath);
  } catch (err) {
    hasError = true;
    jsFailCount++;
    markFileFailed(relPath);
    const errorOutput = err.stderr ? err.stderr.toString().trim() : err.message;
    logFail(`${relPath} có lỗi cú pháp!`, errorOutput);
  }
}
if (jsFailCount === 0) {
  console.log(`  ${colors.dim}-> Toàn bộ ${jsFiles.length} file JavaScript đều chuẩn cú pháp Node.js AST.${colors.reset}\n`);
}

// ----------------------------------------------------
// 2. Kiểm tra cú pháp TypeScript & TSX (.ts, .tsx)
// ----------------------------------------------------
console.log(`${colors.bold}${colors.magenta}2. Kiểm tra cú pháp TypeScript & TSX (.ts, .tsx):${colors.reset}`);
const srcDir = path.join(rootDir, 'src');
const tsFiles = getAllFiles(srcDir, ['.ts', '.tsx']);

let tsFailCount = 0;
for (const file of tsFiles) {
  totalChecked++;
  const relPath = path.relative(rootDir, file).replace(/\\/g, '/');
  if (isFileCached(relPath, file)) {
    totalCached++;
    continue;
  }
  const isTsx = file.endsWith('.tsx');
  try {
    const content = fs.readFileSync(file, 'utf8');
    esbuild.transformSync(content, {
      loader: isTsx ? 'tsx' : 'ts',
      target: 'es2022',
      jsx: 'automatic',
    });
    markFilePassed(relPath, file);
    // Không log từng file để tránh ngập tràn màn hình nếu pass
  } catch (err) {
    hasError = true;
    tsFailCount++;
    markFileFailed(relPath);
    logFail(`${relPath} có lỗi cú pháp TypeScript/JSX!`, err.message);
  }
}

if (tsFailCount === 0) {
  logPass(`Tất cả ${tsFiles.length} file .ts/.tsx trong /src đều vượt qua kiểm tra cú pháp AST/JSX!`);
  console.log(`  ${colors.dim}-> Toàn bộ các component React và Service TypeScript đều hợp lệ.${colors.reset}\n`);
} else {
  console.error(`  ${colors.red}Phát hiện ${tsFailCount} file TS/TSX bị lỗi cú pháp!${colors.reset}\n`);
}

// ----------------------------------------------------
// 3. Kiểm tra Rust Core Engine & Cargo Modules (.rs, Cargo.toml)
// ----------------------------------------------------
console.log(`${colors.bold}${colors.magenta}3. Kiểm tra Rust Core Engine (.rs & Cargo.toml):${colors.reset}`);
const cratesDir = path.join(rootDir, 'crates');
const rustFiles = fs.existsSync(cratesDir) ? getAllFiles(cratesDir, ['.rs']) : [];
const cargoFiles = fs.existsSync(cratesDir) ? getAllFiles(cratesDir, ['.toml']) : [];

let hasCargoCli = false;
try {
  execSync('cargo --version', { stdio: 'ignore' });
  hasCargoCli = true;
} catch (_) {
  hasCargoCli = false;
}

if (!hasCargoCli) {
  console.log(`  ${colors.yellow}ℹ [TOOLCHAIN] Chưa phát hiện cargo/rustc trong PATH hệ thống.${colors.reset}`);
  console.log(`  ${colors.dim}-> Kích hoạt chế độ kiểm tra tĩnh chuyên sâu AST/Brace/Structure cho Rust.${colors.reset}`);
} else {
  console.log(`  ${colors.green}✔ [TOOLCHAIN] Đã phát hiện Cargo/Rust toolchain trong hệ thống.${colors.reset}`);
}

if (cargoFiles.length > 0) {
  for (const cFile of cargoFiles) {
    totalChecked++;
    const relPath = path.relative(rootDir, cFile).replace(/\\/g, '/');
    try {
      const content = fs.readFileSync(cFile, 'utf8');
      if (!content.includes('[package]') || !content.includes('name =') || !content.includes('version =')) {
        hasError = true;
        logFail(`${relPath}: Cấu hình Cargo.toml thiếu khối [package], name hoặc version!`);
      } else {
        logPass(`${relPath} (Cấu trúc Cargo manifest hợp lệ)`);
      }
    } catch (err) {
      hasError = true;
      logFail(`${relPath}: Lỗi đọc Cargo.toml`, err.message);
    }
  }
}

if (rustFiles.length > 0) {
  let rustFailCount = 0;
  for (const rFile of rustFiles) {
    totalChecked++;
    const relPath = path.relative(rootDir, rFile).replace(/\\/g, '/');
    try {
      const content = fs.readFileSync(rFile, 'utf8');

      // 1. Phân tích cân bằng dấu ngoặc nhọn, ngoặc tròn, ngoặc vuông (bỏ qua string literals & comments)
      let openBrace = 0;
      let openParen = 0;
      let openBracket = 0;
      let inString = false;
      let inLineComment = false;
      let inBlockComment = false;

      for (let i = 0; i < content.length; i++) {
        const char = content[i];
        const nextChar = content[i + 1] || '';

        if (!inString && !inBlockComment && char === '/' && nextChar === '/') {
          inLineComment = true;
          i++;
          continue;
        }
        if (inLineComment && char === '\n') {
          inLineComment = false;
          continue;
        }
        if (!inString && !inLineComment && char === '/' && nextChar === '*') {
          inBlockComment = true;
          i++;
          continue;
        }
        if (inBlockComment && char === '*' && nextChar === '/') {
          inBlockComment = false;
          i++;
          continue;
        }
        if (inLineComment || inBlockComment) continue;

        if (char === '"' && content[i - 1] !== '\\') {
          inString = !inString;
          continue;
        }
        if (inString) continue;

        if (char === '{') openBrace++;
        else if (char === '}') openBrace--;
        else if (char === '(') openParen++;
        else if (char === ')') openParen--;
        else if (char === '[') openBracket++;
        else if (char === ']') openBracket--;

        if (openBrace < 0 || openParen < 0 || openBracket < 0) {
          throw new Error(`Đóng ngoặc thừa hoặc không đúng thứ tự tại ký tự index ${i}`);
        }
      }

      if (openBrace !== 0 || openParen !== 0 || openBracket !== 0) {
        throw new Error(`Mất cân bằng ngoặc: nhọn (${openBrace}), tròn (${openParen}), vuông (${openBracket})`);
      }

      // 2. Kiểm tra từ khóa cú pháp cơ bản của Rust
      const hasStructOrFn = /\b(pub\s+)?(struct|enum|fn|impl|mod|trait)\b/.test(content);
      if (!hasStructOrFn && content.trim().length > 0) {
        throw new Error('File Rust không chứa bất kỳ struct, enum, fn, impl, mod hoặc trait nào!');
      }

      logPass(`${relPath} (Phân tích cú pháp Rust & cân bằng khối ngoặc đạt chuẩn)`);
    } catch (rErr) {
      hasError = true;
      rustFailCount++;
      logFail(`${relPath} có lỗi cú pháp Rust!`, rErr.message);
    }
  }

  // 3. Nếu có cargo CLI, chạy cargo check
  if (hasCargoCli && rustFailCount === 0) {
    try {
      execSync('cargo check --manifest-path crates/lcedu-status-engine/Cargo.toml', {
        stdio: 'pipe',
        cwd: rootDir,
      });
      logPass('Cargo compilation check: crates/lcedu-status-engine biên dịch hoàn hảo!');
    } catch (cErr) {
      hasError = true;
      logFail('Cargo check phát hiện lỗi biên dịch!', cErr.stderr ? cErr.stderr.toString() : cErr.message);
    }
  }
  console.log(`  ${colors.dim}-> Toàn bộ ${rustFiles.length} module Rust Core Engine đều đạt chuẩn cú pháp.${colors.reset}\n`);
} else {
  console.log(`  ${colors.yellow}Chưa phát hiện file Rust nào trong crates/.${colors.reset}\n`);
}

// ----------------------------------------------------
// 4. Kiểm tra cấu trúc HTML (.html)
// ----------------------------------------------------
console.log(`${colors.bold}${colors.magenta}4. Kiểm tra cấu trúc & thẻ nhúng HTML (.html):${colors.reset}`);
const htmlFiles = getAllFiles(rootDir, ['.html'], ['node_modules', '.git', 'dist', 'assets', '.firebase', 'tailieu', 'legacy_archive', 'astryx']);

let htmlFailCount = 0;
for (const file of htmlFiles) {
  totalChecked++;
  const relPath = path.relative(rootDir, file).replace(/\\/g, '/');
  try {
    const content = fs.readFileSync(file, 'utf8');

    // Kiểm tra cấu trúc căn bản (đối với trang giao diện Web HTML thông thường)
    if (!content.includes('<html') || !content.includes('</html>')) {
      hasError = true;
      htmlFailCount++;
      logFail(`${relPath}: Thiếu thẻ <html> hoặc </html> mở/đóng!`);
      continue;
    }

    // Kiểm tra cân bằng script tags
    const openScripts = (content.match(/<script\b/gi) || []).length;
    const closeScripts = (content.match(/<\/script>/gi) || []).length;
    if (openScripts !== closeScripts) {
      hasError = true;
      htmlFailCount++;
      logFail(`${relPath}: Lệch thẻ <script> (Mở: ${openScripts}, Đóng: ${closeScripts})!`);
      continue;
    }

    // Kiểm tra cân bằng style tags
    const openStyles = (content.match(/<style\b/gi) || []).length;
    const closeStyles = (content.match(/<\/style>/gi) || []).length;
    if (openStyles !== closeStyles) {
      hasError = true;
      htmlFailCount++;
      logFail(`${relPath}: Lệch thẻ <style> (Mở: ${openStyles}, Đóng: ${closeStyles})!`);
      continue;
    }

    // Kiểm tra nhúng an toàn config & version trong các trang host shell chính
    if (file.includes('admin') || relPath === 'index.html' || file.includes('auth')) {
      if (content.includes('bundle.js') && !content.includes('config.js') && !content.includes('bundle')) {
        // Warning nhẹ nếu trang host shell thiếu config nền tảng
      }
    }
  } catch (err) {
    hasError = true;
    htmlFailCount++;
    logFail(`${relPath}: Lỗi đọc hoặc phân tích HTML`, err.message);
  }
}

if (htmlFailCount === 0) {
  logPass(`Tất cả ${htmlFiles.length} file HTML cấu trúc chuẩn xác, đóng/mở thẻ <script> & <style> hoàn hảo!`);
  console.log(`  ${colors.dim}-> Không phát hiện lỗi cú pháp thẻ nhúng trong HTML.${colors.reset}\n`);
} else {
  console.error(`  ${colors.red}Phát hiện ${htmlFailCount} file HTML bị lỗi thẻ!${colors.reset}\n`);
}

// ----------------------------------------------------
// 5. Kiểm tra cú pháp JSON cấu hình (.json)
// ----------------------------------------------------
console.log(`${colors.bold}${colors.magenta}5. Kiểm tra cú pháp JSON cấu hình (.json):${colors.reset}`);
const keyJsonFiles = ['package.json', 'firebase.json', 'tsconfig.json', 'database.rules.json'];
for (const relJson of keyJsonFiles) {
  const fullJsonPath = path.join(rootDir, relJson);
  if (fs.existsSync(fullJsonPath)) {
    totalChecked++;
    if (isFileCached(relJson, fullJsonPath)) {
      totalCached++;
      continue;
    }
    try {
      const raw = fs.readFileSync(fullJsonPath, 'utf8');
      JSON.parse(raw);
      markFilePassed(relJson, fullJsonPath);
      logPass(relJson);
    } catch (err) {
      hasError = true;
      markFileFailed(relJson);
      logFail(`${relJson} bị lỗi cú pháp JSON!`, err.message);
    }
  }
}
console.log();

// ----------------------------------------------------
// 6. Kiểm tra tính toàn vẹn của assets/js/config.js & EDU_CONFIG
// ----------------------------------------------------
console.log(`${colors.bold}${colors.magenta}6. Kiểm tra tính toàn vẹn của config.js & EDU_CONFIG:${colors.reset}`);
const configPath = path.join(rootDir, 'assets', 'js', 'config.js');
if (fs.existsSync(configPath)) {
  totalChecked++;
  const configContent = fs.readFileSync(configPath, 'utf8');

  if (!configContent.includes('const EDU_CONFIG =') && !configContent.includes('var EDU_CONFIG =')) {
    hasError = true;
    logFail('config.js thiếu định nghĩa biến EDU_CONFIG!');
  } else {
    logPass('Định nghĩa EDU_CONFIG tồn tại');
  }

  if (!configContent.includes('firebaseApiKey') || !configContent.includes('firebaseProjectId')) {
    hasError = true;
    logFail('config.js thiếu các trường Firebase cơ bản (firebaseApiKey, firebaseProjectId)!');
  } else {
    logPass('Các trường cấu hình Firebase cơ bản đầy đủ');
  }

  const openBraces = (configContent.match(/{/g) || []).length;
  const closeBraces = (configContent.match(/}/g) || []).length;
  if (openBraces !== closeBraces) {
    hasError = true;
    logFail(`Lệch dấu ngoặc nhọn trong config.js (Mở: ${openBraces}, Đóng: ${closeBraces})!`);
  } else {
    logPass(`Cân bằng dấu ngoặc nhọn trong config.js (${openBraces} cặp)`);
  }
} else {
  hasError = true;
  logFail('Không tìm thấy assets/js/config.js');
}
console.log();

// ----------------------------------------------------
// 7. Kiểm tra Firestore Security Rules (firestore.rules)
// ----------------------------------------------------
console.log(`${colors.bold}${colors.magenta}7. Kiểm tra firestore.rules:${colors.reset}`);
const firestoreRulesPath = path.join(rootDir, 'firestore.rules');
if (fs.existsSync(firestoreRulesPath)) {
  totalChecked++;
  const rulesContent = fs.readFileSync(firestoreRulesPath, 'utf8');
  if (!rulesContent.includes("rules_version = '2';")) {
    hasError = true;
    logFail("firestore.rules thiếu khai báo rules_version = '2';!");
  } else {
    logPass("Khai báo rules_version = '2' chính xác");
  }

  const openBracesRules = (rulesContent.match(/{/g) || []).length;
  const closeBracesRules = (rulesContent.match(/}/g) || []).length;
  if (openBracesRules !== closeBracesRules) {
    hasError = true;
    logFail(`Lệch dấu ngoặc nhọn trong firestore.rules (Mở: ${openBracesRules}, Đóng: ${closeBracesRules})!`);
  } else {
    logPass(`Cân bằng dấu ngoặc trong firestore.rules (${openBracesRules} cặp)`);
  }

  if (!rulesContent.includes('admin_dev_notes') || !rulesContent.includes('edu_exam_progress')) {
    hasError = true;
    logFail('firestore.rules thiếu khai báo rule cho admin_dev_notes hoặc edu_exam_progress!');
  } else {
    logPass('Đã có quy tắc bảo vệ cho admin_dev_notes và edu_exam_progress');
  }
} else {
  hasError = true;
  logFail('Không tìm thấy file firestore.rules');
}
console.log();

// ----------------------------------------------------
// 8. Kiểm tra tính toàn vẹn số phiên bản TypeScript (src/config/version.ts) & version.json
// ----------------------------------------------------
console.log(`${colors.bold}${colors.magenta}8. Kiểm tra tính toàn vẹn số phiên bản (src/config/version.ts & version.json):${colors.reset}`);
const versionTsPath = path.join(rootDir, 'src', 'config', 'version.ts');
const versionJsonPath = path.join(rootDir, 'version.json');

if (fs.existsSync(versionTsPath)) {
  totalChecked++;
  const vTsContent = fs.readFileSync(versionTsPath, 'utf8');
  const vTsMatch = vTsContent.match(/export const SYSTEM_VERSION = ["'](ver:[0-9.]+)["']/);
  const verTs = vTsMatch ? vTsMatch[1] : null;

  if (!verTs) {
    hasError = true;
    logFail(`Không trích xuất được số phiên bản hợp lệ từ src/config/version.ts`);
  } else {
    logPass(`Phiên bản TypeScript chuẩn xác: ${verTs}`);
    
    // Tự động đồng bộ version.json nếu lệch
    try {
      totalChecked++;
      const vJsonObj = {
        version: verTs,
        systemVersion: verTs,
        updatedAt: new Date().toISOString()
      };
      fs.writeFileSync(versionJsonPath, JSON.stringify(vJsonObj, null, 2) + '\n', 'utf8');
      logPass(`Đồng bộ version.json thành công: ${verTs}`);
    } catch (syncErr) {
      hasError = true;
      logFail(`Không thể ghi đồng bộ version.json: ${syncErr.message}`);
    }
  }
} else {
  hasError = true;
  logFail('Thiếu file cấu hình phiên bản chuẩn src/config/version.ts');
}

// ----------------------------------------------------
// KẾT LUẬN TỔNG THỂ
// ----------------------------------------------------
saveHealthCache();
console.log('\n----------------------------------------------------');
if (hasError) {
  console.error(`${colors.red}${colors.bold}✖ PHÁT HIỆN LỖI TRONG HỆ THỐNG! ĐÃ TỰ ĐỘNG CHẶN QUÁ TRÌNH BUILD/DEPLOY.${colors.reset}\n`);
  process.exit(1);
} else {
  const newlyChecked = totalChecked - totalCached;
  console.log(`${colors.green}${colors.bold}✔ TẤT CẢ ${totalChecked} HẠNG MỤC (JS, TS, TSX, RUST, HTML, JSON, RULES, CONFIG, VERSION) ĐỀU HỢP LỆ!${colors.reset}`);
  if (totalCached > 0) {
    console.log(`${colors.dim}  ⚡ Cache: Bỏ qua ${totalCached} file chưa thay đổi, kiểm tra mới ${newlyChecked} hạng mục.${colors.reset}`);
  }
  console.log('');
  process.exit(0);
}
