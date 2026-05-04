const http = require('http');
const https = require('https');
const dns = require('dns').promises;
const logger = require('./logger');

function httpGet(url, timeout = 10000) {
  return new Promise((resolve) => {
    const start = performance.now();
    const proto = url.startsWith('https') ? https : http;
    const req = proto.get(url, { timeout }, (res) => {
      let size = 0;
      res.on('data', (chunk) => size += chunk.length);
      res.on('end', () => {
        const elapsed = performance.now() - start;
        resolve({ elapsed, statusCode: res.statusCode, size, ok: true });
      });
    });
    req.on('error', (err) => resolve({ elapsed: performance.now() - start, ok: false, error: err.message }));
    req.on('timeout', () => { req.destroy(); resolve({ elapsed: timeout, ok: false, error: 'timeout' }); });
  });
}

async function benchmarkDNS(hosts = ['google.com', 'cloudflare.com', 'github.com', '1.1.1.1']) {
  const results = [];
  for (const host of hosts) {
    const start = performance.now();
    try {
      const addr = await dns.resolve4(host).catch(() => dns.resolve(host));
      const elapsed = performance.now() - start;
      results.push({ host, elapsed, resolved: addr[0], ok: true });
    } catch (e) {
      results.push({ host, elapsed: performance.now() - start, ok: false, error: e.message });
    }
  }
  return results;
}

async function benchmarkHTTPLatency(targets) {
  const results = [];
  for (const { name, url } of targets) {
    const timings = [];
    for (let i = 0; i < 3; i++) {
      const r = await httpGet(url, 8000);
      if (r.ok) timings.push(r.elapsed);
    }
    if (timings.length > 0) {
      const avg = timings.reduce((a, b) => a + b, 0) / timings.length;
      const min = Math.min(...timings);
      results.push({ name, url, avg, min, samples: timings.length, ok: true });
    } else {
      results.push({ name, url, ok: false });
    }
  }
  return results;
}

async function benchmarkDownloadSpeed() {
  // Use a small public file to test download
  const testUrls = [
    { name: 'Cloudflare 1MB', url: 'https://speed.cloudflare.com/__down?bytes=1048576' },
    { name: 'GitHub raw', url: 'https://raw.githubusercontent.com/torvalds/linux/master/README' },
  ];

  const results = [];
  for (const { name, url } of testUrls) {
    const r = await httpGet(url, 15000);
    if (r.ok && r.size > 0) {
      const mbps = ((r.size / 1024 / 1024) / (r.elapsed / 1000)).toFixed(2);
      results.push({ name, sizeMB: (r.size / 1024 / 1024).toFixed(3), elapsed: r.elapsed, mbps, ok: true });
    } else {
      results.push({ name, ok: false, error: r.error });
    }
  }
  return results;
}

async function benchmarkConcurrent(url, concurrency = 10) {
  const start = performance.now();
  const promises = Array.from({ length: concurrency }, () => httpGet(url, 10000));
  const results = await Promise.all(promises);
  const elapsed = performance.now() - start;
  const ok = results.filter(r => r.ok).length;
  const avgLatency = results.filter(r => r.ok).reduce((a, r) => a + r.elapsed, 0) / (ok || 1);
  return { concurrency, elapsed, ok, failed: concurrency - ok, avgLatency };
}

function rateMs(ms, thresholds) {
  if (ms < thresholds[0]) return 'excellent';
  if (ms < thresholds[1]) return 'good';
  if (ms < thresholds[2]) return 'average';
  return 'poor';
}

async function runNetworkBenchmark() {
  logger.section('BENCHMARK DE REDE');
  const results = {};

  // 1. DNS
  logger.info('NET', 'Resolução DNS...');
  const dnsResults = await benchmarkDNS();
  results.dns = dnsResults;
  for (const d of dnsResults) {
    if (d.ok) {
      logger.metric('NET', `DNS ${d.host}`, d.elapsed.toFixed(2), 'ms', rateMs(d.elapsed, [30, 80, 200]));
    } else {
      logger.warn('NET', `DNS ${d.host} falhou: ${d.error}`);
    }
  }
  const avgDns = dnsResults.filter(r => r.ok).reduce((a, r) => a + r.elapsed, 0) / (dnsResults.filter(r => r.ok).length || 1);
  logger.metric('NET', 'DNS Médio', avgDns.toFixed(2), 'ms', rateMs(avgDns, [30, 80, 200]));

  // 2. HTTP Latency
  logger.info('NET', 'Latência HTTP para endpoints públicos...');
  const latencyTargets = [
    { name: 'Cloudflare', url: 'https://www.cloudflare.com/' },
    { name: 'Google', url: 'https://www.google.com/' },
    { name: 'GitHub', url: 'https://github.com/' },
    { name: 'AWS', url: 'https://aws.amazon.com/' },
  ];
  const httpResults = await benchmarkHTTPLatency(latencyTargets);
  results.httpLatency = httpResults;
  for (const r of httpResults) {
    if (r.ok) {
      logger.metric('NET', `Latência ${r.name}`, r.avg.toFixed(2), 'ms', rateMs(r.avg, [100, 300, 800]));
    } else {
      logger.warn('NET', `${r.name} inacessível`);
    }
  }

  // 3. Download speed
  logger.info('NET', 'Teste de velocidade de download...');
  const dlResults = await benchmarkDownloadSpeed();
  results.download = dlResults;
  for (const r of dlResults) {
    if (r.ok) {
      logger.metric('NET', `Download ${r.name}`, r.mbps, 'MB/s', parseFloat(r.mbps) > 10 ? 'excellent' : parseFloat(r.mbps) > 2 ? 'good' : 'average');
      logger.metric('NET', `Tamanho ${r.name}`, r.sizeMB, 'MB');
    } else {
      logger.warn('NET', `Download ${r.name} falhou: ${r.error}`);
    }
  }

  // 4. Concurrent
  logger.info('NET', 'Teste de requisições concorrentes (10x)...');
  try {
    const cc = await benchmarkConcurrent('https://www.cloudflare.com/', 10);
    results.concurrent = cc;
    logger.metric('NET', 'Concorrência (10)', cc.elapsed.toFixed(2), 'ms total');
    logger.metric('NET', 'Sucesso', `${cc.ok}/${cc.concurrency}`, '');
    logger.metric('NET', 'Latência média', cc.avgLatency.toFixed(2), 'ms');
  } catch (e) {
    logger.warn('NET', 'Teste concorrente falhou: ' + e.message);
  }

  const okDL = dlResults.filter(r => r.ok);
  const netScore = Math.floor(
    (okDL.length > 0 ? parseFloat(okDL[0].mbps) * 10 : 0) +
    (1000 / avgDns) * 5
  );
  results.score = netScore;
  logger.success('NET', `Score Rede: ${netScore}`);

  logger.addBenchmarkResult('network', results);
  return results;
}

module.exports = { runNetworkBenchmark };
