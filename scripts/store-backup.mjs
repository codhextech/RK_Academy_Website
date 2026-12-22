import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [operation, source, destination] = process.argv.slice(2);
if (!['backup', 'restore'].includes(operation) || !source || !destination) {
  throw new Error('Usage: node scripts/store-backup.mjs backup|restore SOURCE DESTINATION (application must be stopped for restore)');
}
const bytes = fs.readFileSync(path.resolve(source));
const parsed = JSON.parse(bytes);
const data = operation === 'restore' ? parsed.data : parsed;
if (!data.settings || !['users','courses','trainers','blogs','enquiries'].every(key => Array.isArray(data[key]))) throw new Error('Invalid store schema.');
if (operation === 'restore' && crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex') !== parsed.sha256) throw new Error('Backup checksum mismatch.');
const output = operation === 'backup' ? { version: 1, sha256: crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex'), data } : data;
// Never overwrite an existing store or backup. Restore to a new path, verify, then switch while stopped.
fs.writeFileSync(path.resolve(destination), JSON.stringify(output, null, 2), { flag: 'wx', mode: 0o600 });
console.log(`${operation} completed`);
