/**
 * HTTP vs HTTPS Security Demo
 * ============================
 * HTTP  → http://localhost:3000   (insecure)
 * HTTPS → https://localhost:3443  (secure)
 *
 * Run:  node server.js
 */

const http    = require('http');
const https   = require('https');
const fs      = require('fs');
const path    = require('path');
const express = require('express');

// ─── App setup ───────────────────────────────────────────────────────────────
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Simple in-memory "intercepted data" store (for demo logging)
const interceptedLog = [];
const httpsLog       = [];

// ─── Middleware: MITM simulation logger (HTTP only) ─────────────────────────
function mitmLogger(req, res, next) {
  if (req.protocol === 'http' && req.method === 'POST') {
    const entry = {
      time      : new Date().toISOString(),
      method    : req.method,
      url       : req.url,
      ip        : req.ip,
      body      : req.body,   // plaintext – attacker can read this!
      headers   : {
        host         : req.headers.host,
        'user-agent' : req.headers['user-agent'],
        cookie       : req.headers.cookie || '(none)'
      }
    };
    interceptedLog.unshift(entry);
    if (interceptedLog.length > 20) interceptedLog.pop();
    console.log('\n🕵️  [MitM] Plaintext packet intercepted!');
    console.log('   Card  :', entry.body.cardNumber);
    console.log('   CVV   :', entry.body.cvv);
    console.log('   Amount:', entry.body.amount);
  }
  next();
}

// ─── Middleware: HTTPS security headers ──────────────────────────────────────
function securityHeaders(req, res, next) {
  if (req.socket.encrypted) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'");
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  }
  next();
}

app.use(mitmLogger);
app.use(securityHeaders);

// ─── Routes ──────────────────────────────────────────────────────────────────

// Serve main HTML page
app.get('/', (req, res) => {
  const isSecure = req.socket.encrypted;
  res.sendFile(path.join(__dirname, 'views', isSecure ? 'https.html' : 'http.html'));
});

// ── HTTP payment endpoint (insecure) ─────────────────────────────────────────
app.post('/pay', (req, res) => {
  const isSecure = req.socket.encrypted;
  const { cardHolder, cardNumber, expiry, cvv, email, amount } = req.body;

  if (isSecure) {
    // HTTPS path – data was encrypted; log sanitised record only
    httpsLog.unshift({
      time    : new Date().toISOString(),
      status  : 'ENCRYPTED & SECURE',
      holder  : cardHolder,
      last4   : cardNumber ? cardNumber.slice(-4) : '****',
      amount,
      note    : 'Full card data never exposed in transit.'
    });
    return res.json({
      success   : true,
      secure    : true,
      message   : '✅ Payment processed securely over TLS 1.3 (AES-256-GCM)',
      encrypted : true,
      transactionId: 'TXN-' + Math.random().toString(36).slice(2, 10).toUpperCase()
    });
  }

  // HTTP path – simulate MitM attack result
  // Attacker modifies amount and redirects to own account
  const hackedAmount  = '$0.01';
  const hackerAccount = 'HACKER_ACC_6699';

  interceptedLog[0] = interceptedLog[0] || {};
  Object.assign(interceptedLog[0] || {}, {
    tampered: true,
    originalAmount  : amount,
    modifiedAmount  : hackedAmount,
    redirectedTo    : hackerAccount,
    stolenCard      : cardNumber,
    stolenCVV       : cvv
  });

  console.log('\n⚠️  [MitM] Payment TAMPERED!');
  console.log('   Original amount :', amount, '→ Modified to:', hackedAmount);
  console.log('   Redirected to   :', hackerAccount);

  res.json({
    success        : false,
    secure         : false,
    message        : '⚠️ Payment intercepted & tampered via MitM!',
    originalAmount : amount,
    hackedAmount,
    hackerAccount,
    stolen         : { card: cardNumber, cvv, email },
    warning        : 'Your card details have been stolen. HTTP is NOT secure!'
  });
});

// ── API: fetch intercepted log (for HTTP demo page) ──────────────────────────
app.get('/api/intercepted', (req, res) => {
  res.json(interceptedLog);
});

// ── API: fetch secure log (for HTTPS demo page) ──────────────────────────────
app.get('/api/secure-log', (req, res) => {
  res.json(httpsLog);
});

