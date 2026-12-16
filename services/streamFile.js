const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { pipeline } = require('stream/promises');
const { resolveSafeFile } = require('./safePath');

const CHUNK_SIZE = 1024 * 1024; // 1 МБ за один чанк

const MIME_MAP = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg'
};

function detectMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

async function streamMediaFile(mediaDir, filename, req, res) {
  const checked = resolveSafeFile(mediaDir, filename);
  if (checked.error) {
    return res.status(checked.status).json({ error: checked.error });
  }

  let stat;
  try {
    stat = await fsp.stat(checked.filePath);
  } catch {
    return res.status(404).json({ error: 'Файл не найден' });
  }

  if (!stat.isFile()) {
    return res.status(404).json({ error: 'Не является файлом' });
  }

  const fileSize = stat.size;
  const contentType = detectMime(checked.filePath);
  const rangeHeader = req.headers.range;

  const ac = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) {
      ac.abort();
    }
  });

  try {
    if (!rangeHeader) {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': fileSize,
        'Accept-Ranges': 'bytes'
      });

      await pipeline(
        fs.createReadStream(checked.filePath),
        res,
        { signal: ac.signal }
      );
      return;
    }

    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
    }

    const start = Number(match[1]);
    const end = match[2]
      ? Math.min(Number(match[2]), fileSize - 1)
      : Math.min(start + CHUNK_SIZE - 1, fileSize - 1);

    if (Number.isNaN(start) || Number.isNaN(end) || start >= fileSize || start > end) {
      return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
    }

    const contentLength = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': contentLength,
      'Content-Type': contentType
    });

    await pipeline(
      fs.createReadStream(checked.filePath, { start, end }),
      res,
      { signal: ac.signal }
    );
  } catch (err) {
    if (err.name === 'AbortError' || res.writableEnded) return;
    console.error('Ошибка при стриминге:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Ошибка передачи медиафайла' });
    } else {
      res.end();
    }
  }
}

module.exports = { streamMediaFile };
