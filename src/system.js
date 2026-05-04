const os = require('os');
const { execSync } = require('child_process');
const logger = require('./logger');

async function getSystemInfo() {
  logger.section('INFORMAÇÕES DO SISTEMA');

  const info = {
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    release: os.release(),
    cpus: os.cpus(),
    totalMemory: os.totalmem(),
    freeMemory: os.freemem(),
    uptime: os.uptime(),
    loadAvg: os.loadavg(),
    networkInterfaces: os.networkInterfaces(),
  };

  // Try to get extra Linux info
  try {
    info.distro = execSync('cat /etc/os-release 2>/dev/null | grep PRETTY_NAME | cut -d= -f2 | tr -d \'"\'', { encoding: 'utf8' }).trim();
  } catch { info.distro = 'N/A'; }

  try {
    info.kernel = execSync('uname -r', { encoding: 'utf8' }).trim();
  } catch { info.kernel = os.release(); }

  try {
    info.diskInfo = execSync('df -h / 2>/dev/null | tail -1', { encoding: 'utf8' }).trim();
  } catch { info.diskInfo = 'N/A'; }

  try {
    info.cpuModel = execSync("cat /proc/cpuinfo | grep 'model name' | head -1 | cut -d: -f2", { encoding: 'utf8' }).trim();
  } catch { info.cpuModel = info.cpus[0]?.model || 'N/A'; }

  // Display
  logger.info('SYSTEM', `Hostname:    ${info.hostname}`);
  logger.info('SYSTEM', `OS:          ${info.distro || info.platform}`);
  logger.info('SYSTEM', `Kernel:      ${info.kernel}`);
  logger.info('SYSTEM', `Arch:        ${info.arch}`);
  logger.info('SYSTEM', `CPU Model:   ${info.cpuModel}`);
  logger.info('SYSTEM', `CPU Cores:   ${info.cpus.length} (lógicos)`);
  logger.info('SYSTEM', `RAM Total:   ${(info.totalMemory / 1024 / 1024 / 1024).toFixed(2)} GB`);
  logger.info('SYSTEM', `RAM Livre:   ${(info.freeMemory / 1024 / 1024 / 1024).toFixed(2)} GB`);
  logger.info('SYSTEM', `Uptime:      ${Math.floor(info.uptime / 3600)}h ${Math.floor((info.uptime % 3600) / 60)}m`);
  logger.info('SYSTEM', `Load Avg:    ${info.loadAvg.map(l => l.toFixed(2)).join(' / ')} (1m/5m/15m)`);
  logger.info('SYSTEM', `Disco (/):   ${info.diskInfo}`);

  logger.setSystem({
    hostname: info.hostname,
    platform: info.platform,
    arch: info.arch,
    kernel: info.kernel,
    distro: info.distro,
    cpuModel: info.cpuModel,
    cpuCores: info.cpus.length,
    totalMemoryGB: (info.totalMemory / 1024 / 1024 / 1024).toFixed(2),
    freeMemoryGB: (info.freeMemory / 1024 / 1024 / 1024).toFixed(2),
    uptimeSeconds: info.uptime,
    loadAvg: info.loadAvg,
  });

  return info;
}

module.exports = { getSystemInfo };