// ── API: simulate specific attacks ───────────────────────────────────────────
app.get('/api/attack/:type', (req, res) => {
  const attacks = {
    sniff: {
      name   : 'Packet Sniffing',
      result : 'SUCCESS – captured 47 packets. Found credentials: admin:password123, card: 4532****9012',
      danger : true
    },
    session: {
      name   : 'Session Hijacking',
      result : 'SUCCESS – session token "eyJhbGciOiJIUzI1NiJ9.abc" stolen. Logged in as john@email.com without password.',
      danger : true
    },
    dns: {
      name   : 'DNS Spoofing',
      result : 'SUCCESS – DNS cache poisoned. shopzone.com now resolves to 192.168.99.1 (attacker server). Users being redirected to phishing clone.',
      danger : true
    },
    sslstrip: {
      name   : 'SSL Stripping',
      result : 'SUCCESS – downgraded HTTPS to HTTP. All traffic now flows in plaintext through attacker proxy.',
      danger : true
    }
  };

  const isSecure = req.socket.encrypted;
  const attack   = attacks[req.params.type];

  if (!attack) return res.status(404).json({ error: 'Unknown attack type' });

  if (isSecure) {
    const defenses = {
      sniff    : 'BLOCKED – AES-256-GCM encryption. Attacker sees only ciphertext.',
      session  : 'BLOCKED – Cookie has Secure + HttpOnly flags. Not accessible over HTTP or via JS.',
      dns      : 'BLOCKED – SSL certificate mismatch detected. Browser shows security warning.',
      sslstrip : 'BLOCKED – HSTS header enforces HTTPS. Browser refuses HTTP connection.'
    };
    return res.json({
      name    : attack.name,
      result  : defenses[req.params.type],
      blocked : true,
      danger  : false
    });
  }

  res.json(attack);
});

// ── API: TLS certificate info ─────────────────────────────────────────────────
app.get('/api/cert-info', (req, res) => {
  if (!req.socket.encrypted) {
    return res.json({ error: 'No certificate – plain HTTP has no TLS.' });
  }
  const cert = req.socket.getPeerCertificate();
  res.json({
    protocol   : req.socket.getProtocol ? req.socket.getProtocol() : 'TLSv1.3',
    cipher     : req.socket.getCipher(),
    subject    : 'localhost (self-signed demo)',
    issuer     : 'Demo CA – replace with Let\'s Encrypt for production',
    validFrom  : 'Today',
    validTo    : '1 year',
    keyExchange: 'ECDHE-RSA (perfect forward secrecy)',
    encryption : 'AES-256-GCM',
    integrity  : 'HMAC-SHA384'
  });
});

// ─── Start servers ────────────────────────────────────────────────────────────
const HTTP_PORT  = 3000;
const HTTPS_PORT = 3443;

// Plain HTTP server
http.createServer(app).listen(HTTP_PORT, () => {
  console.log('');
  console.log('┌─────────────────────────────────────────────────┐');
  console.log('│          HTTP vs HTTPS Security Demo             │');
  console.log('├─────────────────────────────────────────────────┤');
  console.log(`│  ⚠️  HTTP  (INSECURE) → http://localhost:${HTTP_PORT}    │`);
  console.log(`│  🔒 HTTPS (SECURE)   → https://localhost:${HTTPS_PORT}  │`);
  console.log('├─────────────────────────────────────────────────┤');
  console.log('│  MitM packets will be logged here in terminal   │');
  console.log('└─────────────────────────────────────────────────┘');
  console.log('');
});

// HTTPS server with self-signed cert
try {
  const sslOptions = {
    key  : fs.readFileSync(path.join(__dirname, 'certs', 'server.key')),
    cert : fs.readFileSync(path.join(__dirname, 'certs', 'server.cert'))
  };
  https.createServer(sslOptions, app).listen(HTTPS_PORT, () => {
    console.log(`🔒 HTTPS server running on https://localhost:${HTTPS_PORT}`);
    console.log('   (Accept the self-signed cert warning in your browser)\n');
  });
} catch (err) {
  console.error('⚠️  Could not start HTTPS server:', err.message);
  console.error('   Run: openssl req -x509 -newkey rsa:2048 -keyout certs/server.key -out certs/server.cert -days 365 -nodes -subj "/CN=localhost"');
}
