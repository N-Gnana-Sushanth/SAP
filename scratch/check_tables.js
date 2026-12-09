import { initDatabase, db } from '../server/db.js';

initDatabase();
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='password_reset_otps'").all();
console.log('password_reset_otps table exists:', tables.length > 0);
const columns = db.prepare("PRAGMA table_info(password_reset_otps)").all();
console.log('password_reset_otps columns:', columns.map(c => c.name));
