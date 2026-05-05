const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'click-data.json');

function readData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      totalClicks: Number(parsed.totalClicks) || 0,
      players: typeof parsed.players === 'object' && parsed.players !== null ? parsed.players : {}
    };
  } catch {
    return {
      totalClicks: 0,
      players: {}
    };
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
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

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';

    req.on('data', (chunk) => {
      body += chunk;
    });

    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });

    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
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

  if (req.url === '/api/clicks' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const playerName = typeof body.playerName === 'string' ? body.playerName.trim() : '';

      if (!playerName) {
        sendJson(res, 400, { error: 'playerName is required' });
        return;
      }

      const data = readData();
      const currentPlayerClicks = Number(data.players[playerName]) || 0;
      const playerClicks = currentPlayerClicks + 1;

      data.players[playerName] = playerClicks;
      data.totalClicks += 1;
      writeData(data);

      sendJson(res, 200, {
        playerName,
        playerClicks,
        totalClicks: data.totalClicks
      });
    } catch {
      sendJson(res, 400, { error: 'Invalid JSON body' });
    }
    return;
  }

  if (req.url === '/api/leaderboard' && req.method === 'GET') {
    const data = readData();
    const leaderboard = Object.entries(data.players)
      .map(([playerName, clicks]) => ({ playerName, clicks: Number(clicks) || 0 }))
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 10);

    sendJson(res, 200, { leaderboard });
    return;
  }

  if (req.url === '/api/clicks/total' && req.method === 'GET') {
    const data = readData();
    sendJson(res, 200, { totalClicks: data.totalClicks });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
