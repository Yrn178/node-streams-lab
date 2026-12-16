const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const zlib = require('zlib');
const { pipeline } = require('stream/promises');

const tmpDir = path.join(__dirname, 'tmp');
const logPath = path.join(tmpDir, 'big.log');
const bufGzPath = path.join(tmpDir, 'big-buffer.gz');
const streamGzPath = path.join(tmpDir, 'big-stream.gz');
const targetSizeBytes = 52 * 1024 * 1024;

const getRssMb = () => (process.memoryUsage().rss / 1024 / 1024).toFixed(2);

async function buildLogFile() {
  await fsp.mkdir(tmpDir, { recursive: true });
  const out = fs.createWriteStream(logPath, { encoding: 'utf8' });
  const sampleLine = '2026-12-16T18:55:00.000Z [BENCH] sample-log-entry-00112233445566778899\n';
  const lineSize = Buffer.byteLength(sampleLine, 'utf8');
  let totalWritten = 0;

  while (totalWritten < targetSizeBytes) {
    const ok = out.write(sampleLine);
    totalWritten += lineSize;
    if (!ok) {
      await new Promise((resolve) => out.once('drain', resolve));
    }
  }

  out.end();
  await new Promise((resolve, reject) => {
    out.on('finish', resolve);
    out.on('error', reject);
  });
}

async function compressViaBuffer() {
  const rssStart = getRssMb();
  const t0 = performance.now();

  const content = await fsp.readFile(logPath);
  const zipped = zlib.gzipSync(content);
  await fsp.writeFile(bufGzPath, zipped);

  const elapsed = (performance.now() - t0).toFixed(1);
  const rssEnd = getRssMb();
  console.log(`Буфер:  ${elapsed} мс | RSS: ${rssStart} МБ -> ${rssEnd} МБ`);
}

async function compressViaPipeline() {
  const rssStart = getRssMb();
  const t0 = performance.now();

  await pipeline(
    fs.createReadStream(logPath),
    zlib.createGzip(),
    fs.createWriteStream(streamGzPath)
  );

  const elapsed = (performance.now() - t0).toFixed(1);
  const rssEnd = getRssMb();
  console.log(`Поток:  ${elapsed} мс | RSS: ${rssStart} МБ -> ${rssEnd} МБ`);
}

async function main() {
  console.log('Создаём tmp/big.log...');
  await buildLogFile();
  const st = await fsp.stat(logPath);
  console.log(`Готово: ${(st.size / 1024 / 1024).toFixed(2)} МБ\n`);

  await compressViaBuffer();
  await compressViaPipeline();

  const [bStat, sStat] = await Promise.all([fsp.stat(bufGzPath), fsp.stat(streamGzPath)]);
  console.log(`\nРазмер big-buffer.gz: ${bStat.size} Б | Размер big-stream.gz: ${sStat.size} Б`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
