const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const os = require('os');
const logger = require('./logger');

// --- Worker thread code ---
function workerTask(iterations) {
  let result = 0;
  // Integer arithmetic
  for (let i = 0; i < iterations; i++) {
    result += Math.sqrt(i) * Math.sin(i) * Math.cos(i);
  }
  return result;
}

if (!isMainThread) {
  const result = workerTask(workerData.iterations);
  parentPort.postMessage({ result, done: true });
}

// --- Benchmarks ---

function benchmarkPrimes(limit = 100000) {
  const start = performance.now();
  const sieve = new Uint8Array(limit + 1).fill(1);
  sieve[0] = sieve[1] = 0;
  for (let i = 2; i * i <= limit; i++) {
    if (sieve[i]) {
      for (let j = i * i; j <= limit; j += i) sieve[j] = 0;
    }
  }
  let count = 0;
  for (let i = 2; i <= limit; i++) if (sieve[i]) count++;
  const elapsed = performance.now() - start;
  return { count, elapsed };
}

function benchmarkFibonacci(n = 40) {
  const start = performance.now();
  function fib(n) {
    if (n <= 1) return n;
    let a = 0, b = 1;
    for (let i = 2; i <= n; i++) {
      [a, b] = [b, a + b];
    }
    return b;
  }
  const result = fib(n);
  const elapsed = performance.now() - start;
  return { result, elapsed };
}

function benchmarkFloatingPoint(iterations = 5_000_000) {
  const start = performance.now();
  let x = 1.0;
  for (let i = 0; i < iterations; i++) {
    x = Math.sqrt(x + 1.123456789) * 0.999;
  }
  const elapsed = performance.now() - start;
  const opsPerSec = Math.floor(iterations / (elapsed / 1000));
  return { elapsed, opsPerSec, result: x };
}

function benchmarkMatrixMultiply(size = 200) {
  const start = performance.now();
  const A = Array.from({ length: size }, () => Array.from({ length: size }, () => Math.random()));
  const B = Array.from({ length: size }, () => Array.from({ length: size }, () => Math.random()));
  const C = Array.from({ length: size }, () => new Array(size).fill(0));
  for (let i = 0; i < size; i++)
    for (let k = 0; k < size; k++)
      for (let j = 0; j < size; j++)
        C[i][j] += A[i][k] * B[k][j];
  const elapsed = performance.now() - start;
  return { elapsed, size };
}

function benchmarkSorting(n = 500000) {
  const arr = Array.from({ length: n }, () => Math.random());
  const start = performance.now();
  arr.sort((a, b) => a - b);
  const elapsed = performance.now() - start;
  return { elapsed, elements: n };
}

function benchmarkStringOps(iterations = 500000) {
  const start = performance.now();
  let s = '';
  for (let i = 0; i < iterations; i++) {
    s = `benchmark_${i}_test_${Math.random().toString(36).slice(2)}`;
    s.toUpperCase().split('_').join('-');
  }
  const elapsed = performance.now() - start;
  return { elapsed, opsPerSec: Math.floor(iterations / (elapsed / 1000)) };
}

function benchmarkJSON(iterations = 100000) {
  const obj = { id: 1, name: 'vps-bench', data: [1, 2, 3], nested: { value: true, ts: Date.now() } };
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    JSON.parse(JSON.stringify({ ...obj, i }));
  }
  const elapsed = performance.now() - start;
  return { elapsed, opsPerSec: Math.floor(iterations / (elapsed / 1000)) };
}

function benchmarkMultiCore() {
  return new Promise((resolve) => {
    const cores = os.cpus().length;
    const iterations = 10_000_000;
    const results = [];
    let completed = 0;
    const start = performance.now();

    for (let i = 0; i < cores; i++) {
      const w = new Worker(__filename, { workerData: { iterations } });
      w.on('message', (msg) => {
        results.push(msg.result);
        completed++;
        if (completed === cores) {
          const elapsed = performance.now() - start;
          resolve({ elapsed, cores, opsPerSec: Math.floor((cores * iterations) / (elapsed / 1000)) });
        }
      });
      w.on('error', () => {
        completed++;
        if (completed === cores) resolve({ elapsed: 0, cores, error: true });
      });
    }
  });
}

