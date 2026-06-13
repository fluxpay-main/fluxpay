/**
 * Animations & UX Enhancement Module
 * Toast notifications, number counters, typing titles,
 * skeleton loaders, confetti burst, ripple effects.
 */

// ─── TOAST ───────────────────────────────────────────────────────────────────

function showToast(msg, type = 'info', duration = 3200) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = { success: '✅', error: '❌', info: '💡', warning: '⚠️', payment: '💸' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || '💡'}</span><span class="toast-msg">${msg}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('out');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }, duration);
}

// ─── ANIMATED NUMBER COUNTER ─────────────────────────────────────────────────

function animateCounter(el, targetText, duration = 900) {
  // Extract number and suffix (e.g. "1234.56 USDC" → num=1234.56, suffix=" USDC")
  const match = String(targetText).match(/^([\d,]+\.?\d*)(.*)$/);
  if (!match) { el.textContent = targetText; return; }

  const target = parseFloat(match[1].replace(/,/g, ''));
  const suffix = match[2] || '';
  const decimals = (match[1].includes('.')) ? match[1].split('.')[1].length : 0;
  const start = performance.now();
  const from = 0;

  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // ease out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = from + (target - from) * eased;
    el.textContent = value.toFixed(decimals) + suffix;
    if (progress < 1) requestAnimationFrame(tick);
    else el.textContent = target.toFixed(decimals) + suffix;
  }
  requestAnimationFrame(tick);
}

// ─── TYPING TITLE EFFECT ─────────────────────────────────────────────────────

function typeTitle(el, text, speed = 38) {
  el.textContent = '';
  let i = 0;
  const cursor = document.createElement('span');
  cursor.style.cssText = 'display:inline-block;width:2px;height:1em;background:var(--accent);margin-left:2px;vertical-align:middle;animation:cursorBlink 0.7s step-end infinite;';
  el.appendChild(cursor);

  // Add keyframe for cursor blink if not present
  if (!document.getElementById('cursor-blink-style')) {
    const s = document.createElement('style');
    s.id = 'cursor-blink-style';
    s.textContent = '@keyframes cursorBlink{0%,100%{opacity:1}50%{opacity:0}}';
    document.head.appendChild(s);
  }

  const iv = setInterval(() => {
    el.insertBefore(document.createTextNode(text[i++]), cursor);
    if (i >= text.length) {
      clearInterval(iv);
      setTimeout(() => cursor.remove(), 600);
    }
  }, speed);
}

// ─── SKELETON LOADERS ────────────────────────────────────────────────────────

function skeletonStart(el, lines = 1) {
  el.dataset.realText = el.textContent;
  el.textContent = '█'.repeat(Math.max(4, Math.round((el.textContent || '──────').length)));
  el.classList.add('skeleton');
}

function skeletonEnd(el, newText) {
  el.classList.remove('skeleton');
  const target = newText !== undefined ? newText : (el.dataset.realText || '');
  el.removeAttribute('data-real-text');
  animateCounter(el, target);
}

// ─── CONFETTI BURST ──────────────────────────────────────────────────────────

