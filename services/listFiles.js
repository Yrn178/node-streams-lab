const fsp = require('fs/promises');
const path = require('path');

async function listDirectoryFiles(dirPath) {
  await fsp.mkdir(dirPath, { recursive: true });
  const entries = await fsp.readdir(dirPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const fullPath = path.join(dirPath, entry.name);
    const stat = await fsp.stat(fullPath);
    files.push({ name: entry.name, size: stat.size });
  }

  return files;
}

module.exports = { listDirectoryFiles };
