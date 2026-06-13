/**
 * SSE Module
 * Handles Server-Sent Events connection and feed updates
 */

let evCnt = 0;
let sseRetryDelay = 1000;
const SSE_MAX_RETRY = 30000;

function connectSSE() {
  const es = new EventSource('/api/events');

  es.onmessage = e => {
    try {
      const ev = JSON.parse(e.data);
      sseRetryDelay = 1000; // reset backoff on success
      if (ev.type !== 'connected') addFeed(ev);
    } catch (err) {
      console.error('[sse] Failed to parse event:', err.message);
    }
  };

  es.onerror = () => {
    es.close();
    console.warn(`[sse] Connection lost. Retrying in ${sseRetryDelay}ms...`);
    setTimeout(() => {
      sseRetryDelay = Math.min(sseRetryDelay * 2, SSE_MAX_RETRY);
      connectSSE();
    }, sseRetryDelay);
  };
}

// Safe DOM text setter — prevents XSS
function setText(el, value) {
  el.textContent = String(value ?? '');
}

function addFeed(ev) {
  const f = document.getElementById('feed');
  const em = document.getElementById('feed-empty');
  if (em) em.style.display = 'none';

  evCnt++;
  const evCntEl = document.getElementById('ev-cnt');
  if (evCntEl) evCntEl.textContent = `${evCnt} Events`;

  const el = document.createElement('div');
  el.className = 'fi';

  let ic = '📡', cl = 'agt', lb = '', sb = '';

  switch (ev.type) {
    case 'orchestrator_start':
      ic = '🎯'; cl = 'pln';
      lb = 'Orchestrator Started';
      sb = `Task: ${String(ev.task ?? '').substring(0, 45)}...`;
      break;
    case 'orchestrator_plan':
      ic = '📋'; cl = 'pln';
      lb = `Plan: ${String(ev.plan ?? '').substring(0, 40)}`;
      sb = `${ev.subtaskCount} subtasks`;
      break;
    case 'agent_call':
      ic = '⚡'; cl = 'agt';
      lb = `${String(ev.agent ?? 'Agent')} called`;
      sb = `${ev.cost} USDC | ${ev.paymentFlow || 'stellar'}`;
      highlightAgent(ev.agentId);
      break;
    case 'x402_payment':
      ic = '🔐'; cl = 'x4';
      lb = `x402: ${String(ev.agent ?? '')}`;
      sb = `${ev.amount} ${ev.currency} via x402${ev.verification === 'unverified' ? ' (header pending)' : ''}`;
      break;
    case 'x402_retry':
      ic = '🔁'; cl = 'x4';
      lb = 'x402 retry handled';
      sb = `${String(ev.agent ?? 'agent')} | fallback flow active`;
      break;
    case 'agent_response':
      ic = '✅'; cl = 'ok';
      lb = `${String(ev.agent ?? 'Agent')} responded`;
      sb = `${ev.paidVia ? '[' + ev.paidVia + '] ' : ''}${String(ev.resultPreview || 'Output received').substring(0, 40)}...`;
      break;
    case 'payment':
      ic = '💸'; cl = 'pay';
      lb = `${String(ev.from ?? '')} -> ${String(ev.to ?? '')}`;
      sb = `${ev.amount} ${ev.currency} | ${ev.method || 'stellar'}`;
      break;
    case 'budget_limit':
      ic = '🛑'; cl = 'bgt';
      lb = `Budget: ${String(ev.agent ?? '')} skipped`;
      sb = `Need ${ev.cost}, ${ev.remaining} left`;
      break;
    case 'orchestrator_complete':
      ic = '🏁'; cl = 'ok';
      lb = `Done - ${ev.totalSpent} USDC`;
      sb = `${ev.agentsUsed} agents | ${ev.elapsed}`;
      break;
    case 'error':
      ic = '⚠️'; cl = 'bgt';
      lb = 'Run Error';
      sb = String(ev.message || 'Unknown error').substring(0, 60);
      break;
    default:
      lb = String(ev.type ?? 'event');
      sb = JSON.stringify(ev).substring(0, 60);
  }

  const at = ev.timestamp
    ? new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : null;
  if (at) sb = sb ? `${sb} | ${at}` : at;

  // Build DOM safely — no innerHTML with server data
  const iconEl = document.createElement('div');
  iconEl.className = `fi-icon ${cl}`;
  iconEl.textContent = ic;

  const infoEl = document.createElement('div');
  infoEl.className = 'fi-info';

  const lbEl = document.createElement('div');
  lbEl.className = 'fi-l';
  lbEl.textContent = lb;

  const sbEl = document.createElement('div');
  sbEl.className = 'fi-s';
  sbEl.textContent = sb;

  infoEl.appendChild(lbEl);
  infoEl.appendChild(sbEl);
  el.appendChild(iconEl);
  el.appendChild(infoEl);

  // Explorer link — href is safe (comes from server tx hash, not user input)
  if (ev.explorerUrl) {
    const lk = document.createElement('a');
    lk.href = ev.explorerUrl;
    lk.target = '_blank';
    lk.rel = 'noopener noreferrer';
    lk.className = 'fi-link';
    lk.textContent = 'TX ↗';
    el.appendChild(lk);
  }

  f.prepend(el);

  // Ripple on payment events, toast on key milestones
  if (ev.type === 'payment' || ev.type === 'x402_payment') {
    if (typeof feedRipple === 'function') feedRipple(el);
    if (typeof showToast === 'function') {
      showToast(`💸 ${lb} — ${sb}`, 'payment', 2800);
    }
  }
  if (ev.type === 'orchestrator_complete' && typeof showToast === 'function') {
    showToast(`🏁 Run complete — ${ev.agentsUsed} agents, ${ev.totalSpent} USDC`, 'success');
  }
  if (ev.type === 'budget_limit' && typeof showToast === 'function') {
    showToast(`🛑 Budget limit hit — ${lb}`, 'warning', 4000);
  }
  if (ev.type === 'error' && typeof showToast === 'function') {
    showToast(`❌ ${sb}`, 'error', 4000);
  }

  trackLiveEvent(ev);
}
