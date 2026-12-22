import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const viteCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const vite = spawn(viteCmd, ['vite'], { stdio: 'inherit', shell: false });

const waitAndLaunch = async () => {
  const url = 'http://localhost:5173';
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) break;
    } catch {
      // Keep polling until Vite starts
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  const electronPath = require('electron');
  const child = spawn(electronPath, ['.'], {
    stdio: 'inherit',
    env: { ...process.env, VITE_DEV_SERVER_URL: url },
  });
  child.on('exit', () => {
    vite.kill();
    process.exit(0);
  });
};

waitAndLaunch();
