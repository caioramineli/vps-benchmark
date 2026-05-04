#!/usr/bin/env node
'use strict';

const logger = require('./logger');
const { getSystemInfo } = require('./system');
const { runCPUBenchmark } = require('./cpu');
const { runMemoryBenchmark } = require('./memory');
const { runDiskBenchmark } = require('./disk');
const { runNetworkBenchmark } = require('./network');
const { generateReport } = require('./report');

const args = process.argv.slice(2);
const runAll  = args.includes('--all') || args.length === 0;
const runCPU  = runAll || args.includes('--cpu');
const runMem  = runAll || args.includes('--memory');
const runDisk = runAll || args.includes('--disk');
const runNet  = runAll || args.includes('--network');

async function main() {
  logger.header('VPS BENCHMARK — Node.js Performance Suite');
  logger.info('INIT', `Sessão iniciada: ${logger.sessionId}`);
  logger.info('INIT', `Log de texto:    logs/benchmark-${logger.sessionId}.log`);
  logger.info('INIT', `Log JSON:        logs/benchmark-${logger.sessionId}.json`);
  logger.info('INIT', `Node.js:         ${process.version}`);

  const start = Date.now();
  const scores = {};

  // System info (always)
  await getSystemInfo();

  // CPU
  if (runCPU) {
    try {
      const r = await runCPUBenchmark();
      scores.cpu = r.score;
    } catch (e) {
      logger.error('CPU', 'Benchmark falhou: ' + e.message);
    }
  }

  // Memory
  if (runMem) {
    try {
      const r = await runMemoryBenchmark();
      scores.memory = r.score;
    } catch (e) {
      logger.error('MEM', 'Benchmark falhou: ' + e.message);
    }
  }

  // Disk
  if (runDisk) {
    try {
      const r = await runDiskBenchmark();
      scores.disk = r.score;
    } catch (e) {
      logger.error('DISK', 'Benchmark falhou: ' + e.message);
    }
  }

  // Network
  if (runNet) {
    try {
      const r = await runNetworkBenchmark();
      scores.network = r.score;
    } catch (e) {
      logger.error('NET', 'Benchmark falhou: ' + e.message);
    }
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);

  // Final summary
  logger.header('RESUMO FINAL');
  logger.info('RESULT', `Tempo total de execução: ${elapsed}s`);
  if (scores.cpu  !== undefined) logger.metric('RESULT', 'Score CPU',     scores.cpu,    'pts');
  if (scores.memory !== undefined) logger.metric('RESULT', 'Score Memória', scores.memory, 'pts');
  if (scores.disk !== undefined) logger.metric('RESULT', 'Score Disco',   scores.disk,   'pts');
  if (scores.network !== undefined) logger.metric('RESULT', 'Score Rede',    scores.network,'pts');
  logger.success('RESULT', `SCORE TOTAL: ${totalScore} pts`);

  logger.jsonData.summary = { scores, totalScore, elapsedSeconds: parseFloat(elapsed) };
  logger.saveJson();

  // Generate HTML report
  if (runAll) {
    try {
      generateReport();
    } catch (e) {
      logger.warn('REPORT', 'Falha ao gerar relatório HTML: ' + e.message);
    }
  }

  console.log(`\n📁 Logs salvos em: logs/`);
  console.log(`📊 Relatório em:   reports/`);
  console.log(`\n✅ Benchmark concluído em ${elapsed}s\n`);
}

main().catch(err => {
  logger.error('FATAL', err.message);
  console.error(err);
  process.exit(1);
});
