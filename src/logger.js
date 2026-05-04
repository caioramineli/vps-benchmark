const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', 'logs');
const REPORTS_DIR = path.join(__dirname, '..', 'reports');

// Ensure dirs exist
[LOG_DIR, REPORTS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const timestamp = () => new Date().toISOString();
const sessionId = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const logFile = path.join(LOG_DIR, `benchmark-${sessionId}.log`);
const jsonFile = path.join(LOG_DIR, `benchmark-${sessionId}.json`);

const jsonData = {
  session: sessionId,
  startedAt: timestamp(),
  system: {},
  benchmarks: [],
  summary: {}
};

// ANSI color codes (without chalk dependency for logger)
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  white: '\x1b[37m',
  bgBlue: '\x1b[44m',
  bgGreen: '\x1b[42m',
  bgRed: '\x1b[41m',
  bgYellow: '\x1b[43m',
};

function c(color, text) {
  return `${colors[color]}${text}${colors.reset}`;
}

function writeLog(level, category, message, data = null) {
  const ts = timestamp();
  const logLine = `[${ts}] [${level.padEnd(5)}] [${category.padEnd(10)}] ${message}`;
  
  // Write to file (plain text)
  fs.appendFileSync(logFile, logLine + (data ? '\n' + JSON.stringify(data, null, 2) : '') + '\n');
}

const logger = {
  logFile,
  jsonFile,
  sessionId,
  jsonData,

  info(category, message, data = null) {
    writeLog('INFO', category, message, data);
    console.log(`${c('dim', timestamp().slice(11, 23))} ${c('cyan', '●')} ${c('bright', category.padEnd(10))} ${message}`);
    if (data) console.log(c('dim', '  ' + JSON.stringify(data)));
  },

  success(category, message, data = null) {
    writeLog('OK', category, message, data);
    console.log(`${c('dim', timestamp().slice(11, 23))} ${c('green', '✔')} ${c('bright', category.padEnd(10))} ${c('green', message)}`);
    if (data) {
      Object.entries(data).forEach(([k, v]) => {
        console.log(`  ${c('dim', k + ':')} ${c('green', String(v))}`);
      });
    }
  },

  warn(category, message, data = null) {
    writeLog('WARN', category, message, data);
    console.log(`${c('dim', timestamp().slice(11, 23))} ${c('yellow', '⚠')} ${c('bright', category.padEnd(10))} ${c('yellow', message)}`);
  },

  error(category, message, data = null) {
    writeLog('ERROR', category, message, data);
    console.log(`${c('dim', timestamp().slice(11, 23))} ${c('red', '✖')} ${c('bright', category.padEnd(10))} ${c('red', message)}`);
  },

  metric(category, label, value, unit = '', rating = null) {
    const ratingColors = { excellent: 'green', good: 'green', average: 'yellow', poor: 'red' };
    const ratingEmojis = { excellent: '🚀', good: '✅', average: '⚡', poor: '🐌' };
    const col = rating ? ratingColors[rating] || 'white' : 'white';
    const emoji = rating ? ratingEmojis[rating] || '' : '';
    writeLog('METR', category, `${label}: ${value} ${unit} ${rating ? '[' + rating + ']' : ''}`);
    console.log(`  ${c('dim', '›')} ${label.padEnd(30)} ${c(col, String(value).padStart(12))} ${c('dim', unit)} ${emoji}`);
  },

  section(title) {
    const line = '─'.repeat(60);
    console.log(`\n${c('blue', line)}`);
    console.log(`${c('blue', '│')} ${c('bright', title)}`);
    console.log(`${c('blue', line)}`);
    writeLog('SECT', '----------', '=== ' + title + ' ===');
  },

  header(title) {
    const line = '═'.repeat(60);
    console.log(`\n${c('magenta', line)}`);
    console.log(`${c('magenta', '║')}  ${c('bright', title)}`);
    console.log(`${c('magenta', line)}\n`);
    writeLog('HEAD', '==========', '====== ' + title + ' ======');
  },

  saveJson() {
    jsonData.finishedAt = timestamp();
    fs.writeFileSync(jsonFile, JSON.stringify(jsonData, null, 2));
  },

  addBenchmarkResult(name, results) {
    jsonData.benchmarks.push({ name, timestamp: timestamp(), results });
  },

  setSystem(info) {
    jsonData.system = info;
  }
};

module.exports = logger;
