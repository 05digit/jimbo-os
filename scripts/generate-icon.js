import { app, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const buildDir = path.join(rootDir, 'build');

if (!fs.existsSync(buildDir)) {
  fs.mkdirSync(buildDir, { recursive: true });
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1024,
    height: 1024,
    show: false,
    frame: false,
    transparent: true,
    webPreferences: {
      offscreen: true,
    },
  });

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            width: 1024px;
            height: 1024px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: transparent;
            font-family: -apple-system, sans-serif;
          }
          .squircle {
            width: 824px;
            height: 824px;
            border-radius: 185px;
            background: linear-gradient(145deg, #18281f 0%, #0d1612 100%);
            position: relative;
            box-shadow: 0 35px 70px rgba(0, 0, 0, 0.7), 0 0 0 2px rgba(255, 255, 255, 0.15) inset;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
          }
          .mesh {
            position: absolute;
            inset: 0;
            background: radial-gradient(circle at 20% 20%, rgba(254, 95, 85, 0.35) 0%, transparent 50%),
                        radial-gradient(circle at 80% 80%, rgba(243, 178, 54, 0.3) 0%, transparent 50%),
                        radial-gradient(circle at 80% 20%, rgba(0, 157, 255, 0.3) 0%, transparent 50%),
                        radial-gradient(circle at 20% 80%, rgba(75, 194, 146, 0.35) 0%, transparent 50%);
          }
          .card {
            width: 480px;
            height: 640px;
            background: linear-gradient(135deg, #ffffff 0%, #f4f4f4 100%);
            border-radius: 36px;
            box-shadow: 0 30px 60px rgba(0, 0, 0, 0.6), 0 0 0 6px #d4ac0d;
            position: relative;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            padding: 24px;
            transform: rotate(-6deg);
          }
          .spade {
            font-size: 240px;
            color: #fe5f55;
            text-shadow: 0 10px 20px rgba(254, 95, 85, 0.4);
            line-height: 1;
          }
          .corner {
            font-size: 48px;
            font-weight: 900;
            color: #fe5f55;
            display: flex;
            flex-direction: column;
            align-items: center;
            line-height: 0.9;
          }
          .corner-tl { align-self: flex-start; }
          .corner-br { align-self: flex-end; transform: rotate(180deg); }
          .title {
            position: absolute;
            bottom: 30px;
            font-size: 54px;
            font-weight: 900;
            letter-spacing: 4px;
            color: #ffffff;
            text-shadow: 0 4px 12px rgba(0,0,0,0.8);
            font-family: monospace;
          }
          .badge {
            background: #fe5f55;
            color: white;
            padding: 8px 24px;
            border-radius: 999px;
            font-size: 32px;
            font-weight: bold;
            box-shadow: 0 10px 20px rgba(0,0,0,0.3);
            position: absolute;
            bottom: 120px;
          }
        </style>
      </head>
      <body>
        <div class="squircle">
          <div class="mesh"></div>
          <div class="card">
            <div class="corner corner-tl">
              <span>J</span>
              <span>♠</span>
            </div>
            <div class="spade">♠</div>
            <div class="corner corner-br">
              <span>J</span>
              <span>♠</span>
            </div>
          </div>
          <div class="badge">JIMBO OS</div>
        </div>
      </body>
    </html>
  `;

  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await new Promise((r) => setTimeout(r, 600));

  const image = await win.capturePage();
  const pngPath = path.join(buildDir, 'icon.png');
  fs.writeFileSync(pngPath, image.toPNG());
  console.log('Saved icon.png to:', pngPath);

  // Generate iconset for macOS iconutil
  const iconsetDir = path.join(buildDir, 'icon.iconset');
  if (fs.existsSync(iconsetDir)) {
    fs.rmSync(iconsetDir, { recursive: true, force: true });
  }
  fs.mkdirSync(iconsetDir, { recursive: true });

  const sizes = [16, 32, 64, 128, 256, 512, 1024];
  for (const s of sizes) {
    if (s <= 512) {
      execSync(`sips -z ${s} ${s} "${pngPath}" --out "${iconsetDir}/icon_${s}x${s}.png"`);
    }
    if (s >= 32) {
      const half = s / 2;
      execSync(`sips -z ${s} ${s} "${pngPath}" --out "${iconsetDir}/icon_${half}x${half}@2x.png"`);
    }
  }

  const icnsPath = path.join(buildDir, 'icon.icns');
  try {
    execSync(`iconutil -c icns "${iconsetDir}" -o "${icnsPath}"`);
    console.log('Generated icon.icns successfully:', icnsPath);
    fs.rmSync(iconsetDir, { recursive: true, force: true });
  } catch (e) {
    console.warn('iconutil warning:', e);
  }

  app.quit();
});
