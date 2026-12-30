const { execFileSync } = require('node:child_process');
const path = require('node:path');
const pkg = require('../../package.json');

const validSha = value => /^[0-9a-f]{40}$/i.test(value) && !/^0{40}$/.test(value);
function resolveBuildSha() {
  const env = ['SOURCE_COMMIT', 'GITHUB_SHA', 'COMMIT_SHA', 'OMOS_BUILD_SHA'];
  for (const name of env) {
    const value = String(process.env[name] || '').trim();
    if (validSha(value)) return { buildSha: value.toLowerCase(), source: 'deployment-environment' };
  }
  try {
    const value = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: path.join(__dirname, '..', '..'), encoding:'utf8', stdio:['ignore','pipe','ignore']
    }).trim();
    if (validSha(value)) return {buildSha:value.toLowerCase(),source:'git'};
  } catch (_) { /* Hostinger can strip .git at publication; use explicit deployment environment. */ }
  return {buildSha:'unknown',source:'unresolved'};
}

const {buildSha, source} = resolveBuildSha();
const buildMetadata = Object.freeze({
  service:'omos-site',
  version:pkg.version,
  buildSha,
  buildShaShort:buildSha === 'unknown' ? 'unknown' : buildSha.slice(0,12),
  canonicalHost:process.env.OMOS_CANONICAL_HOST || 'https://omos.onegodian.com',
  runtimeStartedAtUtc:new Date().toISOString(),
  provenance:buildSha === 'unknown' ? 'unresolved' : 'runtime-resolved',
  source,
  versionConfigurationMatches:!process.env.OMOS_VERSION || process.env.OMOS_VERSION === pkg.version
});

module.exports = {buildMetadata};
