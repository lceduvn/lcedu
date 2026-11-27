// take_screenshots.mjs
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9222;
const SCREENSHOT_DIR = path.resolve('public/screenshots');

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

const chromeProcess = spawn(CHROME_PATH, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--remote-debugging-address=127.0.0.1',
  '--window-size=1440,900',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--user-data-dir=C:\\temp\\chrome-test-profile-1'
]);

try {
  let versionInfo = null;
  for (let i = 0; i < 20; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) {
        versionInfo = await res.json();
        break;
      }
    } catch (e) {
      await new Promise(r => setTimeout(r, 500));
    }
  }

  if (!versionInfo) {
    throw new Error('Chrome did not start or debugging port not accessible');
  }
  console.log('Connected to Chrome:', versionInfo.Browser);

  const targetsRes = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  const targets = await targetsRes.json();
  let target = targets.find(t => t.type === 'page');
  if (!target) {
    const newTargetRes = await fetch(`http://127.0.0.1:${PORT}/json/new`, { method: 'PUT' });
    target = await newTargetRes.json();
  }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let msgId = 1;
  const pending = new Map();

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.id && pending.has(data.id)) {
      pending.get(data.id)(data);
      pending.delete(data.id);
    }
  };

  await new Promise((resolve) => {
    ws.onopen = resolve;
  });

  function sendCommand(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, (res) => {
        if (res.error) reject(res.error);
        else resolve(res.result);
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await sendCommand('Page.enable');
  await sendCommand('DOM.enable');
  await sendCommand('Runtime.enable');
  await sendCommand('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false
  });

  console.log('Navigating to https://lceduvn.web.app/physics-lab/ ...');
  await sendCommand('Page.navigate', { url: 'https://lceduvn.web.app/physics-lab/' });

  // Wait for React and canvas to mount
  await new Promise(r => setTimeout(r, 5000));

  async function capture(filename) {
    const shot = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(shot.data, 'base64');
    const outPath = path.join(SCREENSHOT_DIR, filename);
    fs.writeFileSync(outPath, buffer);
    console.log(`Saved screenshot: ${outPath} (${buffer.length} bytes)`);
    return outPath;
  }

  // Screenshot 1: Con lắc lò xo nằm ngang
  console.log('Capturing Screenshot 1: Horizontal spring...');
  await capture('hinh_4_1_con_lac_lo_xo_ngang.png');

  // Chuyển sang con lắc lò xo thẳng đứng
  console.log('Switching to Vertical spring...');
  await sendCommand('Runtime.evaluate', {
    expression: `
      const btns = Array.from(document.querySelectorAll('button'));
      const vertBtn = btns.find(b => b.textContent && b.textContent.includes('Thẳng đứng'));
      if (vertBtn) vertBtn.click();
    `
  });
  await new Promise(r => setTimeout(r, 2000));
  await capture('hinh_4_2_con_lac_lo_xo_dung.png');

  // Chuyển sang con lắc đơn
  console.log('Switching to Simple Pendulum...');
  await sendCommand('Runtime.evaluate', {
    expression: `
      const btns = Array.from(document.querySelectorAll('button'));
      const pendBtn = btns.find(b => b.textContent && b.textContent.includes('Con lắc đơn'));
      if (pendBtn) pendBtn.click();
    `
  });
  await new Promise(r => setTimeout(r, 2000));
  await capture('hinh_4_3_con_lac_don.png');

  // Chuyển sang tab Công thức
  console.log('Switching to Formulas tab...');
  await sendCommand('Runtime.evaluate', {
    expression: `
      const btns = Array.from(document.querySelectorAll('button'));
      const formBtn = btns.find(b => b.textContent && b.textContent.includes('Công Thức'));
      if (formBtn) formBtn.click();
    `
  });
  await new Promise(r => setTimeout(r, 1500));
  await capture('hinh_4_4_kham_pha_cong_thuc.png');

  // Chuyển sang tab Hộp đen đo chu kỳ
  console.log('Switching to Black Box Challenge tab...');
  await sendCommand('Runtime.evaluate', {
    expression: `
      const btns = Array.from(document.querySelectorAll('button'));
      const chalBtn = btns.find(b => b.textContent && b.textContent.includes('Hộp Đen'));
      if (chalBtn) chalBtn.click();
    `
  });
  await new Promise(r => setTimeout(r, 1500));
  await capture('hinh_4_5_hop_den_do_chu_ky.png');

  ws.close();
} catch (err) {
  console.error('Error during execution:', err);
} finally {
  chromeProcess.kill();
  process.exit(0);
}
