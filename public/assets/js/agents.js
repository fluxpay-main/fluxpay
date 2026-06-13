/**
 * Agents Module
 * Handles agent registry loading and display
 */

// Safe text helper — prevents XSS by never using innerHTML with server data
function safe(str) {
  const d = document.createElement('div');
  d.textContent = String(str ?? '');
  return d.innerHTML;
}

async function loadAgents() {
  try {
    const res = await fetch('/api/agents');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const agents = await res.json();
    document.getElementById('nav-cnt').textContent = agents.length;

    const container = document.getElementById('sb-agents');
    container.innerHTML = '';
    agents.forEach(a => {
      const div = document.createElement('div');
      div.className = 'sb-agent';
      div.id = `agent-${safe(a.id)}`;
      div.innerHTML = `
        <span class="dot-on"></span>
        <div class="sb-agent-info">
          <div class="sb-agent-name"></div>
          <div class="sb-agent-price"></div>
        </div>
      `;
      div.querySelector('.sb-agent-name').textContent = a.name;
      div.querySelector('.sb-agent-price').textContent = `${a.price} USDC`;
      container.appendChild(div);
    });
  } catch (err) {
    console.error('[agents] loadAgents failed:', err.message);
  }
}

async function loadAgentPage() {
  try {
    const res = await fetch('/api/agents');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const agents = await res.json();

    const container = document.getElementById('agent-cards');
    container.innerHTML = '';
    agents.forEach(a => {
      const card = document.createElement('div');
      card.className = 'ac';
      card.innerHTML = `
        <div class="ac-head">
          <div class="ac-name"></div>
          <div class="ac-status"><span class="dot-on"></span> Online</div>
        </div>
        <div class="ac-desc"></div>
        <div class="ac-meta">
          <span class="ac-tag price">💰 <span class="ac-price"></span> <span class="ac-currency"></span></span>
          <span class="ac-tag model">🤖 <span class="ac-model"></span></span>
          <span class="ac-tag endpoint">🔌 <span class="ac-endpoint"></span></span>
        </div>
      `;
      card.querySelector('.ac-name').textContent = a.name;
      card.querySelector('.ac-desc').textContent = a.description || a.capability || '';
      card.querySelector('.ac-price').textContent = a.price;
      card.querySelector('.ac-currency').textContent = a.currency;
      card.querySelector('.ac-model').textContent = a.model;
      card.querySelector('.ac-endpoint').textContent = a.endpoint;
      container.appendChild(card);
    });
  } catch (err) {
    console.error('[agents] loadAgentPage failed:', err.message);
    const container = document.getElementById('agent-cards');
    if (container) container.innerHTML = '<p style="color:var(--text-muted);padding:16px;">Failed to load agents. Is the server running?</p>';
  }
}

function highlightAgent(id) {
  const c = document.getElementById(`agent-${id}`);
  if (c) {
    c.querySelector('.dot-on')?.classList.add('pulse');
    setTimeout(() => c.querySelector('.dot-on')?.classList.remove('pulse'), 3000);
  }
}
