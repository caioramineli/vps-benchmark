const os = require('os');
const logger = require('./logger');

function benchmarkAlloc(sizeMB = 256) {
  const start = performance.now();
  const buf = Buffer.alloc(sizeMB * 1024 * 1024, 0xAB);
  const elapsed = performance.now() - start;
  const throughput = (sizeMB / (elapsed / 1000)).toFixed(2);
  buf[0]; // prevent optimization
  return { sizeMB, elapsed, throughputMBps: parseFloat(throughput) };
}

function benchmarkReadWrite(sizeMB = 128) {
  const size = sizeMB * 1024 * 1024;
  const buf = Buffer.alloc(size);

  // Write
  const writeStart = performance.now();
  for (let i = 0; i < size; i += 4) buf.writeUInt32LE(i, i);
  const writeElapsed = performance.now() - writeStart;

  // Read
  let sum = 0;
  const readStart = performance.now();
  for (let i = 0; i < size; i += 4) sum += buf.readUInt32LE(i);
  const readElapsed = performance.now() - readStart;

  return {
    sizeMB,
    writeElapsed,
    readElapsed,
    writeThroughput: (sizeMB / (writeElapsed / 1000)).toFixed(2),
    readThroughput: (sizeMB / (readElapsed / 1000)).toFixed(2),
    checksum: sum
  };
}

function benchmarkCopy(sizeMB = 64) {
  const size = sizeMB * 1024 * 1024;
  const src = Buffer.alloc(size, 0xFF);
  const dst = Buffer.alloc(size, 0x00);
  const start = performance.now();
  src.copy(dst);
  const elapsed = performance.now() - start;
  return {
    sizeMB,
    elapsed,
    throughputMBps: (sizeMB / (elapsed / 1000)).toFixed(2)
  };
}

function benchmarkGC(iterations = 500000) {
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    const arr = new Array(100).fill(i);
    arr.reduce((a, b) => a + b, 0);
  }
  const elapsed = performance.now() - start;
  return { iterations, elapsed, opsPerSec: Math.floor(iterations / (elapsed / 1000)) };
}

function benchmarkTypedArrays(sizeMB = 64) {
  const len = (sizeMB * 1024 * 1024) / 8;
  const arr = new Float64Array(len);

  const writeStart = performance.now();
  for (let i = 0; i < len; i++) arr[i] = Math.random();
  const writeElapsed = performance.now() - writeStart;

  let sum = 0;
  const readStart = performance.now();
  for (let i = 0; i < len; i++) sum += arr[i];
  const readElapsed = performance.now() - readStart;

  return {
    sizeMB,
    elements: len,
    writeElapsed,
    readElapsed,
    writeThroughput: (sizeMB / (writeElapsed / 1000)).toFixed(2),
    readThroughput: (sizeMB / (readElapsed / 1000)).toFixed(2),
    checksum: sum
  };
}

function rateMs(val, thresholds, inverse = false) {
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

async function runMemoryBenchmark() {
  logger.section('BENCHMARK DE MEMÓRIA');
  const results = {};

  const totalGB = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
  const freeGB = (os.freemem() / 1024 / 1024 / 1024).toFixed(2);
  logger.info('MEM', `Total: ${totalGB} GB | Livre: ${freeGB} GB`);

  // 1. Alloc
  logger.info('MEM', 'Alocação de buffer (256 MB)...');
  const alloc = benchmarkAlloc(256);
  results.alloc = alloc;
  logger.metric('MEM', 'Throughput (Alloc)', alloc.throughputMBps, 'MB/s', rateMs(alloc.throughputMBps, [2000, 1000, 400], true));
  logger.metric('MEM', 'Tempo (Alloc 256MB)', alloc.elapsed.toFixed(2), 'ms');

  // 2. Read/Write
  logger.info('MEM', 'Leitura/Escrita sequencial (128 MB)...');
  const rw = benchmarkReadWrite(128);
  results.readWrite = rw;
  logger.metric('MEM', 'Throughput (Write)', rw.writeThroughput, 'MB/s', rateMs(parseFloat(rw.writeThroughput), [3000, 1500, 500], true));
  logger.metric('MEM', 'Throughput (Read)', rw.readThroughput, 'MB/s', rateMs(parseFloat(rw.readThroughput), [5000, 2000, 700], true));
  logger.metric('MEM', 'Tempo (Write 128MB)', rw.writeElapsed.toFixed(2), 'ms');
  logger.metric('MEM', 'Tempo (Read 128MB)', rw.readElapsed.toFixed(2), 'ms');

  // 3. Copy
  logger.info('MEM', 'Cópia de buffer (64 MB)...');
  const copy = benchmarkCopy(64);
  results.copy = copy;
  logger.metric('MEM', 'Throughput (Copy)', copy.throughputMBps, 'MB/s', rateMs(parseFloat(copy.throughputMBps), [5000, 2000, 500], true));
  logger.metric('MEM', 'Tempo (Copy 64MB)', copy.elapsed.toFixed(2), 'ms');

  // 4. Typed Arrays
  logger.info('MEM', 'Float64Array (64 MB)...');
  const typed = benchmarkTypedArrays(64);
  results.typedArrays = typed;
  logger.metric('MEM', 'Throughput (Float64 Write)', typed.writeThroughput, 'MB/s');
  logger.metric('MEM', 'Throughput (Float64 Read)', typed.readThroughput, 'MB/s');

  // 5. GC Pressure
  logger.info('MEM', 'Pressão de GC (500K alocações)...');
  const gc = benchmarkGC();
  results.gc = gc;
  logger.metric('MEM', 'Ops/segundo (GC)', gc.opsPerSec.toLocaleString(), 'ops/s');
  logger.metric('MEM', 'Tempo (GC 500K)', gc.elapsed.toFixed(2), 'ms');

  // Score
  const memScore = Math.floor(
    parseFloat(rw.readThroughput) / 10 +
    parseFloat(rw.writeThroughput) / 10 +
    parseFloat(copy.throughputMBps) / 10
  );
  results.score = memScore;
  logger.success('MEM', `Score Memória: ${memScore}`);

  logger.addBenchmarkResult('memory', results);
  return results;
}

module.exports = { runMemoryBenchmark };
