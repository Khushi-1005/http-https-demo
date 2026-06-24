// ── HTTP page JS — insecure demo ─────────────────────────────────────────────

const logEl = document.getElementById('attack-log');

function addLog(msg, cls = 'log-info') {
  if (logEl.querySelector('.log-placeholder')) logEl.innerHTML = '';
  const line = document.createElement('div');
  line.className = cls;
  line.innerHTML = `<span class="log-time">[${new Date().toLocaleTimeString()}]</span>  ${msg}`;
  logEl.appendChild(line);
  logEl.scrollTop = logEl.scrollHeight;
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

  logEl.innerHTML = '';
  addLog('Submitting payment over HTTP (plaintext)...', 'log-info');

  setTimeout(() => addLog('⚡ Packet captured on network interface!', 'log-attack'), 300);
  setTimeout(() => addLog(`📦 Plaintext data extracted: card=${data.cardNumber}, cvv=${data.cvv}`, 'log-attack'), 700);
  setTimeout(() => addLog(`💸 Modifying amount: ${data.amount} → $0.01`, 'log-warn'), 1100);
  setTimeout(() => addLog('🔀 Redirecting payment to HACKER_ACC_6699...', 'log-attack'), 1400);

  try {
    const res  = await fetch('/pay', {
      method  : 'POST',
      headers : { 'Content-Type': 'application/json' },
      body    : JSON.stringify(data)
    });
    const json = await res.json();

    setTimeout(() => {
      addLog('❌ ATTACK SUCCESSFUL — payment intercepted & tampered!', 'log-attack');

      const box = document.getElementById('payment-result');
      box.className = 'result-box danger';
      box.style.display = 'block';
      box.innerHTML = `
        <strong>⚠️ Payment Intercepted by MitM Attack!</strong><br><br>
        <b>Original amount:</b> ${json.originalAmount}<br>
        <b>Tampered amount:</b> <span style="color:#dc2626">${json.hackedAmount}</span><br>
        <b>Redirected to:</b>  <span style="color:#dc2626">${json.hackerAccount}</span><br>
        <b>Stolen card:</b>    <span style="color:#dc2626">${json.stolen.card}</span><br>
        <b>Stolen CVV:</b>     <span style="color:#dc2626">${json.stolen.cvv}</span><br>
        <b>Stolen email:</b>   <span style="color:#dc2626">${json.stolen.email}</span><br>
        <br>
        <strong>What the attacker captured (raw plaintext from network packet):</strong>
        <pre>POST /pay HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "cardHolder": "${json.stolen ? data.cardHolder : ''}",
  "cardNumber": "${json.stolen.card}",
  "expiry":     "${data.expiry}",
  "cvv":        "${json.stolen.cvv}",
  "email":      "${json.stolen.email}",
  "amount":     "${json.originalAmount}"
}</pre>
      `;
    }, 1800);

  } catch (err) {
    addLog('Request error: ' + err.message, 'log-warn');
  }
});

// ── Attack simulations ────────────────────────────────────────────────────────
async function runAttack(type) {
  addLog(`Launching ${type} attack...`, 'log-warn');
  try {
    const res  = await fetch('/api/attack/' + type);
    const json = await res.json();

    setTimeout(() => {
      if (json.danger) {
        addLog(`✅ ${json.name}: ${json.result}`, 'log-attack');
      } else {
        addLog(`🔒 Blocked: ${json.result}`, 'log-success');
      }
    }, 800);
  } catch (err) {
    addLog('Error: ' + err.message, 'log-warn');
  }
}

// ── Refresh intercepted log from server ──────────────────────────────────────
async function loadIntercepted() {
  try {
    const res  = await fetch('/api/intercepted');
    const data = await res.json();
    if (!data.length) { addLog('No intercepted packets yet.', 'log-info'); return; }
    logEl.innerHTML = '';
    data.forEach(entry => {
      addLog(`📦 [${entry.time}]  card=${entry.body?.cardNumber}  cvv=${entry.body?.cvv}  amount=${entry.body?.amount}`, 'log-attack');
    });
  } catch (err) {
    addLog('Could not load log: ' + err.message, 'log-warn');
  }
}

// ── Helper ────────────────────────────────────────────────────────────────────
function selectProduct(name, price) {
  document.getElementById('amount').value = price;
  addLog(`Product selected: ${name} (${price})`, 'log-info');
}
