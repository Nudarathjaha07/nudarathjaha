const grid = document.getElementById('programs-grid');
const searchInput = document.getElementById('search-input');
let pyodideInstance = null;
let backendReady = false;

async function ensureBackend() {
  if (backendReady) {
    return true;
  }

  try {
    const response = await fetch('/health');
    if (response.ok) {
      backendReady = true;
      return true;
    }
  } catch (error) {
    console.warn('Backend unavailable:', error);
  }

  return false;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseInputPrompts(code) {
  const prompts = [];
  const regex = /input\(\s*["']([^"']*)["']\s*\)/g;
  let match;

  while ((match = regex.exec(code)) !== null) {
    prompts.push(match[1].trim());
  }

  return prompts;
}

function highlightCode(code) {
  if (window.Prism && Prism.languages && Prism.languages.python) {
    return Prism.highlight(code, Prism.languages.python, 'python');
  }

  return escapeHtml(code);
}

function renderPrograms() {
  const query = searchInput.value.trim().toLowerCase();
  const visiblePrograms = programs.filter((program) => {
    const haystack = `${program.title} ${program.description} ${program.code}`.toLowerCase();
    return haystack.includes(query);
  });

  if (!visiblePrograms.length) {
    grid.innerHTML = '<div class="empty-state">No programs matched your search.</div>';
    return;
  }

  grid.innerHTML = visiblePrograms
    .map((program) => {
      const prompts = parseInputPrompts(program.code);
      const inputFields = prompts.length
        ? `<div class="input-stack">${prompts
            .map(
              (prompt, index) => `
                <label class="input-group">
                  <span>${escapeHtml(prompt)}</span>
                  <input type="text" data-input-index="${index}" placeholder="${escapeHtml(prompt)}" />
                </label>
              `
            )
            .join('')}</div>`
        : '';

      return `
        <article class="program-card">
          <div class="program-header">
            <div>
              <h2 class="program-title">${program.id}. ${escapeHtml(program.title)}</h2>
              <p class="program-description">${escapeHtml(program.description)}</p>
            </div>
            <span class="badge">${program.requiresInput ? 'Input-based' : 'No input'}</span>
          </div>

          <div class="code-shell">
            <pre><code class="language-python">${highlightCode(program.code)}</code></pre>
          </div>

          <div class="card-actions">
            <button class="btn btn--copy" data-action="copy" data-id="${program.id}">Copy Code</button>
            <button class="btn btn--run" data-action="run" data-id="${program.id}">Run Code</button>
          </div>

          ${inputFields}

          <div class="output-console" id="output-${program.id}" aria-live="polite">
            Ready to run.
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('pre code').forEach((block) => {
    if (window.Prism) {
      block.innerHTML = Prism.highlight(block.textContent, Prism.languages.python, 'python');
    }
  });
}

async function copyCode(program) {
  const text = program.code;

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const temp = document.createElement('textarea');
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    return true;
  } catch (error) {
    console.error('Clipboard error:', error);
    return false;
  }
}

async function ensurePyodide() {
  if (pyodideInstance) {
    return pyodideInstance;
  }

  try {
    pyodideInstance = await window.loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/'
    });
    return pyodideInstance;
  } catch (error) {
    throw new Error('Pyodide could not be loaded. Please refresh the page or try again later.');
  }
}

async function refreshHistory() {
  return null;
}

async function runCode(program, button, output) {
  const card = button.closest('.program-card');
  const inputValues = Array.from(card.querySelectorAll('input')).map((input) => input.value);

  button.disabled = true;
  button.textContent = 'Running...';
  output.className = 'output-console is-running';
  output.textContent = 'Connecting to backend...';

  try {
    const backendAvailable = await ensureBackend();
    if (!backendAvailable) {
      throw new Error('Backend server is not reachable. Start it with node server.js.');
    }

    const response = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: program.code,
        inputValues,
        programId: program.id,
        title: program.title
      })
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || 'Backend execution failed.');
    }

    const outputText = [data.stdout, data.stderr].filter(Boolean).join('\n').trim();
    if (data.exitCode !== 0 || outputText.startsWith('Traceback')) {
      output.className = 'output-console is-error';
      output.innerHTML = `<strong>Error</strong><pre>${escapeHtml(outputText || 'Execution failed.')}</pre>`;
    } else {
      output.className = 'output-console is-success';
      output.innerHTML = `<strong>Output</strong><pre>${escapeHtml(outputText || 'No output produced.')}</pre>`;
    }

    await refreshHistory();
  } catch (error) {
    output.className = 'output-console is-error';
    output.innerHTML = `<strong>Execution unavailable</strong><br>${escapeHtml(error.message || 'The backend runtime could not be started.')}`;
  } finally {
    button.disabled = false;
    button.textContent = 'Run Code';
  }
}

grid.addEventListener('click', async (event) => {
  const targetButton = event.target.closest('button');
  if (!targetButton) return;

  const action = targetButton.dataset.action;
  const programId = Number(targetButton.dataset.id);
  const program = programs.find((item) => item.id === programId);

  if (!program) return;

  const output = document.getElementById(`output-${program.id}`);

  if (action === 'copy') {
    const copied = await copyCode(program);
    targetButton.textContent = copied ? 'Copied!' : 'Copy failed';
    window.setTimeout(() => {
      targetButton.textContent = 'Copy Code';
    }, 1400);
  }

  if (action === 'run') {
    await runCode(program, targetButton, output);
  }
});

searchInput.addEventListener('input', renderPrograms);

renderPrograms();
