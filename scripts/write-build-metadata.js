const fs = require('fs');
const path = require('path');
const { buildMetadata: metadata } = require('../src/runtime/provenance');
try {
  const target = path.join(__dirname, '..', 'public', 'build.json');
  fs.writeFileSync(target, `${JSON.stringify(metadata, null, 2)}\n`, 'utf8');
  console.log(`OMOS build provenance: ${metadata.buildShaShort} · ${metadata.version}`);
} catch (error) {
  console.warn(`OMOS build provenance unavailable: ${error.message}`);
}