function confettiBurst(x, y) {
  const colors = ['#6366f1','#a855f7','#22d3ee','#34d399','#fbbf24','#f472b6'];
  const count = 48;
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:${x}px;top:${y}px;pointer-events:none;z-index:99999;`;
  document.body.appendChild(host);

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    const angle = (Math.random() * 360);
    const dist  = 60 + Math.random() * 120;
    const size  = 4 + Math.random() * 6;
    const color = colors[Math.floor(Math.random() * colors.length)];
    const dx = Math.cos(angle * Math.PI / 180) * dist;
    const dy = Math.sin(angle * Math.PI / 180) * dist;
    const rot = Math.random() * 720 - 360;

    p.style.cssText = `
      position:absolute;
      width:${size}px;height:${size}px;
      border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
      background:${color};
      left:0;top:0;
      animation:confettiP 0.9s ease-out forwards;
      --dx:${dx}px;--dy:${dy}px;--rot:${rot}deg;
      animation-delay:${Math.random() * 0.1}s;
    `;
    host.appendChild(p);
  }

  if (!document.getElementById('confetti-style')) {
    const s = document.createElement('style');
    s.id = 'confetti-style';
    s.textContent = `
      @keyframes confettiP {
        0%   { transform: translate(0,0) rotate(0deg); opacity: 1; }
        100% { transform: translate(var(--dx),var(--dy)) rotate(var(--rot)); opacity: 0; }
      }
    `;
    document.head.appendChild(s);
  }

  setTimeout(() => host.remove(), 1100);
}

// ─── PAYMENT RIPPLE ON FEED ITEM ─────────────────────────────────────────────

function feedRipple(el) {
  el.classList.add('pay-ripple');
  el.addEventListener('animationend', () => el.classList.remove('pay-ripple'), { once: true });
}

// ─── LIVE DOT IN TOPBAR ──────────────────────────────────────────────────────

function injectLiveDot() {
  const pills = document.querySelector('.topbar-pills');
  if (!pills || document.getElementById('live-dot')) return;
  const dot = document.createElement('div');
  dot.className = 'live-dot';
  dot.id = 'live-dot';
  dot.title = 'Live connection active';
  pills.prepend(dot);
}

// ─── WIRE INTO EXISTING FUNCTIONS ────────────────────────────────────────────

// Patch showPage to use typing title
const _origShowPage = typeof showPage === 'function' ? showPage : null;
function showPage(id) {
  if (_origShowPage) _origShowPage(id);
  const titleEl = document.getElementById('topbar-title');
  if (titleEl) {
    const pageTitlesMap = {
      orchestrator: 'Task Orchestrator',
      agents: 'Agent Registry',
      status: 'API Status',
      transactions: 'Transactions',
    };
    typeTitle(titleEl, pageTitlesMap[id] || id);
  }
}

// Patch loadWallets to use skeleton + counter animation
const _origLoadWallets = typeof loadWallets === 'function' ? loadWallets : null;
async function loadWallets() {
  // Skeleton on all balance elements
  ['bal-server','bal-orch','bal-buyer'].forEach(id => {
    const el = document.getElementById(id);
    if (el) skeletonStart(el);
  });

  if (_origLoadWallets) {
    await _origLoadWallets();
    // After load, animate the counters
    ['bal-server','bal-orch','bal-buyer'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        const text = el.textContent;
        el.classList.remove('skeleton');
        el.removeAttribute('data-real-text');
        animateCounter(el, text);
      }
    });
    showToast('Wallet balances refreshed', 'info', 2000);
  }
}

// Patch loadAgentPage to stagger agent cards
const _origLoadAgentPage = typeof loadAgentPage === 'function' ? loadAgentPage : null;
async function loadAgentPage() {
  if (_origLoadAgentPage) {
    await _origLoadAgentPage();
    // Stagger newly added .ac cards
    const cards = document.querySelectorAll('#agent-cards .ac');
    cards.forEach((c, i) => {
      c.style.opacity = '0';
      c.style.transform = 'translateY(16px)';
      c.style.transition = 'none';
      setTimeout(() => {
        c.style.transition = 'opacity 0.3s ease, transform 0.3s ease, border-color 0.2s ease, box-shadow 0.2s ease';
        c.style.opacity = '1';
        c.style.transform = 'translateY(0)';
      }, 60 + i * 70);
    });
  }
}

// Patch showResult to trigger confetti
const _origShowResult = typeof showResult === 'function' ? showResult : null;
function showResult(r) {
  if (_origShowResult) _origShowResult(r);
  // Confetti from center of result panel
  const panel = document.getElementById('result-panel');
  if (panel) {
    const rect = panel.getBoundingClientRect();
    confettiBurst(rect.left + rect.width / 2, rect.top + 60);
  }
  showToast('Task complete! Check results below.', 'success');
}

// Auto-inject live dot when DOM is ready
document.addEventListener('DOMContentLoaded', injectLiveDot);
if (document.readyState !== 'loading') injectLiveDot();