function rateMs(ms, thresholds) {
  if (ms < thresholds[0]) return 'excellent';
  if (ms < thresholds[1]) return 'good';
  if (ms < thresholds[2]) return 'average';
  return 'poor';
}

async function runCPUBenchmark() {
  logger.section('BENCHMARK DE CPU');
  const results = {};

  // 1. Primes
  logger.info('CPU', 'Crivo de Eratóstenes (primos até 100.000)...');
  const primes = benchmarkPrimes();
  results.primes = primes;
  logger.metric('CPU', 'Primos encontrados', primes.count, 'primos');
  logger.metric('CPU', 'Tempo (Sieve)', primes.elapsed.toFixed(2), 'ms', rateMs(primes.elapsed, [50, 150, 400]));

  // 2. Fibonacci
  logger.info('CPU', 'Fibonacci iterativo (n=40)...');
  const fib = benchmarkFibonacci(40);
  results.fibonacci = fib;
  logger.metric('CPU', 'Fibonacci(40)', fib.result, '');
  logger.metric('CPU', 'Tempo (Fibonacci)', fib.elapsed.toFixed(3), 'ms', rateMs(fib.elapsed, [1, 5, 20]));

  // 3. Float ops
  logger.info('CPU', 'Operações de ponto flutuante (5M ops)...');
  const fp = benchmarkFloatingPoint();
  results.floatingPoint = fp;
  logger.metric('CPU', 'Ops/segundo (Float)', fp.opsPerSec.toLocaleString(), 'ops/s', fp.opsPerSec > 10_000_000 ? 'excellent' : fp.opsPerSec > 5_000_000 ? 'good' : fp.opsPerSec > 2_000_000 ? 'average' : 'poor');
  logger.metric('CPU', 'Tempo (Float)', fp.elapsed.toFixed(2), 'ms');

  // 4. Matrix
  logger.info('CPU', 'Multiplicação de matrizes 200x200...');
  const mat = benchmarkMatrixMultiply(200);
  results.matrix = mat;
  logger.metric('CPU', 'Tempo (Matrix 200x200)', mat.elapsed.toFixed(2), 'ms', rateMs(mat.elapsed, [200, 600, 1500]));

  // 5. Sort
  logger.info('CPU', 'Ordenação de 500.000 elementos...');
  const sort = benchmarkSorting();
  results.sorting = sort;
  logger.metric('CPU', 'Tempo (Sort 500K)', sort.elapsed.toFixed(2), 'ms', rateMs(sort.elapsed, [80, 200, 500]));

  // 6. String ops
  logger.info('CPU', 'Operações de string (500K)...');
  const str = benchmarkStringOps();
  results.strings = str;
  logger.metric('CPU', 'Ops/segundo (String)', str.opsPerSec.toLocaleString(), 'ops/s');
  logger.metric('CPU', 'Tempo (Strings)', str.elapsed.toFixed(2), 'ms');

  // 7. JSON
  logger.info('CPU', 'Serialize/Deserialize JSON (100K)...');
  const json = benchmarkJSON();
  results.json = json;
  logger.metric('CPU', 'Ops/segundo (JSON)', json.opsPerSec.toLocaleString(), 'ops/s');
  logger.metric('CPU', 'Tempo (JSON)', json.elapsed.toFixed(2), 'ms');

  // 8. Multi-core
  logger.info('CPU', `Multi-core stress test (${os.cpus().length} cores)...`);
  try {
    const mc = await benchmarkMultiCore();
    results.multiCore = mc;
    logger.metric('CPU', 'Ops/segundo (Multi-core)', mc.opsPerSec.toLocaleString(), 'ops/s', mc.opsPerSec > 100_000_000 ? 'excellent' : mc.opsPerSec > 50_000_000 ? 'good' : 'average');
    logger.metric('CPU', 'Tempo (Multi-core)', mc.elapsed.toFixed(2), 'ms');
  } catch (e) {
    logger.warn('CPU', 'Multi-core test falhou: ' + e.message);
  }

  // Score
  const cpuScore = Math.floor(
    (fp.opsPerSec / 100000) +
    (1000 / primes.elapsed) * 100 +
    (1000 / mat.elapsed) * 50
  );
  results.score = cpuScore;
  logger.success('CPU', `Score CPU: ${cpuScore}`, null);

  logger.addBenchmarkResult('cpu', results);
  return results;
}

module.exports = { runCPUBenchmark };
