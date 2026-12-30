const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MEMORY_STORE = new Map();
const MEMORY_REVISIONS = new Map();
const MAX_MEMORY_RUNS = 200;

let pool = null;
let initialized = false;
let initializationError = null;
let initializing = null;

function databaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

function durableRequired() {
  return process.env.OMOS_REQUIRE_DURABLE_DB === 'true' || process.env.NODE_ENV === 'production';
}

function requireOwner(ownerId) {
  const normalized = String(ownerId || '').trim();
  if (!normalized) throw new Error('owner_required');
  return normalized;
}

function databaseOptions() {
  const url = new URL(process.env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw Error('database_configuration_invalid');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const sslDisabled = process.env.OMOS_DB_SSL === 'false';
  if (sslDisabled && !local) throw Error('database_tls_required');
  const sslMode = url.searchParams.get('sslmode');
  if (sslMode && !['require', 'verify-full', ...(sslDisabled && local ? ['disable'] : [])].includes(sslMode)) throw Error('database_tls_required');
  for (const key of ['ssl', 'sslcert', 'sslkey', 'sslrootcert']) {
    if (url.searchParams.has(key)) throw Error('database_configuration_invalid');
  }
  // pg connection-string SSL parameters otherwise replace our verified TLS options.
  url.searchParams.delete('sslmode');
  const ca = process.env.OMOS_DB_SSL_CA;
  const max = Number(process.env.OMOS_DB_POOL_MAX || 5);
  if (!Number.isInteger(max) || max < 1 || max > 50) throw Error('database_configuration_invalid');
  return {
    connectionString: url.toString(),
    ssl: sslDisabled ? false : { rejectUnauthorized: true, ...(ca ? { ca: ca.replace(/\\n/g, '\n') } : {}) },
    max, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000
  };
}

function markUnavailable() {
  initialized = false;
  initializationError = 'database_unavailable';
}

function getPool() {
  if (!databaseConfigured()) return null;
  if (pool) return pool;
  const { Pool } = require('pg');
  pool = new Pool(databaseOptions());
  pool.on('error', () => {
    markUnavailable();
    console.error('OMOS decision-store pool unavailable');
  });
  return pool;
}

async function withTransaction(db, work) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch (_) { markUnavailable(); }
    throw error;
  } finally {
    client.release();
  }
}

function canonicalRecord(record) {
  const copy = JSON.parse(JSON.stringify(record || {}));
  delete copy.recordHash;
  delete copy.previousRecordHash;
  delete copy.revision;
  delete copy.audit;
  delete copy.persistence;
  return copy;
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.keys(value).sort().reduce((out, key) => {
      out[key] = canonicalize(value[key]);
      return out;
    }, {});
  }
  return value;
}

function calculateRecordHash(record, revision, previousRecordHash) {
  const payload = canonicalize({
    revision,
    previousRecordHash: previousRecordHash || null,
    record: canonicalRecord(record)
  });
  return `sha256:${crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex')}`;
}

