import "./load-env";
import { closeDatabase } from "../src/db";
import { getUncheckedActionIds, runPhotoChecks } from "../src/server/checks/run";

/**
 * Checks photos that the current model hasn't seen, for example after the model changed. A failed
 * check is only logged, so it can't stop a deployment.
 */
try {
  const actionIds = await getUncheckedActionIds();
  let failed = 0;
  for (const actionId of actionIds) if (!(await runPhotoChecks(actionId))) failed++;
  console.log(`Checked the photos of ${actionIds.length - failed} actions. ${failed} failed.`);
} finally {
  await closeDatabase();
}
