const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
test('MongoDB transactions preserve unrelated records and reject stale updates',async()=>{
 const {MongoClient}=require('mongodb');const client=await MongoClient.connect('mongodb://127.0.0.1:27189/?directConnection=true',{serverSelectionTimeoutMS:5000});
 try{await client.db('admin').command({replSetInitiate:{_id:'rkAudit',members:[{_id:0,host:'127.0.0.1:27189'}]}})}catch(e){if(e.codeName!=='AlreadyInitialized')throw e;}
 for(let i=0;i<50;i++){if((await client.db('admin').command({hello:1})).isWritablePrimary)break;await new Promise(r=>setTimeout(r,200));}
 const name='rk_test_'+Date.now();const db=client.db(name);
 process.env.MONGODB_URI=`mongodb://127.0.0.1:27189/${name}?replicaSet=rkAudit`;process.env.RK_DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'rk-mongo-'));delete process.env.RK_BOOTSTRAP_PASSWORD;
 const store=require('../frontend/src/lib/server/store.ts');
 try{
 await db.collection('events').insertOne({id:'evt-1',title:'Preserve',image:'/images/local.png'});
 await store.syncFromMongoDBIfNeeded(true);assert.equal((await db.collection('events').findOne({id:'evt-1'})).title,'Preserve');
 store.updateAcademySettings({ academyName: 'Fresh Mongo Academy' });await store.waitForStorePersistence();assert.equal((await db.collection('settings').findOne({})).academyName,'Fresh Mongo Academy');
 const lead=store.addEnquiry({type:'contact',fullName:'Synthetic',phone:'0740000000'});await store.waitForStorePersistence();assert.ok(await db.collection('enquiries').findOne({id:lead.id}));
 await db.collection('enquiries').insertOne({id:'independent',fullName:'Other instance'});
 store.updateEnquiryStatus(lead.id,'contacted');await store.waitForStorePersistence();assert.ok(await db.collection('enquiries').findOne({id:'independent'}));
 await db.collection('enquiries').updateOne({id:lead.id},{$set:{status:'enrolled'}});
 store.updateEnquiryStatus(lead.id,'lost');await assert.rejects(store.waitForStorePersistence());assert.equal((await db.collection('enquiries').findOne({id:lead.id})).status,'enrolled');
 await store.syncFromMongoDBIfNeeded(true);assert.equal(store.getAllEnquiries().find(x=>x.id===lead.id).status,'enrolled');
 const backup=path.join(process.env.RK_DATA_DIR,'mongo-backup.json');
 const {execFileSync}=require('node:child_process');
 execFileSync(process.execPath,['scripts/mongo-backup.mjs','backup',backup],{env:process.env,stdio:'pipe'});
 const restoredName=name+'_restore';
 execFileSync(process.execPath,['scripts/mongo-backup.mjs','restore',backup],{env:{...process.env,MONGODB_URI:`mongodb://127.0.0.1:27189/${restoredName}?replicaSet=rkAudit`},stdio:'pipe'});
 assert.equal(await client.db(restoredName).collection('enquiries').countDocuments(),await db.collection('enquiries').countDocuments());
 assert.equal((await client.db(restoredName).collection('events').findOne({id:'evt-1'})).title,'Preserve');
 assert.equal((await client.db(restoredName).collection('settings').findOne({})).academyName,'Fresh Mongo Academy');
 assert.throws(()=>execFileSync(process.execPath,['scripts/mongo-backup.mjs','restore',backup],{env:{...process.env,MONGODB_URI:`mongodb://127.0.0.1:27189/${restoredName}?replicaSet=rkAudit`},stdio:'pipe'}));
 const badBackup=path.join(process.env.RK_DATA_DIR,'bad-mongo-backup.json');
 const parsed=JSON.parse(fs.readFileSync(backup,'utf8'));parsed.data.events=[];fs.writeFileSync(badBackup,JSON.stringify(parsed));
 assert.throws(()=>execFileSync(process.execPath,['scripts/mongo-backup.mjs','restore',badBackup],{env:{...process.env,MONGODB_URI:`mongodb://127.0.0.1:27189/${restoredName}_bad?replicaSet=rkAudit`},stdio:'pipe'}));
 }finally{await require('mongoose').disconnect();await client.close();}
});