async function applyMigrations(client) {
  // Serialize concurrent processes before creating/checking migration history.
  await client.query('SELECT pg_advisory_xact_lock(1936028271, 1096040771)');
  await client.query(`
    CREATE TABLE IF NOT EXISTS omos_schema_migrations (
      migration_id TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  const migrationDir = path.join(__dirname, '..', '..', 'db', 'migrations');
  const files = fs.readdirSync(migrationDir).filter((name) => /^\d+.*\.sql$/.test(name)).sort();
  for (const file of files) {
    const already = await client.query('SELECT 1 FROM omos_schema_migrations WHERE migration_id = $1', [file]);
    if (already.rowCount) continue;
    const sql = fs.readFileSync(path.join(migrationDir, file), 'utf8');
    await client.query(sql);
    await client.query('INSERT INTO omos_schema_migrations (migration_id) VALUES ($1)', [file]);
  }
}

async function probeRecordTables(db) {
  // Validate schema and read privileges without loading any customer records.
  await db.query('SELECT request_id, owner_id, revision, record_hash, record FROM omos_decision_records LIMIT 0');
  await db.query('SELECT request_id, owner_id, revision, record_hash, previous_record_hash, record FROM omos_decision_record_revisions LIMIT 0');
}

async function initializePersistence() {
  if (initialized && !initializationError) return getPersistenceStatus();
  if (initializing) return initializing;
  if (!databaseConfigured()) {
    if (durableRequired()) {
      initializationError = 'durable_postgresql_required';
      throw Error(initializationError);
    }
    initialized = true;
    initializationError = null;
    return getPersistenceStatus();
  }
  initializing = Promise.resolve().then(async () => {
    try {
      await withTransaction(getPool(), async (client) => {
        await client.query('SELECT 1');
        await applyMigrations(client);
        await probeRecordTables(client);
      });
      initialized = true;
      initializationError = null;
      return getPersistenceStatus();
    } catch (error) {
      markUnavailable();
      if (['database_configuration_invalid', 'database_tls_required'].includes(error.message)) initializationError = error.message;
      throw Error(initializationError);
    } finally {
      initializing = null;
    }
  });
  return initializing;
}

async function ensureSchema() {
  if (!initialized) await initializePersistence();
}

async function refreshPersistence() {
  // A public status request never starts migrations. Initialization occurs on startup or authorized work.
  if (databaseConfigured() && initialized) {
    try { await probeRecordTables(getPool()); }
    catch (_) { markUnavailable(); }
  }
  return getPersistenceStatus();
}

function remember(record) {
  MEMORY_STORE.set(record.requestId, JSON.parse(JSON.stringify(record)));
  while (MEMORY_STORE.size > MAX_MEMORY_RUNS) {
    const oldest = MEMORY_STORE.keys().next().value;
    MEMORY_STORE.delete(oldest);
    MEMORY_REVISIONS.delete(oldest);
  }
}

function summary(record) {
  return {
    requestId: record.requestId,
    mode: record.mode,
    currentStage: record.currentStage,
    outputStatus: record.outputStatus,
    verificationStatus: record.verificationStatus,
    humanDecision: record.humanGate?.decision || null,
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    liveProviders: record.liveProviders || [],
    simulationProviders: record.simulationProviders || [],
    revision: record.revision || 1,
    recordHash: record.recordHash || null
  };
}

function applyAuditMetadata(record, revision, previousRecordHash) {
  record.revision = revision;
  record.previousRecordHash = previousRecordHash || null;
  record.recordHash = calculateRecordHash(record, revision, previousRecordHash);
  record.audit = {
    chainVersion: '1.0',
    revision,
    previousRecordHash: previousRecordHash || null,
    recordHash: record.recordHash
  };
  return record;
}

async function saveRecord(record, ownerId) {
  const owner = requireOwner(ownerId || record.ownerId);
  const next = JSON.parse(JSON.stringify(record));
  next.ownerId = owner;

  function revisionMetadata(existing) {
    if (existing && existing.owner_id !== owner) throw Error('record_owner_mismatch');
    const prior = existing ? Number(existing.revision) : 0;
    if (prior && Number(record.revision) !== prior) throw Error('record_revision_conflict');
    // A caller cannot claim a previously existing revision for a newly inserted record.
    if (!prior && record.revision != null) throw Error('record_revision_conflict');
    return applyAuditMetadata(next, prior + 1, existing?.record_hash || null);
  }

  if (!databaseConfigured()) {
    if (durableRequired()) throw Error('durable_postgresql_required');
    const revisions = MEMORY_REVISIONS.get(record.requestId) || [];
    const previous = revisions[revisions.length - 1] || null;
    revisionMetadata(previous ? {owner_id:previous.ownerId,revision:previous.revision,record_hash:previous.recordHash} : null);
    revisions.push(JSON.parse(JSON.stringify(next)));
    MEMORY_REVISIONS.set(next.requestId, revisions);
    remember(next);
    Object.assign(record, next);
    return record;
  }

  await ensureSchema();
  try {
    await withTransaction(getPool(), async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [next.requestId]);
      const current = await db.query(
        'SELECT owner_id, revision, record_hash FROM omos_decision_records WHERE request_id = $1 FOR UPDATE',
        [next.requestId]
      );
      revisionMetadata(current.rows[0] || null);
      const { revision, previousRecordHash } = next;
      await db.query(
        `INSERT INTO omos_decision_record_revisions
          (request_id, revision, owner_id, record_hash, previous_record_hash, record)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
        [next.requestId, revision, owner, next.recordHash, previousRecordHash, JSON.stringify(next)]
      );
      await db.query(
        `INSERT INTO omos_decision_records
          (request_id, owner_id, mode, output_status, verification_status, human_decision, started_at, completed_at, updated_at, revision, record_hash, previous_record_hash, record)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9,$10,$11,$12::jsonb)
         ON CONFLICT (request_id) DO UPDATE SET
           owner_id = EXCLUDED.owner_id,
           mode = EXCLUDED.mode,
           output_status = EXCLUDED.output_status,
           verification_status = EXCLUDED.verification_status,
           human_decision = EXCLUDED.human_decision,
           completed_at = EXCLUDED.completed_at,
           updated_at = NOW(),
           revision = EXCLUDED.revision,
           record_hash = EXCLUDED.record_hash,
           previous_record_hash = EXCLUDED.previous_record_hash,
           record = EXCLUDED.record`,
        [next.requestId, owner, next.mode || 'unknown', next.outputStatus || 'UNKNOWN',
          next.verificationStatus || null, next.humanGate?.decision || null,
          next.startedAt || new Date().toISOString(), next.completedAt || null,
          revision, next.recordHash, previousRecordHash, JSON.stringify(next)]
      );
    });
  } catch (error) {
    if (['record_revision_conflict','record_owner_mismatch'].includes(error.message)) throw error;
    markUnavailable();
    throw Error('database_unavailable');
  }
  remember(next);
  Object.assign(record, next);
  return record;
}

