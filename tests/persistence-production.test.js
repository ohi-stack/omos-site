const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const { spawn } = require('node:child_process');

function loadWithPool() {
  const filename = require.resolve('../src/runtime/decisionStore');
  delete require.cache[filename];
  const original = Module._load;
  const calls = [];
  const records = new Map(), revisions = [];
  let connections = 0, releases = 0, failNextWrite = false, readinessDenied = false, options;
  class Pool {
    constructor(value){options=value;}
    on() {}
    async end() {}
    async query(sql, params = []) {
      if (readinessDenied && /FROM omos_decision_record[s_]/.test(sql)) throw Error("permission denied private driver context");
      if (/^(BEGIN|COMMIT|ROLLBACK)|pg_advisory_xact_lock|FOR UPDATE|INSERT INTO omos_decision_record_revisions/i.test(sql.trim())) {
        throw Error('transaction statement dispatched on pool');
      }
      if (/SELECT record FROM omos_decision_records/.test(sql)) {
        const row = records.get(params[0]);
        return {rows: row && row.owner_id === params[1] ? [{record: row.record}] : [],rowCount:0};
      }
      return {rows:[],rowCount:0};
    }
    async connect() {
      connections++;
      let pending = new Map(records), pendingRevisions = revisions.slice();
      return {
        query: async (statement, params = []) => {
          const sql = statement.trim();
          calls.push(sql);
          if (/^BEGIN/.test(sql)) return {rows:[],rowCount:0};
          if (/^COMMIT/.test(sql)) {
            records.clear(); for(const [k,v] of pending) records.set(k,v);
            revisions.splice(0,revisions.length,...pendingRevisions);
            return {rows:[],rowCount:0};
          }
          if (/^ROLLBACK/.test(sql)) return {rows:[],rowCount:0};
          if (/SELECT owner_id, revision, record_hash/.test(sql)) return {rows:pending.has(params[0]) ? [pending.get(params[0])] : [],rowCount:0};
          if (/INSERT INTO omos_decision_record_revisions/.test(sql)) {
            pendingRevisions.push({id:params[0],revision:params[1]});
          }
          if (/INSERT INTO omos_decision_records\s*\(/.test(sql)) {
            if (failNextWrite) { failNextWrite = false; throw Error('driver private connection info'); }
            pending.set(params[0],{owner_id:params[1],revision:params[8],record_hash:params[9],record:JSON.parse(params[11])});
          }
          return {rows:[],rowCount:0};
        },
        release() { releases++; }
      };
    }
  }
  Module._load = function(request,...args) {
    if(request==='pg') return { Pool };
    return original.call(this,request,...args);
  };
  const store = require(filename);
  return {store, calls,records,revisions, get connections(){return connections;},get releases(){return releases;},get options(){return options;},
    fail(){failNextWrite=true;}, denyReadiness(){readinessDenied=true;}, restore(){Module._load=original;delete require.cache[filename];}};
}
test('PostgreSQL is not durable until initialized; initialization and record writes use checked-out transactional clients', async() => {
  const env={...process.env}; process.env.DATABASE_URL='postgresql://sample:sample@localhost:5432/test';
  process.env.NODE_ENV='test';process.env.OMOS_DB_SSL='false';
  const fixture=loadWithPool(); const {store}=fixture;
  try {
    assert.equal(store.getPersistenceStatus().durable,false);
    await Promise.all([store.initializePersistence(),store.initializePersistence()]);
    assert.equal(fixture.connections,1,'concurrent initialization must share one in-flight transaction');
    assert.equal(fixture.releases,1);assert.equal(store.getPersistenceStatus().durable,true);
    const record={requestId:'probe_tx',ownerId:'owner-a',mode:'simulation',startedAt:'2026-12-30T00:00:00.000Z'};
    await store.saveRecord(record,'owner-a');
    assert.equal(record.revision,1);assert.equal(fixture.connections,2);assert.equal(fixture.releases,2);
    const stale={...record}; await store.saveRecord(record,'owner-a');assert.equal(record.revision,2);
    await assert.rejects(store.saveRecord(stale,'owner-a'),/record_revision_conflict/);
    fixture.fail();
    await assert.rejects(store.saveRecord(record,'owner-a'),/database_unavailable/);
    assert.equal(record.revision,2,'failed write must not mutate caller revision');
    assert.equal(fixture.revisions.length,2,'failed or conflicting record must not persist extra audit revision');
    assert.equal(fixture.connections,fixture.releases,'all used connections returned');
    assert(fixture.calls.includes('ROLLBACK'));
  } finally { await store.closeStore();fixture.restore();for(const k of Object.keys(process.env)) if(!(k in env)) delete process.env[k];Object.assign(process.env,env); }
});

async function startRuntime(env) {
  const reservation=require('node:net').createServer();
  await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));
  const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
  const child=spawn(process.execPath,[path.join(__dirname,'../server.js')],{
    env:{...process.env,PORT:String(port),NODE_ENV:'production',DATABASE_URL:'',OMOS_REQUIRE_DURABLE_DB:'true',OMOS_ALLOW_MEMORY_PERSISTENCE:'false',OMOS_VERSION:'1.0.1',SOURCE_COMMIT:'',GITHUB_SHA:'',COMMIT_SHA:'',OMOS_BUILD_SHA:'a'.repeat(40),...env},stdio:['ignore','pipe','pipe']
  });
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{child.kill();reject(Error('runtime did not announce port'));},8000);
    child.stdout.on('data',d=>{const m=String(d).match(/OMOS running on (\d+)/);if(m){clearTimeout(timer);resolve({child,base:'http://127.0.0.1:'+m[1]});}});
    child.on('exit',code=>{clearTimeout(timer);reject(Error('runtime exited '+code));});
  });
}
test('direct server entry serves authoritative version and provenance, failing readiness without durable PostgreSQL',async()=>{
  const {child,base}=await startRuntime();
  try{
    const health=await fetch(base+'/health');assert.equal(health.status,200);
    const h=await health.json();assert.equal(h.version,require('../package.json').version);
    assert.equal(h.status,'degraded');assert.equal(h.persistence.durable,false);
    const ready=await fetch(base+'/readyz');assert.equal(ready.status,503);
    const persistence=await fetch(base+'/api/v1/persistence');assert.equal(persistence.status,503);
    const build=await fetch(base+'/build.json');assert.equal(build.status,200);
    const b=await build.json();assert.equal(b.version,h.version);assert.equal(b.buildSha,'a'.repeat(40));assert.equal(b.provenance,'runtime-resolved');assert(Number.isFinite(Date.parse(b.runtimeStartedAtUtc)));
  }finally{child.kill();}
});

