/**
 * ============================================================================
 *  LC EDU — CÔNG CỤ BUILD & DEPLOY (BETA / CHÍNH THỨC / CẢ HAI)
 * ============================================================================
 *
 *  HƯỚNG DẪN SỬ DỤNG:
 *  ------------------
 *  Mở Terminal tại thư mục gốc dự án (d:\Project\WebSite\LCEdu) và chạy một
 *  trong các lệnh sau:
 *
 *  1. Chế độ tương tác (hiện menu chọn 1, 2, 3):
 *       node tools/deploy.js
 *
 *  2. Chạy nhanh bằng tham số dòng lệnh:
 *       node tools/deploy.js beta          -> Build & Deploy lên Beta (lcedu-vn)
 *       node tools/deploy.js prod          -> Build & Deploy lên Chính thức (lceduvn)
 *       node tools/deploy.js both          -> Build & Deploy lên cả Beta + Chính thức
 *
 *     (Các tên gọi thay thế hợp lệ: "official" / "chinh-thuc" = prod, "all" = both)
 *
 *  3. Tùy chọn bổ sung:
 *       --skip-build    Bỏ qua bước `npm run build` (chỉ deploy bản build hiện tại)
 *       --help, -h      Hiển thị hướng dẫn sử dụng này
 *
 *     Ví dụ:
 *       node tools/deploy.js beta --skip-build
 *       node tools/deploy.js both
 *
 *  QUY TRÌNH THỰC HIỆN CỦA TOOL:
 *  -----------------------------
 *  - Bước 1: Chạy `npm run build` (bao gồm `npm run check` kiểm tra 450+ file
 *            JS/TS/TSX/Rust/HTML/JSON/Rules/Version) trừ khi có `--skip-build`.
 *  - Bước 2: Chạy `npx firebase deploy --only <target> --non-interactive`
 *            với target tương ứng:
 *              + Beta      : hosting:lcedu-vn  (https://lcedu-vn.web.app)
 *              + Chính thức: hosting:lceduvn   (https://lceduvn.web.app)
 *              + Cả hai    : hosting:lcedu-vn,hosting:lceduvn
 *
 * ============================================================================
 */

import { spawnSync } from 'child_process';
import readline from 'readline';

const TARGETS = {
  beta: {
    label: 'Beta (Thử nghiệm)',
    sites: 'hosting:lcedu-vn',
    urls: ['https://lcedu-vn.web.app'],
  },
  prod: {
    label: 'Chính thức (Production)',
    sites: 'hosting:lceduvn',
    urls: ['https://lceduvn.web.app'],
  },
  both: {
    label: 'Beta + Chính thức',
    sites: 'hosting:lcedu-vn,hosting:lceduvn',
    urls: ['https://lcedu-vn.web.app', 'https://lceduvn.web.app'],
  },
};

function printHelp() {
  console.log(`
====================================================================
  LC EDU — CÔNG CỤ BUILD & DEPLOY
====================================================================
Cách dùng:
  node tools/deploy.js                 Mở menu chọn chế độ
  node tools/deploy.js beta            Build & Deploy lên Beta (lcedu-vn)
  node tools/deploy.js prod            Build & Deploy lên Chính thức (lceduvn)
  node tools/deploy.js both            Build & Deploy lên cả Beta + Chính thức

Tùy chọn:
  --skip-build                         Bỏ qua bước npm run build
  --help, -h                           Xem hướng dẫn này
====================================================================
`);
}

function normalizeMode(raw) {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === '1' || v === 'beta' || v === 'staging') return 'beta';
  if (v === '2' || v === 'prod' || v === 'production' || v === 'official' || v === 'chinh-thuc') return 'prod';
  if (v === '3' || v === 'both' || v === 'all' || v === 'ca-hai') return 'both';
  return null;
}

function runCommand(command, args, stepName) {
  console.log(`\n>>> [${stepName}] Đang chạy: ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status !== 0) {
    console.error(`\n❌ [${stepName}] Thất bại với mã lỗi ${result.status ?? 1}. Đã dừng.`);
    process.exit(result.status ?? 1);
  }
  console.log(`✔ [${stepName}] Hoàn tất.`);
}

function executeDeploy(mode, skipBuild) {
  const target = TARGETS[mode];
  console.log(`\n====================================================`);
  console.log(`  MỤC TIÊU: ${target.label}`);
  console.log(`  SITE(S) : ${target.sites}`);
  console.log(`====================================================`);

  if (!skipBuild) {
    runCommand('npm', ['run', 'build'], 'KIỂM TRA & BUILD');
  } else {
    console.log('\nℹ Đã bỏ qua bước build (--skip-build).');
  }

  runCommand(
    'npx',
    ['firebase', 'deploy', '--only', target.sites, '--non-interactive'],
    'DEPLOY FIREBASE HOSTING'
  );

  console.log(`\n🎉 DEPLOY THÀNH CÔNG!`);
  target.urls.forEach((url) => console.log(`   🔗 ${url}`));
  console.log('');
}

function askModeInteractively(skipBuild) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log(`
====================================================
  LC EDU — CHỌN MÔI TRƯỜNG BUILD & DEPLOY
====================================================
  [1] Beta (https://lcedu-vn.web.app)
  [2] Chính thức (https://lceduvn.web.app)
  [3] Beta + Chính thức (Cả hai)
  [0] Thoát
====================================================`);

  rl.question('Nhập lựa chọn của bạn (1/2/3/0): ', (answer) => {
    rl.close();
    const trimmed = answer.trim();
    if (trimmed === '0' || trimmed.toLowerCase() === 'q') {
      console.log('Đã hủy.');
      process.exit(0);
    }
    const mode = normalizeMode(trimmed);
    if (!mode) {
      console.error('❌ Lựa chọn không hợp lệ. Vui lòng nhập 1, 2 hoặc 3.');
      process.exit(1);
    }
    executeDeploy(mode, skipBuild);
  });
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    process.exit(0);
  }

  const skipBuild = args.includes('--skip-build');
  const modeArg = args.find((a) => !a.startsWith('-'));

  if (!modeArg) {
    askModeInteractively(skipBuild);
    return;
  }

  const mode = normalizeMode(modeArg);
  if (!mode) {
    console.error(`❌ Tham số không hợp lệ: "${modeArg}"`);
    printHelp();
    process.exit(1);
  }

  executeDeploy(mode, skipBuild);
}

main();
