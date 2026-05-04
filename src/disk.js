const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const logger = require('./logger');

const TMP_DIR = os.tmpdir();

function cleanFile(filePath) {
  try { fs.unlinkSync(filePath); } catch {}
}

function benchmarkSeqWrite(sizeMB = 128) {
  const filePath = path.join(TMP_DIR, 'vps_bench_seqwrite.tmp');
  const chunkSize = 1024 * 1024; // 1MB chunks
  const chunk = Buffer.alloc(chunkSize, 0xAB);
  const fd = fs.openSync(filePath, 'w');

  const start = performance.now();
  for (let i = 0; i < sizeMB; i++) {
    fs.writeSync(fd, chunk, 0, chunkSize);
  }
  fs.fsyncSync(fd);
  fs.closeSync(fd);
  const elapsed = performance.now() - start;
  cleanFile(filePath);

  return {
    sizeMB,
    elapsed,
    throughputMBps: (sizeMB / (elapsed / 1000)).toFixed(2)
  };
}

function benchmarkSeqRead(sizeMB = 128) {
  const filePath = path.join(TMP_DIR, 'vps_bench_seqread.tmp');
  const chunkSize = 1024 * 1024;
  const chunk = Buffer.alloc(chunkSize, 0xCD);

  // Prepare file
  const fd = fs.openSync(filePath, 'w');
  for (let i = 0; i < sizeMB; i++) fs.writeSync(fd, chunk, 0, chunkSize);
  fs.fsyncSync(fd);
  fs.closeSync(fd);

  // Read
  const buf = Buffer.alloc(chunkSize);
  const rfd = fs.openSync(filePath, 'r');
  const start = performance.now();
  let bytesRead = 0;
  while (true) {
    const n = fs.readSync(rfd, buf, 0, chunkSize);
    if (n === 0) break;
    bytesRead += n;
  }
  fs.closeSync(rfd);
  const elapsed = performance.now() - start;
  cleanFile(filePath);

  return {
    sizeMB: Math.floor(bytesRead / 1024 / 1024),
    elapsed,
    throughputMBps: (sizeMB / (elapsed / 1000)).toFixed(2)
  };
}

function benchmarkRandomIO(ops = 1000, blockSize = 4096) {
  const fileSize = 32 * 1024 * 1024; // 32 MB
  const filePath = path.join(TMP_DIR, 'vps_bench_rand.tmp');
  const buf = Buffer.alloc(blockSize, 0xEF);

  // Prepare
  fs.writeFileSync(filePath, Buffer.alloc(fileSize, 0));

  const maxPos = Math.floor((fileSize - blockSize) / blockSize);

  // Random writes
  const wfd = fs.openSync(filePath, 'r+');
  const writeStart = performance.now();
  for (let i = 0; i < ops; i++) {
    const pos = Math.floor(Math.random() * maxPos) * blockSize;
    fs.writeSync(wfd, buf, 0, blockSize, pos);
  }
  fs.fsyncSync(wfd);
  fs.closeSync(wfd);
  const writeElapsed = performance.now() - writeStart;

  // Random reads
  const rbuf = Buffer.alloc(blockSize);
  const rfd = fs.openSync(filePath, 'r');
  const readStart = performance.now();
  for (let i = 0; i < ops; i++) {
    const pos = Math.floor(Math.random() * maxPos) * blockSize;
    fs.readSync(rfd, rbuf, 0, blockSize, pos);
  }
  fs.closeSync(rfd);
  const readElapsed = performance.now() - readStart;
  cleanFile(filePath);

  return {
    ops,
    blockSizeKB: blockSize / 1024,
    writeIOPS: Math.floor(ops / (writeElapsed / 1000)),
    readIOPS: Math.floor(ops / (readElapsed / 1000)),
    writeElapsed,
    readElapsed
  };
}

function benchmarkSmallFiles(count = 1000) {
  const dir = path.join(TMP_DIR, 'vps_bench_files');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir);

  const content = Buffer.alloc(4096, 0xBB); // 4KB each

  // Create
  const createStart = performance.now();
  for (let i = 0; i < count; i++) {
    fs.writeFileSync(path.join(dir, `file_${i}.tmp`), content);
  }
  const createElapsed = performance.now() - createStart;

  // List
  const listStart = performance.now();
  fs.readdirSync(dir);
  const listElapsed = performance.now() - listStart;

  // Delete
  const deleteStart = performance.now();
  for (let i = 0; i < count; i++) {
    fs.unlinkSync(path.join(dir, `file_${i}.tmp`));
  }
  fs.rmdirSync(dir);
  const deleteElapsed = performance.now() - deleteStart;

  return {
    count,
    createElapsed,
    listElapsed,
    deleteElapsed,
    createOpsPerSec: Math.floor(count / (createElapsed / 1000)),
    deleteOpsPerSec: Math.floor(count / (deleteElapsed / 1000))
  };
}

