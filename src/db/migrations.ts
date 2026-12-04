import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Idempotent schema upgrades for existing Aid'Ami databases.
 * CREATE TABLE IF NOT EXISTS does not add columns to older tables.
 */
export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  await migrateSyncQueue(db);
  await migrateCareRecipients(db);
  await ensureBusinessIndexes(db);
}

async function migrateSyncQueue(db: SQLiteDatabase): Promise<void> {
  const cols = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(sync_queue)`,
  );
  const names = new Set(cols.map((col) => col.name));

  if (!names.has('attempts')) {
    await db.execAsync(
      `ALTER TABLE sync_queue ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0`,
    );
  }
  if (!names.has('last_error')) {
    await db.execAsync(`ALTER TABLE sync_queue ADD COLUMN last_error TEXT`);
  }
  if (!names.has('next_attempt_at')) {
    await db.execAsync(
      `ALTER TABLE sync_queue ADD COLUMN next_attempt_at TEXT`,
    );
  }
}

async function migrateCareRecipients(db: SQLiteDatabase): Promise<void> {
  const cols = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(care_recipients)`,
  );
  const names = new Set(cols.map((col) => col.name));

  if (!names.has('last_name')) {
    await db.execAsync(`ALTER TABLE care_recipients ADD COLUMN last_name TEXT`);
  }
  if (!names.has('deleted_at')) {
    await db.execAsync(
      `ALTER TABLE care_recipients ADD COLUMN deleted_at TEXT`,
    );
  }
}

async function ensureBusinessIndexes(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_care_recipients_household_id
      ON care_recipients(household_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_care_recipient_id
      ON tasks(care_recipient_id);
    CREATE INDEX IF NOT EXISTS idx_behavior_logs_care_recipient_id
      ON behavior_logs(care_recipient_id);
    CREATE INDEX IF NOT EXISTS idx_memory_items_care_recipient_id
      ON memory_items(care_recipient_id);
  `);
}
