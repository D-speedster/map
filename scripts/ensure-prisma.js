const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');

// Windows cannot replace the engine DLL while another server has it loaded.
const dir = path.join(__dirname, '..', 'node_modules', '.prisma', 'client');
const stamp = path.join(dir, '.dev-fingerprint');
const outputs = ['index.js', 'default.js', 'schema.prisma'];
if (process.platform === 'win32') outputs.push('query_engine-windows.dll.node');

function fingerprint() {
  const hash = createHash('sha256')
    .update(require('prisma/package.json').version)
    .update(require('@prisma/client/package.json').version)
    .update(fs.readFileSync(path.join(__dirname, '..', 'prisma', 'schema.prisma')));
  for (const file of outputs) {
    const stat = fs.statSync(path.join(dir, file));
    hash.update(JSON.stringify([file, stat.size, stat.mtimeMs]));
  }
  return hash.digest('hex');
}

if (fs.existsSync(stamp) && outputs.every(file => fs.existsSync(path.join(dir, file))) &&
    fs.readFileSync(stamp, 'utf8') === fingerprint()) {
  console.log('Prisma Client is up to date.');
} else {
  try {
    execFileSync(process.execPath, [require.resolve('prisma'), 'generate'], { stdio: 'inherit' });
    fs.writeFileSync(stamp, fingerprint());
  } catch (error) {
    if (process.platform === 'win32') {
      console.error('For EPERM on the Prisma DLL, stop other dev servers for this project and retry.');
    }
    process.exitCode = error.status || 1;
  }
}
