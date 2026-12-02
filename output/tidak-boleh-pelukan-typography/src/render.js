// Usage:
//   node render.js preview <outdir> <frame> [frame...]   -> PNG stills
//   node render.js video <out.mp4> <startFrame> <endFrame> -> H.264 segment (no audio)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

(async () => {
  const [mode, out, ...rest] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'scene.html'));
  await page.waitForFunction(() => window.ready === true);
  await page.evaluate(() => document.fonts.ready);
  const clip = { x: 0, y: 0, width: 1080, height: 1920 };

  if (mode === 'preview') {
    fs.mkdirSync(out, { recursive: true });
    for (const f of rest.map(Number)) {
      await page.evaluate((f) => window.render(f), f);
      await page.screenshot({ path: path.join(out, `f${String(f).padStart(5, '0')}.png`), clip });
    }
  } else {
    const a = Number(rest[0]), b = Number(rest[1]);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '120', '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', '120', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = a; f < b; f++) {
      await page.evaluate((f) => window.render(f), f);
      const buf = await page.screenshot({ type: 'jpeg', quality: 96, clip });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if ((f - a) % 240 === 0) console.log(`[${a}-${b}] ${f - a}/${b - a} ${((f - a + 1) / ((Date.now() - t0) / 1000)).toFixed(1)} fps`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
  }
  await browser.close();
})();
