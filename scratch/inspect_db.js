import { db } from '../server/db.js';

console.log('--- DATABASE INSPECTION ---');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
for (const t of tables) {
  const count = db.prepare(`SELECT COUNT(*) as c FROM "${t.name}"`).get().c;
  console.log(`${t.name}: ${count} rows`);
}

console.log('\n--- USERS BY ROLE ---');
const roleCounts = db.prepare('SELECT role, COUNT(*) as c FROM users GROUP BY role').all();
console.log(roleCounts);

console.log('\n--- FACULTY PROFILES ---');
const fac = db.prepare('SELECT fp.id, fp.user_id, u.name, u.email, fp.department, fp.designation FROM faculty_profiles fp JOIN users u ON fp.user_id = u.id').all();
console.log(fac);
