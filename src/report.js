const fs = require('fs');
const path = require('path');
const os = require('os');

const LOGS_DIR = path.join(__dirname, '..', 'logs');
const REPORTS_DIR = path.join(__dirname, '..', 'reports');

if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

function getLatestJsonLog() {
  if (!fs.existsSync(LOGS_DIR)) return null;
  const files = fs.readdirSync(LOGS_DIR)
    .filter(f => f.endsWith('.json'))
    .sort()
    .reverse();
  return files.length > 0 ? path.join(LOGS_DIR, files[0]) : null;
}

function generateHTML(data) {
  const sys = data.system || {};
  const benchmarks = {};
  (data.benchmarks || []).forEach(b => { benchmarks[b.name] = b.results; });

  const cpu = benchmarks.cpu || {};
  const mem = benchmarks.memory || {};
  const disk = benchmarks.disk || {};
  const net = benchmarks.network || {};

  const totalScore = (cpu.score || 0) + (mem.score || 0) + (disk.score || 0) + (net.score || 0);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>VPS Benchmark Report — ${data.session}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Space+Grotesk:wght@300;600;700&display=swap');
  :root {
    --bg: #0a0e17;
    --card: #111827;
    --border: #1e2d45;
    --accent: #00d4ff;
    --green: #00ff88;
    --yellow: #ffd600;
    --red: #ff4757;
    --text: #e2e8f0;
    --dim: #64748b;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: var(--bg); color: var(--text); font-family: 'Space Grotesk', sans-serif; padding: 2rem; }
  h1 { font-size: 2rem; color: var(--accent); margin-bottom: 0.25rem; }
  .subtitle { color: var(--dim); font-family: 'JetBrains Mono', monospace; font-size: 0.85rem; margin-bottom: 2rem; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 1.5rem; }
  .card h2 { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 2px; color: var(--dim); margin-bottom: 1rem; }
  .card h3 { font-size: 1.5rem; color: var(--accent); margin-bottom: 0.5rem; }
  .metric { display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0; border-bottom: 1px solid var(--border); font-size: 0.875rem; }
  .metric:last-child { border-bottom: none; }
  .metric-val { font-family: 'JetBrains Mono', monospace; color: var(--green); font-weight: 700; }
  .metric-unit { color: var(--dim); font-size: 0.75rem; margin-left: 0.25rem; }
  .score-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-bottom: 2rem; }
  .score-card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 1.25rem; text-align: center; }
  .score-card .label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 2px; color: var(--dim); margin-bottom: 0.5rem; }
  .score-card .val { font-size: 2rem; font-weight: 700; font-family: 'JetBrains Mono', monospace; color: var(--accent); }
  .total-score { text-align: center; padding: 2rem; background: linear-gradient(135deg, #0d1f3c, #0a0e17); border: 2px solid var(--accent); border-radius: 16px; margin-bottom: 2rem; }
  .total-score .label { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 3px; color: var(--dim); }
  .total-score .val { font-size: 4rem; font-weight: 700; color: var(--accent); font-family: 'JetBrains Mono', monospace; }
  .sys-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.75rem; margin-bottom: 2rem; }
  .sys-item { background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 0.75rem 1rem; }
  .sys-item .k { font-size: 0.7rem; color: var(--dim); text-transform: uppercase; letter-spacing: 1px; }
  .sys-item .v { font-family: 'JetBrains Mono', monospace; font-size: 0.875rem; color: var(--text); margin-top: 0.25rem; word-break: break-all; }
  footer { text-align: center; color: var(--dim); font-size: 0.75rem; margin-top: 3rem; font-family: 'JetBrains Mono', monospace; }
  @media (max-width: 600px) { .score-grid { grid-template-columns: repeat(2, 1fr); } }
</style>
</head>
<body>
<h1>⚡ VPS Benchmark Report</h1>
<p class="subtitle">Session: ${data.session} | Started: ${data.startedAt} | Finished: ${data.finishedAt || 'N/A'}</p>

<div class="total-score">
  <div class="label">Score Total</div>
  <div class="val">${totalScore}</div>
</div>

<div class="score-grid">
  <div class="score-card"><div class="label">CPU</div><div class="val">${cpu.score || '-'}</div></div>
  <div class="score-card"><div class="label">Memória</div><div class="val">${mem.score || '-'}</div></div>
  <div class="score-card"><div class="label">Disco</div><div class="val">${disk.score || '-'}</div></div>
  <div class="score-card"><div class="label">Rede</div><div class="val">${net.score || '-'}</div></div>
</div>

<h2 style="color:var(--dim);text-transform:uppercase;letter-spacing:2px;font-size:0.75rem;margin-bottom:1rem;">Sistema</h2>
<div class="sys-grid">
  ${[
    ['Hostname', sys.hostname], ['SO', sys.distro || sys.platform], ['Kernel', sys.kernel],
    ['Arch', sys.arch], ['CPU', sys.cpuModel], ['Cores', sys.cpuCores],
    ['RAM Total', sys.totalMemoryGB + ' GB'], ['RAM Livre', sys.freeMemoryGB + ' GB'],
    ['Load Avg', (sys.loadAvg || []).map(l => l.toFixed(2)).join(' / ')],
  ].map(([k, v]) => `<div class="sys-item"><div class="k">${k}</div><div class="v">${v || 'N/A'}</div></div>`).join('')}
</div>

<div class="grid">
  <div class="card">
    <h2>CPU</h2>
    ${cpu.primes ? `<div class="metric"><span>Primos (100K)</span><span class="metric-val">${cpu.primes.elapsed?.toFixed(2)}<span class="metric-unit">ms</span></span></div>` : ''}
    ${cpu.floatingPoint ? `<div class="metric"><span>Float Ops/s</span><span class="metric-val">${(cpu.floatingPoint.opsPerSec || 0).toLocaleString()}</span></div>` : ''}
    ${cpu.matrix ? `<div class="metric"><span>Matrix 200x200</span><span class="metric-val">${cpu.matrix.elapsed?.toFixed(2)}<span class="metric-unit">ms</span></span></div>` : ''}
    ${cpu.sorting ? `<div class="metric"><span>Sort 500K</span><span class="metric-val">${cpu.sorting.elapsed?.toFixed(2)}<span class="metric-unit">ms</span></span></div>` : ''}
    ${cpu.json ? `<div class="metric"><span>JSON ops/s</span><span class="metric-val">${(cpu.json.opsPerSec || 0).toLocaleString()}</span></div>` : ''}
    ${cpu.multiCore ? `<div class="metric"><span>Multi-core ops/s</span><span class="metric-val">${(cpu.multiCore.opsPerSec || 0).toLocaleString()}</span></div>` : ''}
  </div>
  <div class="card">
    <h2>Memória</h2>
    ${mem.readWrite ? `<div class="metric"><span>Write Throughput</span><span class="metric-val">${mem.readWrite.writeThroughput}<span class="metric-unit">MB/s</span></span></div>` : ''}
    ${mem.readWrite ? `<div class="metric"><span>Read Throughput</span><span class="metric-val">${mem.readWrite.readThroughput}<span class="metric-unit">MB/s</span></span></div>` : ''}
    ${mem.copy ? `<div class="metric"><span>Copy Throughput</span><span class="metric-val">${mem.copy.throughputMBps}<span class="metric-unit">MB/s</span></span></div>` : ''}
    ${mem.alloc ? `<div class="metric"><span>Alloc (256MB)</span><span class="metric-val">${mem.alloc.elapsed?.toFixed(2)}<span class="metric-unit">ms</span></span></div>` : ''}
    ${mem.gc ? `<div class="metric"><span>GC ops/s</span><span class="metric-val">${(mem.gc.opsPerSec || 0).toLocaleString()}</span></div>` : ''}
  </div>
  <div class="card">
    <h2>Disco</h2>
    ${disk.seqWrite ? `<div class="metric"><span>Write Seq.</span><span class="metric-val">${disk.seqWrite.throughputMBps}<span class="metric-unit">MB/s</span></span></div>` : ''}
    ${disk.seqRead ? `<div class="metric"><span>Read Seq.</span><span class="metric-val">${disk.seqRead.throughputMBps}<span class="metric-unit">MB/s</span></span></div>` : ''}
    ${disk.randomIO ? `<div class="metric"><span>Read IOPS</span><span class="metric-val">${(disk.randomIO.readIOPS || 0).toLocaleString()}</span></div>` : ''}
    ${disk.randomIO ? `<div class="metric"><span>Write IOPS</span><span class="metric-val">${(disk.randomIO.writeIOPS || 0).toLocaleString()}</span></div>` : ''}
    ${disk.diskInfo ? `<div class="metric"><span>Disco</span><span class="metric-val" style="font-size:0.7rem">${disk.diskInfo.device || ''} ${disk.diskInfo.fstype || ''}</span></div>` : ''}
  </div>
  <div class="card">
    <h2>Rede</h2>
    ${net.dns ? `<div class="metric"><span>DNS médio</span><span class="metric-val">${(net.dns.filter(d=>d.ok).reduce((a,d)=>a+d.elapsed,0)/(net.dns.filter(d=>d.ok).length||1)).toFixed(2)}<span class="metric-unit">ms</span></span></div>` : ''}
    ${net.download ? net.download.filter(d=>d.ok).map(d => `<div class="metric"><span>Download ${d.name}</span><span class="metric-val">${d.mbps}<span class="metric-unit">MB/s</span></span></div>`).join('') : ''}
    ${net.httpLatency ? net.httpLatency.filter(r=>r.ok).slice(0,3).map(r => `<div class="metric"><span>Latência ${r.name}</span><span class="metric-val">${r.avg?.toFixed(0)}<span class="metric-unit">ms</span></span></div>`).join('') : ''}
  </div>
</div>

<footer>
  Gerado por vps-benchmark | Node.js ${process.version} | ${new Date().toLocaleString('pt-BR')}
</footer>
</body>
</html>`;
}

function generateReport() {
  const jsonPath = getLatestJsonLog();
  if (!jsonPath) {
    console.error('❌ Nenhum log JSON encontrado. Execute o benchmark primeiro.');
    process.exit(1);
  }

  console.log(`📊 Gerando relatório a partir de: ${path.basename(jsonPath)}`);
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const html = generateHTML(data);

  const outName = `report-${data.session}.html`;
  const outPath = path.join(REPORTS_DIR, outName);
  fs.writeFileSync(outPath, html);
  console.log(`✅ Relatório salvo: reports/${outName}`);
  return outPath;
}

if (require.main === module) {
  generateReport();
}

module.exports = { generateReport };
