const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'click-data.json');

function readLastClick() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed.lastClickAt || null;
  } catch {
    return null;
  }
}

function writeLastClick(timestamp) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({ lastClickAt: timestamp }, null, 2));
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(payload));
}

function serveIndex(res) {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'));
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(html);
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  if (req.url === '/') {
    serveIndex(res);
    return;
  }

  if (req.url === '/api/last-click' && req.method === 'GET') {
    sendJson(res, 200, { lastClickAt: readLastClick() });
    return;
  }

  if (req.url === '/api/last-click' && req.method === 'POST') {
    const timestamp = new Date().toISOString();
    writeLastClick(timestamp);
    sendJson(res, 200, { lastClickAt: timestamp });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
