const fsp = require('fs/promises');
const archiverPkg = require('archiver');
const { resolveSafeFile } = require('./safePath');

function createZipInstance(options) {
  if (typeof archiverPkg?.ZipArchive === 'function') {
    return new archiverPkg.ZipArchive('zip', options);
  }
  if (typeof archiverPkg === 'function') {
    return archiverPkg('zip', options);
  }
  if (typeof archiverPkg?.default === 'function') {
    return archiverPkg.default('zip', options);
  }
  if (typeof archiverPkg?.Archiver === 'function') {
    return new archiverPkg.Archiver('zip', options);
  }
  throw new TypeError('Не удалось создать экземпляр ZIP-архиватора из пакета archiver');
}

async function streamZipArchive(filesDir, rawFilesParam, res) {
  const names = Array.isArray(rawFilesParam)
    ? rawFilesParam
    : rawFilesParam !== undefined
      ? [rawFilesParam]
      : [];

  if (names.length === 0) {
    return res.status(400).json({ error: 'Выберите хотя бы один файл' });
  }

  const readyFiles = [];
  for (const rawName of names) {
    const checked = resolveSafeFile(filesDir, rawName);
    if (checked.error) {
      return res.status(checked.status).json({ error: checked.error });
    }

    let stat;
    try {
      stat = await fsp.stat(checked.filePath);
    } catch {
      return res.status(404).json({ error: `Файл не найден: ${checked.fileName}` });
    }

    if (!stat.isFile()) {
      return res.status(400).json({ error: `Некорректный файл: ${checked.fileName}` });
    }

    readyFiles.push({
      name: checked.fileName,
      path: checked.filePath,
      size: stat.size
    });
  }

  const archive = createZipInstance({ zlib: { level: 9 } });
  let clientClosed = false;

  res.on('close', () => {
    if (!res.writableFinished) {
      clientClosed = true;
      archive.abort();
    }
  });

  archive.on('error', (err) => {
    console.error('Ошибка архивации:', err);
    if (!clientClosed && !res.headersSent) {
      res.status(500).json({ error: 'Не удалось собрать архив' });
    } else if (!res.writableEnded) {
      res.end();
    }
  });

  res.status(200);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="bundle.zip"');

  archive.pipe(res);

  for (const file of readyFiles) {
    archive.file(file.path, { name: file.name });
  }

  const manifestText = [
    `Created: ${new Date().toISOString()}`,
    `Count: ${readyFiles.length}`,
    '---',
    ...readyFiles.map((f) => `${f.name} (${f.size} B)`)
  ].join('\n');

  archive.append(manifestText, { name: 'manifest.txt' });
  await archive.finalize();
}

module.exports = { streamZipArchive };