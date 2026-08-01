const http = require('http');
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');

const payload = JSON.stringify({ code: 'print(2+2)', inputValues: [], programId: 999, title: 'check' });

const req = http.request({
  host: '127.0.0.1',
  port: 8002,
  path: '/api/run',
  method: 'POST',
  headers: { 'Content-Type': 'application/json' }
}, (res) => {
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', () => {
    console.log('RUN_RESPONSE=' + body);
    const dbPath = 'c:/Users/unuda/OneDrive/Desktop/CRT/data/programs.db';
    const db = new DatabaseSync(dbPath);
    const row = db.prepare('SELECT COUNT(*) AS count FROM execution_history').get();
    console.log('DB_COUNT=' + row.count);
  });
});

req.on('error', (error) => {
  console.error('REQUEST_ERROR=' + error.message);
  process.exit(1);
});

req.write(payload);
req.end();
