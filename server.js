const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 8002;
const rootDir = __dirname;
const dbPath = process.env.CRT_DB_PATH || path.join(rootDir, 'data', 'programs.db');
let db;

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain; charset=utf-8'
  };
  return types[ext] || 'application/octet-stream';
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function initializeDatabase() {
  if (db) {
    return db;
  }

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS execution_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_id INTEGER,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      input_values TEXT NOT NULL DEFAULT '[]',
      stdout TEXT,
      stderr TEXT,
      exit_code INTEGER NOT NULL
    );
  `);
  return db;
}

function saveExecution({ programId, title, inputValues, stdout, stderr, exitCode }) {
  const database = initializeDatabase();
  const statement = database.prepare(`
    INSERT INTO execution_history (program_id, title, created_at, input_values, stdout, stderr, exit_code)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  statement.run(
    programId ?? null,
    title || 'Untitled program',
    new Date().toISOString(),
    JSON.stringify(inputValues || []),
    stdout || '',
    stderr || '',
    exitCode ?? 0
  );
}

function resolvePython() {
  const candidates = [];

  if (process.env.PYTHON_PATH) {
    candidates.push(process.env.PYTHON_PATH);
  }

  const homeDir = process.env.USERPROFILE || 'C:\\Users\\unuda';
  candidates.push(path.join(homeDir, 'AppData', 'Local', 'Programs', 'Python', 'Python312', 'python.exe'));
  candidates.push(path.join(homeDir, 'AppData', 'Local', 'Programs', 'Python', 'Python312-64', 'python.exe'));
  candidates.push(path.join(homeDir, 'AppData', 'Local', 'Programs', 'Python', 'Python311', 'python.exe'));
  candidates.push('python');
  candidates.push('python3');
  candidates.push('py');

  return new Promise((resolve, reject) => {
    const tryNext = (index) => {
      if (index >= candidates.length) {
        reject(new Error('Python executable could not be found.'));
        return;
      }

      const candidate = candidates[index];
      const args = candidate === 'py' ? ['-3', '--version'] : ['--version'];
      const child = spawn(candidate, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let settled = false;

      child.on('error', () => {
        if (!settled) {
          settled = true;
          tryNext(index + 1);
        }
      });

      child.on('close', (code) => {
        if (!settled) {
          settled = true;
          if (code === 0) {
            resolve({
              command: candidate,
              args: candidate === 'py' ? ['-3'] : []
            });
          } else {
            tryNext(index + 1);
          }
        }
      });
    };

    tryNext(0);
  });
}

async function runPython(code, inputValues) {
  const python = await resolvePython();
  if (!python) {
    throw new Error('Python runtime is not available on this machine.');
  }

  console.log('Using Python runtime:', python.command, python.args.join(' '));

  const transformedCode = code.replace(/input\(\s*([^)]*?)\s*\)/g, '__get_input()');
  const wrappedCode = `
import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

_inputs = ${JSON.stringify(inputValues)}

def __get_input():
    if not _inputs:
        raise EOFError("No input values available")
    return _inputs.pop(0)

try:
    exec(${JSON.stringify(transformedCode)})
except Exception:
    sys.stderr.write('Execution error')
    sys.stderr.flush()
`;

  const tempFile = path.join(os.tmpdir(), `crt-program-${Date.now()}-${Math.random().toString(16).slice(2)}.py`);
  fs.writeFileSync(tempFile, wrappedCode, 'utf8');

  return new Promise((resolve, reject) => {
    const child = spawn(python.command, [...python.args, tempFile], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        PYTHONUTF8: '1'
      }
    });
    let stdout = '';
    let stderr = '';

    child.stdin.write(inputValues.join('\n'));
    child.stdin.end();

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', (error) => {
      reject(error);
    });

    child.on('close', (exitCode) => {
      fs.unlink(tempFile, () => {});
      resolve({ stdout: stdout.trim(), stderr: stderr.trim(), exitCode });
    });
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);

    if (req.method === 'POST' && url.pathname === '/api/run') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', async () => {
        try {
          const payload = JSON.parse(body || '{}');
          const result = await runPython(payload.code || '', payload.inputValues || []);
          saveExecution({
            programId: payload.programId,
            title: payload.title,
            inputValues: payload.inputValues || [],
            stdout: result.stdout,
            stderr: result.stderr,
            exitCode: result.exitCode
          });
          sendJson(res, 200, {
            ok: true,
            stdout: result.stdout,
            stderr: result.stderr,
            exitCode: result.exitCode
          });
        } catch (error) {
          sendJson(res, 500, { ok: false, error: error.message });
        }
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      sendJson(res, 200, { ok: true, status: 'ready' });
      return;
    }

    let filePath = url.pathname === '/' ? '/index.html' : url.pathname;
    filePath = path.join(rootDir, decodeURIComponent(filePath));

    if (!filePath.startsWith(rootDir)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': getContentType(filePath) });
    res.end(content);
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Backend server listening on http://127.0.0.1:${PORT}`);
});
