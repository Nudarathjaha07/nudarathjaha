const assert = require('assert');

const baseUrl = 'http://127.0.0.1:8002';

async function waitForServer() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) {
        return;
      }
    } catch (error) {
      // wait for the server to boot
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error('Server did not become ready in time.');
}

(async () => {
  await waitForServer();

  const response = await fetch(`${baseUrl}/api/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'print(42)', inputValues: [] })
  });
  const body = await response.json();

  assert.strictEqual(response.status, 200);
  assert.strictEqual(body.stdout, '42');

  const historyResponse = await fetch(`${baseUrl}/api/history`);
  const historyBody = await historyResponse.json();

  assert.strictEqual(historyResponse.status, 200);
  assert.ok(Array.isArray(historyBody.history));
  assert.ok(historyBody.history.length >= 1);

  const clearResponse = await fetch(`${baseUrl}/api/history`, { method: 'DELETE' });
  const clearBody = await clearResponse.json();

  assert.strictEqual(clearResponse.status, 200);
  assert.strictEqual(clearBody.ok, true);

  const clearedHistoryResponse = await fetch(`${baseUrl}/api/history`);
  const clearedHistoryBody = await clearedHistoryResponse.json();

  assert.strictEqual(clearedHistoryBody.history.length, 0);

  console.log('server persistence test passed');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