async function getRecord(requestId, ownerId) {
  const owner = requireOwner(ownerId);
  if (databaseConfigured()) {
    await ensureSchema();
    const result = await getPool().query(
      'SELECT record FROM omos_decision_records WHERE request_id = $1 AND owner_id = $2 LIMIT 1',
      [requestId, owner]
    );
    if (result.rows[0]?.record) {
      const record = result.rows[0].record;
      remember(record);
      return record;
    }
    return null;
  }
  if (durableRequired()) throw new Error('durable_postgresql_required');
  const record = MEMORY_STORE.get(requestId) || null;
  return record?.ownerId === owner ? JSON.parse(JSON.stringify(record)) : null;
}

async function listRecords(limit = 20, ownerId) {
  const owner = requireOwner(ownerId);
  const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 100));
  if (databaseConfigured()) {
    await ensureSchema();
    const result = await getPool().query(
      'SELECT record FROM omos_decision_records WHERE owner_id = $1 ORDER BY updated_at DESC LIMIT $2',
      [owner, safeLimit]
    );
    return result.rows.map((row) => row.record);
  }
  if (durableRequired()) throw new Error('durable_postgresql_required');
  return [...MEMORY_STORE.values()].filter((record) => record.ownerId === owner).slice(-safeLimit).reverse().map((record) => JSON.parse(JSON.stringify(record)));
}

async function verifyAuditChain(requestId, ownerId) {
  const owner = requireOwner(ownerId);
  let revisions;
  if (databaseConfigured()) {
    await ensureSchema();
    const result = await getPool().query(
      `SELECT revision, owner_id, record_hash, previous_record_hash, record
       FROM omos_decision_record_revisions
       WHERE request_id = $1 AND owner_id = $2
       ORDER BY revision ASC`,
      [requestId, owner]
    );
    revisions = result.rows.map((row) => ({
      revision: Number(row.revision),
      ownerId: row.owner_id,
      recordHash: row.record_hash,
      previousRecordHash: row.previous_record_hash,
      record: row.record
    }));
  } else {
    if (durableRequired()) throw new Error('durable_postgresql_required');
    revisions = (MEMORY_REVISIONS.get(requestId) || []).filter((record) => record.ownerId === owner).map((record) => ({
      revision: record.revision,
      ownerId: record.ownerId,
      recordHash: record.recordHash,
      previousRecordHash: record.previousRecordHash,
      record
    }));
  }

  if (!revisions.length) return { valid: false, reason: 'record_not_found', revisions: 0, headHash: null };
  let previousHash = null;
  for (let i = 0; i < revisions.length; i += 1) {
    const entry = revisions[i];
    if (entry.revision !== i + 1) return { valid: false, reason: 'revision_gap', revisions: revisions.length, headHash: revisions.at(-1).recordHash };
    if ((entry.previousRecordHash || null) !== previousHash) return { valid: false, reason: 'previous_hash_mismatch', revisions: revisions.length, headHash: revisions.at(-1).recordHash };
    const expected = calculateRecordHash(entry.record, entry.revision, entry.previousRecordHash);
    if (expected !== entry.recordHash) return { valid: false, reason: 'record_hash_mismatch', revisions: revisions.length, headHash: revisions.at(-1).recordHash };
    previousHash = entry.recordHash;
  }
  return { valid: true, reason: null, revisions: revisions.length, headHash: previousHash };
}

async function hydrateRecent(limit = 100, ownerId) {
  if (!databaseConfigured()) return 0;
  const records = await listRecords(limit, ownerId);
  records.slice().reverse().forEach(remember);
  return records.length;
}

function getPersistenceStatus() {
  return {
    backend: databaseConfigured() ? 'postgresql' : 'memory',
    durable: databaseConfigured() && initialized && !initializationError,
    durableRequired: durableRequired(),
    configured: databaseConfigured(),
    initialized,
    error: initializationError,
    table: databaseConfigured() ? 'omos_decision_records' : null,
    auditTable: databaseConfigured() ? 'omos_decision_record_revisions' : null
  };
}

async function closeStore() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  initialized = false;
  initializationError = null;
}

function clearMemoryStoreForTests() {
  MEMORY_STORE.clear();
  MEMORY_REVISIONS.clear();
}

module.exports = {
  saveRecord,
  getRecord,
  listRecords,
  hydrateRecent,
  initializePersistence,
  refreshPersistence,
  getPersistenceStatus,
  verifyAuditChain,
  summary,
  closeStore,
  clearMemoryStoreForTests,
  calculateRecordHash
};
