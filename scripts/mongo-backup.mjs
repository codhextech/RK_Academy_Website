import fs from 'node:fs';
import crypto from 'node:crypto';
import { MongoClient } from 'mongodb';
const [operation, file] = process.argv.slice(2);
if (!['backup', 'restore'].includes(operation) || !file || !process.env.MONGODB_URI) throw new Error('Set MONGODB_URI; usage: node scripts/mongo-backup.mjs backup|restore FILE');
const collections = ['settings','courses','trainers','blogs','users','enquiries','examresults','events','stories','notifications'];
const client = await MongoClient.connect(process.env.MONGODB_URI);
try {
 const db = client.db(); const session = client.startSession();
 try {
  if (operation === 'backup') {
   const data = {};
   await session.withTransaction(async () => {
    for (const name of collections) data[name] = (await db.collection(name).find({}, {session}).toArray()).map(({_id,...record}) => record);
   }, { readConcern: {level:'snapshot'} });
   fs.writeFileSync(file, JSON.stringify({version:1,sha256:crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex'),data}), {flag:'wx',mode:0o600});
  } else {
   const backup=JSON.parse(fs.readFileSync(file,'utf8'));
   if (backup.version!==1 || crypto.createHash('sha256').update(JSON.stringify(backup.data)).digest('hex')!==backup.sha256 || !collections.every(name=>Array.isArray(backup.data[name]))) throw new Error('Invalid backup.');
   if ((await db.listCollections().toArray()).length) throw new Error('Restore requires a new empty database.');
   await session.withTransaction(async()=>{
    for(const name of collections) if(backup.data[name].length) await db.collection(name).insertMany(backup.data[name],{session});
   });
  }
 } finally {await session.endSession();}
 console.log(`${operation} completed`);
} finally { await client.close(); }
