/**
 * Pages Module
 * Handles loading and rendering of individual pages
 */

// Safe DOM builder — never use innerHTML with server-controlled strings
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
}

async function loadStatusPage() {
  try {
    const [sRes, kRes] = await Promise.all([
      fetch('/api/status'),
      fetch('/api/config/apikey'),
    ]);
    if (!sRes.ok) throw new Error(`Status API: HTTP ${sRes.status}`);
    if (!kRes.ok) throw new Error(`Config API: HTTP ${kRes.status}`);
    const s = await sRes.json();
    const k = await kRes.json();

    // Status grid — use textContent, not innerHTML for server values
    const grid = document.getElementById('status-grid');
    grid.innerHTML = '';

    const cards = [
      { icon: '🟢', label: 'System Status', value: (s.status ?? '').toUpperCase(), sub: `FluxPay v${s.version}` },
      { icon: '🌐', label: 'Network', value: s.network, sub: s.facilitator },
      { icon: '🤖', label: 'Agents', value: s.agents, sub: `Claude ${s.claudeEnabled ? '✅ Connected' : '❌ Off'}` },
    ];
    cards.forEach(c => {
      const card = document.createElement('div');
      card.className = 'status-card';
      card.appendChild(el('div', 'sc-icon', c.icon));
      card.appendChild(el('div', 'sc-label', c.label));
      card.appendChild(el('div', 'sc-value', c.value));
      card.appendChild(el('div', 'sc-sub', c.sub));
      grid.appendChild(card);
    });

    const tag = document.getElementById('key-status-tag');
    const hint = document.getElementById('key-hint');
    if (k.configured) {
      tag.textContent = 'Active';
      tag.className = 'tag green';
      hint.textContent = `Current: ${k.masked}`;
    } else {
      tag.textContent = 'Not Configured';
      tag.className = 'tag red';
      hint.textContent = 'Current: No key set (using fallbacks)';
    }

    const eps = [
      { m: 'GET',  p: '/api/premium/research',      pr: '$0.01', pw: true },
      { m: 'GET',  p: '/api/premium/summarize',      pr: '$0.01', pw: true },
      { m: 'GET',  p: '/api/premium/analyze',        pr: '$0.05', pw: true },
      { m: 'GET',  p: '/api/premium/code',           pr: '$0.03', pw: true },
      { m: 'POST', p: '/api/orchestrate',            pr: '',      pw: false },
      { m: 'GET',  p: '/api/agents',                 pr: '',      pw: false },
      { m: 'GET',  p: '/api/wallet/balances',        pr: '',      pw: false },
      { m: 'GET',  p: '/api/wallet/transactions',    pr: '',      pw: false },
      { m: 'GET',  p: '/api/status',                 pr: '',      pw: false },
      { m: 'GET',  p: '/api/events',                 pr: '',      pw: false },
    ];

    const epList = document.getElementById('endpoint-list');
    epList.innerHTML = '';
    eps.forEach(e => {
      const row = document.createElement('div');
      row.className = 'ep-item';

      const method = document.createElement('span');
      method.className = `ep-method ${e.m.toLowerCase()}`;
      method.textContent = e.m;

      const path = document.createElement('span');
      path.className = 'ep-path';
      path.textContent = e.p;

      const price = document.createElement('span');
      if (e.pw) {
        price.className = 'ep-price';
        price.textContent = `🔒 ${e.pr}`;
      } else {
        price.className = 'ep-free';
        price.textContent = 'Free';
      }

      row.appendChild(method);
      row.appendChild(path);
      row.appendChild(price);
      epList.appendChild(row);
    });

    // x402 info — only static strings used here, safe to use innerHTML for structure
    const x4 = s.x402 || {};
    const x402El = document.getElementById('x402-info');
    x402El.innerHTML = '';
    const infoDiv = document.createElement('div');
    infoDiv.style.cssText = 'font-size:12px;color:var(--text-secondary);line-height:1.8;';

    const mwP = document.createElement('p');
    mwP.style.marginBottom = '10px';
    mwP.innerHTML = '<strong style="color:var(--text-primary);">Middleware:</strong> ';
    mwP.appendChild(document.createTextNode(x4.middleware || 'N/A'));

    const clientP = document.createElement('p');
    clientP.style.marginBottom = '10px';
    clientP.innerHTML = '<strong style="color:var(--text-primary);">Client:</strong> ';
    clientP.appendChild(document.createTextNode(x4.client || 'N/A'));

    const flowP = document.createElement('p');
    flowP.style.marginBottom = '10px';
    flowP.innerHTML = '<strong style="color:var(--text-primary);">Flow:</strong>';

    const flowBox = document.createElement('div');
    flowBox.style.cssText = 'background:var(--bg-card-alt);padding:12px 16px;border-radius:var(--radius-sm);font-family:"JetBrains Mono",monospace;font-size:11px;line-height:1.8;color:var(--accent-light);';
    flowBox.textContent = '1. Orchestrator → GET /api/premium/* → Server\n2. Server returns 402 Payment Required\n3. wrapFetchWithPayment auto-signs Stellar USDC tx\n4. Retries with X-PAYMENT header\n5. Facilitator verifies → settles on-chain (~5s)\n6. Server returns 200 OK + Claude response';
    flowBox.style.whiteSpace = 'pre';

    infoDiv.appendChild(mwP);
    infoDiv.appendChild(clientP);
    infoDiv.appendChild(flowP);
    infoDiv.appendChild(flowBox);
    x402El.appendChild(infoDiv);

  } catch (err) {
    console.error('[pages] loadStatusPage failed:', err.message);
    const grid = document.getElementById('status-grid');
    if (grid) grid.innerHTML = '<p style="color:var(--red);padding:16px;">Failed to load status. Is the server running?</p>';
  }
}

