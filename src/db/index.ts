export { getDatabase, initializeDatabase, type DbInitResult } from './database';
export { EXPECTED_TABLES, SCHEMA_SQL } from './schema';
export {
  DEMO_IDS,
  ensureDemoCommunityPosts,
  ensureDemoRecipientsPerType,
  ensureDemoRecipientsScale,
  getDemoRecipientsTargetCount,
  seedIfEmpty,
  type SeedResult,
} from './seed';
export {
  clearActiveCareRecipientId,
  getActiveCareRecipientId,
  getRecentCareRecipientIds,
  setActiveCareRecipientId,
} from './activeCareRecipient';
export {
  canInviteCaregivers,
  canManageCareRecipients,
  isAdminRole,
} from './permissions';
export { getAppSession, type AppSession } from './session';
export {
  countPendingSyncItems,
  enqueueSync,
  listPendingSyncItems,
  markSyncItemFailed,
  removeSyncItem,
} from './syncQueue';
export { newId, nowIso } from './utils';
export * from './repos';
