// ── HTTPS page JS — secure demo ──────────────────────────────────────────────

const encLog   = document.getElementById('enc-log');
const atkLog   = document.getElementById('https-attack-log');

function addEncLog(msg, cls = 'log-success') {
  if (encLog.querySelector('.log-placeholder')) encLog.innerHTML = '';
  const line    = document.createElement('div');
  line.className = cls;
  line.innerHTML = `<span class="log-time">[${new Date().toLocaleTimeString()}]</span>  ${msg}`;
  encLog.appendChild(line);
  encLog.scrollTop = encLog.scrollHeight;
}

function addAtkLog(msg, cls = 'log-info') {
  if (atkLog.querySelector('.log-placeholder')) atkLog.innerHTML = '';
  const line    = document.createElement('div');
  line.className = cls;
  line.innerHTML = `<span class="log-time">[${new Date().toLocaleTimeString()}]</span>  ${msg}`;
  atkLog.appendChild(line);
  atkLog.scrollTop = atkLog.scrollHeight;
}

// ── TLS Handshake animation ───────────────────────────────────────────────────
function animateHandshake() {
  const steps = ['hs-0','hs-1','hs-2','hs-3','hs-4'];
  const icons = ['📤','📩','🔍','🔑','🔒'];
  const msgs  = [
    'Client Hello sent — offering TLS 1.3, AES-256-GCM, ECDHE...',
    'Server Hello received — certificate attached & cipher chosen...',
    'Certificate verified against CA chain — identity confirmed ✓',
    'ECDHE key exchange complete — session key generated (unique, ephemeral)...',
    '🔒 Encrypted tunnel established! All data now AES-256-GCM encrypted.'
  ];

  steps.forEach(id => document.getElementById(id).classList.remove('active'));
  document.getElementById('hs-status-0').textContent = '⏳';
  document.getElementById('hs-status-1').textContent = '⏳';
  document.getElementById('hs-status-2').textContent = '⏳';
  document.getElementById('hs-status-3').textContent = '⏳';
  document.getElementById('hs-status-4').textContent = '⏳';

  steps.forEach((id, i) => {
    setTimeout(() => {
      document.getElementById(id).classList.add('active');
      document.getElementById('hs-status-' + i).textContent = '✅';
      addEncLog(icons[i] + ' ' + msgs[i], i < 4 ? 'log-info' : 'log-success');
    }, i * 700);
  });
}

// ── Payment form ─────────────────────────────────────────────────────────────
document.getElementById('payment-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = {
    cardHolder : document.getElementById('cardHolder').value,
    cardNumber : document.getElementById('cardNumber').value,
    expiry     : document.getElementById('expiry').value,
    cvv        : document.getElementById('cvv').value,
    email      : document.getElementById('email').value,
    amount     : document.getElementById('amount').value
  };

  // Progress bar
  const progressWrap = document.getElementById('pay-progress');
  const bar          = document.getElementById('progress-bar');
  const label        = document.getElementById('progress-label');
  progressWrap.style.display = 'block';

  encLog.innerHTML = '';
  addEncLog('Initiating TLS 1.3 encrypted payment...', 'log-info');

  const steps = [
    [10,  'Performing TLS handshake...'],
    [35,  'Generating session keys (ECDHE)...'],
    [60,  'Encrypting payload with AES-256-GCM...'],
    [85,  'Attaching HMAC-SHA384 integrity tag...'],
    [100, 'Sending encrypted packet to server...']
  ];

  steps.forEach(([pct, msg], i) => {
    setTimeout(() => {
      bar.style.width   = pct + '%';
      label.textContent = msg;
      addEncLog('🔐 ' + msg, 'log-info');
    }, i * 300);
  });

  try {
    const res  = await fetch('/pay', {
      method  : 'POST',
      headers : { 'Content-Type': 'application/json' },
      body    : JSON.stringify(data)
    });
    const json = await res.json();

    setTimeout(() => {
      label.textContent = '✅ Secure!';
      addEncLog('', 'log-info');
      addEncLog('📦 What attacker intercepts (ciphertext — unreadable):', 'log-info');

      // Simulated ciphertext
      const fake = generateFakeCiphertext();
      addEncLog(fake, 'log-success');
      addEncLog('', 'log-info');
      addEncLog('✅ Transaction ID: ' + json.transactionId, 'log-success');
      addEncLog('✅ ' + json.message, 'log-success');
      addEncLog('🛡️ Card data NEVER exposed in transit. Attack impossible.', 'log-success');

      const box = document.getElementById('payment-result');
      box.className    = 'result-box success';
      box.style.display = 'block';
      box.innerHTML    = `
        <strong>✅ Payment processed securely!</strong><br><br>
        <b>Transaction ID:</b> ${json.transactionId}<br>
        <b>Protocol:</b> TLS 1.3 (AES-256-GCM)<br>
        <b>Status:</b> Encrypted & verified<br><br>
        <b>What an attacker on the network would see:</b>
        <pre style="color:#4ade80">${fake}</pre>
        <small style="color:#166534">Your card data was never exposed. Only the server — with the private key — can decrypt this.</small>
      `;
    }, 1800);

  } catch (err) {
    addEncLog('Request error: ' + err.message, 'log-warn');
  }
});

// ── Try attacking HTTPS ───────────────────────────────────────────────────────
async function tryAttack(type) {
  addAtkLog(`Attempting ${type} attack on HTTPS connection...`, 'log-warn');
  try {
    const res  = await fetch('/api/attack/' + type);
    const json = await res.json();
    setTimeout(() => {
      addAtkLog(`🔒 BLOCKED — ${json.result}`, 'log-success');
    }, 700);
  } catch (err) {
    addAtkLog('Error: ' + err.message, 'log-warn');
  }
}

// ── Helper: fake ciphertext ───────────────────────────────────────────────────
function generateFakeCiphertext() {
  const chars  = '0123456789abcdef';
  const blocks = [];
  for (let i = 0; i < 6; i++) {
    let block = '';
    for (let j = 0; j < 48; j++) {
      block += chars[Math.floor(Math.random() * 16)];
      if ((j + 1) % 4 === 0 && j < 47) block += ' ';
    }
    blocks.push(block);
  }
  return 'TLSv1.3 AES-256-GCM ciphertext:\n' + blocks.join('\n') + '\n[HMAC-SHA384 tag appended]';
}

// ── Helper ────────────────────────────────────────────────────────────────────
function selectProduct(name, price) {
  document.getElementById('amount').value = price;
  addEncLog(`Product selected: ${name} (${price})`, 'log-info');
}
