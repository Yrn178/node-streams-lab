const path = require('path');

function resolveSafeFile(rootDir, rawName) {
  if (typeof rawName !== 'string' || !rawName.trim()) {
    return { error: 'Укажите имя файла', status: 400 };
  }

  const baseName = path.basename(rawName);
  if (baseName !== rawName || baseName === '.' || baseName === '..') {
    return { error: 'Запрещённое имя файла', status: 400 };
  }

  const safeRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(safeRoot, baseName);
  const prefix = safeRoot.endsWith(path.sep) ? safeRoot : safeRoot + path.sep;

  if (!resolvedTarget.startsWith(prefix)) {
    return { error: 'Выход за пределы каталога запрещён', status: 400 };
  }

  return { filePath: resolvedTarget, fileName: baseName };
}

module.exports = { resolveSafeFile };