async function loadTxPage() {
  try {
    const res = await fetch('/api/wallet/transactions');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const txs = await res.json();

    const cntEl = document.getElementById('tx-cnt');
    const totalEl = document.getElementById('tx-total');
    if (cntEl) cntEl.textContent = txs.length;
    if (totalEl) totalEl.textContent = `${txs.length} Transactions`;

    const tbody = document.getElementById('tx-body');
    tbody.innerHTML = '';

    if (!txs.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.style.cssText = 'text-align:center;padding:32px;color:var(--text-muted);';
      td.textContent = 'No transactions yet. Run the orchestrator first!';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    txs.forEach(tx => {
      const ops = tx.operations || [];
      const op = ops[0] || {};
      let amt = '—';
      if (op.amount) {
        const num = Number.parseFloat(op.amount);
        amt = Number.isFinite(num) ? `${num.toFixed(2)} ${op.asset_code || 'XLM'}` : `${op.amount} ${op.asset_code || 'XLM'}`;
      } else if (op.type === 'invoke_host_function') {
        amt = 'contract call';
      }

      const hash = tx.hash || tx.id || '';
      const timeRaw = tx.created_at || tx.createdAt || null;
      const time = timeRaw ? new Date(timeRaw).toLocaleString() : '—';
      const memoValue = tx.memo_type === 'none' ? 'none' : (tx.memo || '—');
      const opType = op.type ? op.type.replaceAll('_', ' ') : '—';
      const explorerUrl = `https://stellar.expert/explorer/testnet/tx/${hash}`;

      const tr = document.createElement('tr');

      // Hash cell with link
      const hashTd = document.createElement('td');
      if (hash) {
        const a = document.createElement('a');
        a.href = explorerUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className = 'tx-hash';
        a.textContent = `${hash.slice(0, 10)}...${hash.slice(-6)}`;
        hashTd.appendChild(a);
      } else {
        hashTd.textContent = '—';
      }

      const opTd = document.createElement('td');
      opTd.textContent = opType;

      const amtTd = document.createElement('td');
      const amtSpan = document.createElement('span');
      amtSpan.className = 'tx-amount';
      amtSpan.textContent = amt;
      amtTd.appendChild(amtSpan);

      const memoTd = document.createElement('td');
      const memoSpan = document.createElement('span');
      memoSpan.className = 'tx-memo';
      memoSpan.textContent = memoValue;
      memoTd.appendChild(memoSpan);

      const timeTd = document.createElement('td');
      const timeSpan = document.createElement('span');
      timeSpan.className = 'tx-time';
      timeSpan.textContent = time;
      timeTd.appendChild(timeSpan);

      tr.appendChild(hashTd);
      tr.appendChild(opTd);
      tr.appendChild(amtTd);
      tr.appendChild(memoTd);
      tr.appendChild(timeTd);
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error('[pages] loadTxPage failed:', err.message);
    const tbody = document.getElementById('tx-body');
    if (tbody) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.style.cssText = 'text-align:center;padding:32px;color:var(--text-muted);';
      td.textContent = 'Failed to load transactions.';
      tr.appendChild(td);
      tbody.innerHTML = '';
      tbody.appendChild(tr);
    }
  }
}

async function saveApiKey() {
  const key = document.getElementById('api-key-input').value.trim();
  const btn = document.getElementById('btn-save-key');

  if (!key || !key.startsWith('sk-ant-')) {
    alert('Please enter a valid Anthropic API key starting with sk-ant-');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    const res = await fetch('/api/config/apikey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: key }),
    });

    const d = await res.json();
    if (d.success) {
      alert('API Key updated successfully! Agents will now use your key.');
      document.getElementById('api-key-input').value = '';
      loadStatusPage();
    } else {
      alert(`Error: ${d.error || 'Unknown error'}`);
    }
  } catch (err) {
    console.error('[pages] saveApiKey failed:', err.message);
    alert(`Failed to save key: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Update Key';
  }
}
