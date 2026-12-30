const https = require('https');

const BASE = (process.env.OMOS_BASE_URL || 'https://omos.onegodian.com').replace(/\/$/, '');
const EXPECTED_VERSION = process.env.OMOS_EXPECTED_VERSION || require('../package.json').version;
const EXPECTED_SHA = String(process.env.OMOS_EXPECTED_SHA || '').trim();

function request(path) {
  return new Promise((resolve, reject) => {
    const req = https.get(`${BASE}${path}`, { timeout: 20000, headers: { Accept: '*/*' } }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
    });
    req.on('timeout', () => req.destroy(new Error(`timeout: ${path}`)));
    req.on('error', reject);
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function json(path) {
  const res = await request(path);
  assert(res.status === 200, `${path} returned HTTP ${res.status}`);
  try { return JSON.parse(res.body); } catch { throw new Error(`${path} did not return JSON`); }
}

async function ok(path) {
  const res = await request(path);
  assert([200, 301, 302].includes(res.status), `${path} returned HTTP ${res.status}`);
  return res;
}

async function run() {
  console.log(`Verifying OMOS canonical runtime: ${BASE}`);

  const failures = [];
  const evidence = {
    status: 'FAIL',
    checkedAtUtc: new Date().toISOString(),
    canonicalHost: BASE,
    expected: {
      version: EXPECTED_VERSION,
      buildSha: EXPECTED_SHA || null
    },
    observed: {
      health: null,
      manifest: null,
      build: null,
      persistence: null,
      providers: null,
      publicSurfaces: {}
    },
    failures
  };

  async function gate(name, fn) {
    try {
      await fn();
    } catch (error) {
      failures.push({ gate: name, message: error.message });
    }
  }

  await gate('health', async () => {
    const health = await json('/api/health');
    evidence.observed.health = {
      status: health.status,
      version: health.version,
      environment: health.environment,
      canonicalHost: health.canonicalHost
    };
    assert(health.status === 'ok', '/api/health status must be ok');
    assert(health.version === EXPECTED_VERSION, `live runtime version ${health.version} != expected ${EXPECTED_VERSION}`);
  });

  await gate('manifest', async () => {
    const manifest = await json('/api/manifest');
    evidence.observed.manifest = {
      version: manifest.version,
      canonicalHost: manifest.canonicalHost,
      status: manifest.status
    };
    assert(manifest.version === EXPECTED_VERSION, `manifest version ${manifest.version} != expected ${EXPECTED_VERSION}`);
    assert(manifest.canonicalHost === BASE, `manifest canonicalHost ${manifest.canonicalHost} != ${BASE}`);
  });

  await gate('build', async () => {
    const build = await json('/build.json');
    evidence.observed.build = {
      service: build.service,
      version: build.version,
      provenance: build.provenance,
      buildSha: build.buildSha
    };
    assert(build.service === 'omos-site', `build metadata service ${build.service || 'unknown'} != omos-site`);
    assert(build.version === EXPECTED_VERSION, `build metadata version ${build.version} != expected ${EXPECTED_VERSION}`);
    assert(build.provenance === 'runtime-resolved', `build provenance is ${build.provenance || 'unknown'}, expected runtime-resolved`);
    assert(build.buildSha && build.buildSha !== 'unknown', 'build SHA is unresolved');
    if (EXPECTED_SHA) {
      assert(build.buildSha === EXPECTED_SHA, `live build SHA ${build.buildSha} != expected ${EXPECTED_SHA}`);
    }
  });

  await gate('persistence', async () => {
    const persistence = await json('/api/v1/persistence');
    evidence.observed.persistence = persistence.persistence || null;
    assert(persistence.persistence?.backend === 'postgresql', `persistence backend is ${persistence.persistence?.backend || 'unknown'}, expected postgresql`);
    assert(persistence.persistence?.durable === true, 'durable PostgreSQL persistence is not active');
    assert(persistence.persistence?.initialized === true, 'PostgreSQL persistence is not initialized');
    assert(!persistence.persistence?.error, `persistence reports error: ${persistence.persistence?.error}`);
  });

  await gate('readiness', async () => {
    const ready = await json('/readyz');
    assert(ready.status === 'ready' && ready.persistence?.durable === true, 'runtime does not report initialized durable readiness');
  });

  await gate('providers', async () => {
    const providerResponse = await json('/api/v1/providers');
    assert(Array.isArray(providerResponse.providers), 'provider status payload must include providers');
    evidence.observed.providers = providerResponse.providers.map((item) => ({
      provider: item.provider,
      configured: item.configured,
      status: item.status,
      healthVerified: item.healthVerified
    }));
  });

  for (const path of ['/', '/ask/', '/dashboard', '/ohi-output-pipeline', '/sitemap.xml']) {
    await gate(`surface:${path}`, async () => {
      const res = await ok(path);
      evidence.observed.publicSurfaces[path] = res.status;
    });
  }

  if (failures.length === 0) {
    evidence.status = 'PASS';
    console.log('OMOS live production evidence PASSED.');
    console.log(JSON.stringify(evidence, null, 2));
    return;
  }

  console.error(`OMOS live production evidence FAILED: ${failures.length} gate(s) failed.`);
  for (const failure of failures) {
    console.error(`- [${failure.gate}] ${failure.message}`);
  }
  console.log(JSON.stringify(evidence, null, 2));
  process.exitCode = 1;
}

run().catch((error) => {
  console.error(`OMOS live production evidence FAILED unexpectedly: ${error.message}`);
  process.exit(1);
});
