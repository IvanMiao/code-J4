import { existsSync } from 'node:fs';
import { chromium, type Browser } from 'playwright-core';

const CHROME_PATHS = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];

/** Starts headless Chrome with software WebGL. */
export async function launch(): Promise<Browser> {
  const args = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'];
  const executablePath = process.env.CHROME_PATH ?? CHROME_PATHS.find((p) => existsSync(p));
  try {
    return await chromium.launch(executablePath ? { executablePath, args } : { channel: 'chrome', args });
  } catch (e) {
    throw new Error(`could not start Chrome; install it or set CHROME_PATH.\n${(e as Error).message}`);
  }
}
