import checkEnv from './00_checkEnv';
import initDb from './01_initDb';
import syncIndexes from './02_syncIndexes';

/** Boot scripts run in order and are awaited; any failure stops the server. */
const bootScripts: Array<[string, () => Promise<void>]> = [
  ['checkEnv', checkEnv],
  ['initDb', initDb],
  ['syncIndexes', syncIndexes],
];

export async function runBoot(): Promise<void> {
  for (const [name, script] of bootScripts) {
    try {
      await script();
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(`[boot] ${name} failed:`, (error as Error).message);
      throw error;
    }
  }
}
