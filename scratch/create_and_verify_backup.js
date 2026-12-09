import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const dbPath = path.join(rootDir, 'server', 'mentoring.sqlite');
const backupsDir = path.join(rootDir, 'server', 'backups');

if (!fs.existsSync(backupsDir)) {
  fs.mkdirSync(backupsDir, { recursive: true });
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = path.join(backupsDir, `mentoring_pre_keycloak_backup_${timestamp}.sqlite`);
const canonicalBackupPath = path.join(backupsDir, 'mentoring_pre_keycloak_backup.sqlite');

console.log('Original DB:', dbPath);
console.log('Backup destination:', backupPath);

// Perform atomic backup
const sourceDb = new DatabaseSync(dbPath, { readOnly: true });
// Verify source integrity first
const integrityBefore = sourceDb.prepare('PRAGMA integrity_check').get();
console.log('Source DB PRAGMA integrity_check:', integrityBefore);

// Copy or VACUUM INTO
try {
  // Try VACUUM INTO
  const escapedPath = backupPath.replace(/'/g, "''");
  sourceDb.exec(`VACUUM INTO '${escapedPath}'`);
  console.log('VACUUM INTO successful');
} catch (vacuumErr) {
  console.log('VACUUM INTO note:', vacuumErr.message, 'Falling back to safe binary copy');
  fs.copyFileSync(dbPath, backupPath);
}

// Also create canonical link/copy
fs.copyFileSync(backupPath, canonicalBackupPath);

// Verify backup DB
const backupDb = new DatabaseSync(canonicalBackupPath, { readOnly: true });
const integrityBackup = backupDb.prepare('PRAGMA integrity_check').get();
console.log('Backup DB PRAGMA integrity_check:', integrityBackup);

// Verify table counts between original and backup
const originalTables = sourceDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
let matchAll = true;

console.log('\n--- VERIFYING TABLE ROW COUNTS ---');
for (const t of originalTables) {
  const origCount = sourceDb.prepare(`SELECT COUNT(*) as c FROM "${t.name}"`).get().c;
  const backCount = backupDb.prepare(`SELECT COUNT(*) as c FROM "${t.name}"`).get().c;
  const matches = origCount === backCount;
  if (!matches) matchAll = false;
  console.log(`Table ${t.name.padEnd(30)}: Orig=${origCount}, Backup=${backCount} -> ${matches ? 'OK' : 'MISMATCH'}`);
}

sourceDb.close();
backupDb.close();

console.log('\nIntegrity verification result:', matchAll ? 'SUCCESSFUL (ALL 100% MATCH)' : 'FAILED');
console.log('Backup verified at:', canonicalBackupPath);
