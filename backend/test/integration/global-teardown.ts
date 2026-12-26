import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const RUNTIME_FILE = join(process.cwd(), 'test/integration/.runtime.json');

export default async function globalTeardown(): Promise<void> {
  if (!existsSync(RUNTIME_FILE)) {
    return;
  }

  const { containerId } = JSON.parse(readFileSync(RUNTIME_FILE, 'utf8')) as {
    containerId?: string;
  };

  if (containerId) {
    try {
      execFileSync('docker', ['stop', containerId], { stdio: 'ignore' });
    } catch {
      // Container may already be gone (Ryuk/manual cleanup).
    }
  }

  rmSync(RUNTIME_FILE, { force: true });
}
