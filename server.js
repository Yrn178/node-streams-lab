const path = require('path');
const express = require('express');
const { listDirectoryFiles } = require('./services/listFiles');
const { streamMediaFile } = require('./services/streamFile');
const { streamZipArchive } = require('./services/archiveFiles');

const app = express();
const PORT = process.env.PORT || 3000;

const mediaDir = path.join(__dirname, 'media');
const filesDir = path.join(__dirname, 'files');
const publicDir = path.join(__dirname, 'public');

app.use(express.static(publicDir));

app.get('/api/media', async (req, res) => {
  try {
    const items = await listDirectoryFiles(mediaDir);
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Не удалось прочитать папку media' });
  }
});

app.get('/api/stream/:filename', async (req, res) => {
  await streamMediaFile(mediaDir, req.params.filename, req, res);
});

app.get('/api/files', async (req, res) => {
  try {
    const items = await listDirectoryFiles(filesDir);
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Не удалось прочитать папку files' });
  }
});

app.get('/api/archive', async (req, res) => {
  await streamZipArchive(filesDir, req.query.files, res);
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});
