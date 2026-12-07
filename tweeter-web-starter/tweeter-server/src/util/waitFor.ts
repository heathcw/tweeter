// AI-assisted: see AI-ATTRIBUTION.md

import { setTimeout as delay } from "node:timers/promises";

export async function waitFor(
  description: string,
  isReady: () => Promise<boolean>,
  timeoutMs: number,
  intervalMs = 1_000,
): Promise<void> {
  const deadline = performance.now() + timeoutMs;
  while (!(await isReady())) {
    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      throw new Error(`Timed out waiting for ${description}`);
    }
    await delay(Math.min(intervalMs, remaining));
  }
}