test('remote PostgreSQL requires certificate validation; URL sslmode cannot override it',async()=>{
 const previous={...process.env};process.env.NODE_ENV='production';process.env.DATABASE_URL='postgresql://sample:sample@example.test:5432/test?sslmode=require';process.env.OMOS_DB_SSL='true';
 const fixture=loadWithPool();
 try {
  await fixture.store.initializePersistence();
  assert.equal(fixture.options.ssl.rejectUnauthorized,true);
  assert.equal(new URL(fixture.options.connectionString).searchParams.has('sslmode'),false);
  await fixture.store.closeStore();
  process.env.OMOS_DB_SSL='false';
  await assert.rejects(fixture.store.initializePersistence(),/database_tls_required/);
  assert.equal(fixture.store.getPersistenceStatus().durable,false);
 } finally { await fixture.store.closeStore();fixture.restore();for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k];Object.assign(process.env,previous); }
});

test('readiness checks actual Decision Record and revision table access, not only socket connectivity',async()=>{
 const previous={...process.env};process.env.NODE_ENV='test';process.env.DATABASE_URL='postgresql://sample:sample@localhost:5432/test';process.env.OMOS_DB_SSL='false';
 const fixture=loadWithPool();
 try {
  await fixture.store.initializePersistence();
  assert(fixture.calls.some(sql=>/FROM omos_decision_records LIMIT 0/i.test(sql)));
  assert(fixture.calls.some(sql=>/FROM omos_decision_record_revisions LIMIT 0/i.test(sql)));
  fixture.denyReadiness();
  const status=await fixture.store.refreshPersistence();
  assert.equal(status.durable,false);assert.equal(status.initialized,false);assert.equal(status.error,'database_unavailable');
 } finally { await fixture.store.closeStore();fixture.restore();for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k];Object.assign(process.env,previous); }
});