function getDiskInfo() {
  const results = {};
  try {
    const df = execSync('df -h / 2>/dev/null | tail -1', { encoding: 'utf8' }).trim().split(/\s+/);
    results.device = df[0];
    results.size = df[1];
    results.used = df[2];
    results.available = df[3];
    results.usePercent = df[4];
  } catch {}

  try {
    results.fstype = execSync("df -T / 2>/dev/null | tail -1 | awk '{print $2}'", { encoding: 'utf8' }).trim();
  } catch {}

  return results;
}

function rateVal(val, thresholds, inverse = false) {
  const [t1, t2, t3] = thresholds;
  if (!inverse) {
    if (val < t1) return 'excellent';
    if (val < t2) return 'good';
    if (val < t3) return 'average';
    return 'poor';
  } else {
    if (val > t1) return 'excellent';
    if (val > t2) return 'good';
    if (val > t3) return 'average';
    return 'poor';
  }
}

async function runDiskBenchmark() {
  logger.section('BENCHMARK DE DISCO');
  const results = {};

  const diskInfo = getDiskInfo();
  logger.info('DISK', `Dispositivo: ${diskInfo.device || 'N/A'} | FS: ${diskInfo.fstype || 'N/A'}`);
  logger.info('DISK', `Espaço: ${diskInfo.size || 'N/A'} total | ${diskInfo.available || 'N/A'} livre (${diskInfo.usePercent || 'N/A'} usado)`);
  results.diskInfo = diskInfo;

  // 1. Sequential Write
  logger.info('DISK', 'Escrita sequencial (128 MB)...');
  const seqW = benchmarkSeqWrite(128);
  results.seqWrite = seqW;
  logger.metric('DISK', 'Throughput (Write Seq)', seqW.throughputMBps, 'MB/s', rateVal(parseFloat(seqW.throughputMBps), [500, 200, 50], true));
  logger.metric('DISK', 'Tempo (Write 128MB)', seqW.elapsed.toFixed(2), 'ms');

  // 2. Sequential Read
  logger.info('DISK', 'Leitura sequencial (128 MB)...');
  const seqR = benchmarkSeqRead(128);
  results.seqRead = seqR;
  logger.metric('DISK', 'Throughput (Read Seq)', seqR.throughputMBps, 'MB/s', rateVal(parseFloat(seqR.throughputMBps), [1000, 300, 80], true));
  logger.metric('DISK', 'Tempo (Read 128MB)', seqR.elapsed.toFixed(2), 'ms');

  // 3. Random IO
  logger.info('DISK', 'I/O aleatório (1000 ops, blocos 4KB)...');
  const rand = benchmarkRandomIO(1000, 4096);
  results.randomIO = rand;
  logger.metric('DISK', 'IOPS (Read aleatório)', rand.readIOPS.toLocaleString(), 'IOPS', rateVal(rand.readIOPS, [5000, 1000, 200], true));
  logger.metric('DISK', 'IOPS (Write aleatório)', rand.writeIOPS.toLocaleString(), 'IOPS', rateVal(rand.writeIOPS, [3000, 500, 100], true));

  // 4. Small files
  logger.info('DISK', 'Operações com pequenos arquivos (1000 × 4KB)...');
  const sf = benchmarkSmallFiles(1000);
  results.smallFiles = sf;
  logger.metric('DISK', 'Criação de arquivos', sf.createOpsPerSec.toLocaleString(), 'ops/s');
  logger.metric('DISK', 'Exclusão de arquivos', sf.deleteOpsPerSec.toLocaleString(), 'ops/s');
  logger.metric('DISK', 'Listagem de diretório', sf.listElapsed.toFixed(2), 'ms');

  const diskScore = Math.floor(
    parseFloat(seqW.throughputMBps) * 2 +
    parseFloat(seqR.throughputMBps) * 2 +
    rand.readIOPS / 10
  );
  results.score = diskScore;
  logger.success('DISK', `Score Disco: ${diskScore}`);

  logger.addBenchmarkResult('disk', results);
  return results;
}

module.exports = { runDiskBenchmark };
