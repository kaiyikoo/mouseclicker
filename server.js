const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'clicks.db');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const db = new sqlite3.Database(DB_PATH);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS player_clicks (
      player_name TEXT PRIMARY KEY,
      clicks INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )
  `);
});

function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) {
        reject(err);
        return;
      }
      resolve(this);
    });
  });
}

function getQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(row);
    });
  });
}

function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(rows);
    });
  });
}

app.post('/api/clicks', async (req, res) => {
  const { playerName, clicksToAdd = 1 } = req.body;

  if (!playerName || typeof playerName !== 'string' || !playerName.trim()) {
    res.status(400).json({ error: 'playerName is required' });
    return;
  }

  if (!Number.isInteger(clicksToAdd) || clicksToAdd <= 0) {
    res.status(400).json({ error: 'clicksToAdd must be a positive integer' });
    return;
  }

  const normalizedName = playerName.trim();
  const updatedAt = new Date().toISOString();

  try {
    await runQuery(
      `
      INSERT INTO player_clicks (player_name, clicks, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(player_name)
      DO UPDATE SET
        clicks = clicks + excluded.clicks,
        updated_at = excluded.updated_at
      `,
      [normalizedName, clicksToAdd, updatedAt]
    );

    const player = await getQuery(
      'SELECT player_name AS playerName, clicks, updated_at AS updatedAt FROM player_clicks WHERE player_name = ?',
      [normalizedName]
    );

    res.status(200).json(player);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save click count' });
  }
});


app.get('/api/player/:playerName', async (req, res) => {
  const playerName = (req.params.playerName || '').trim();
  if (!playerName) {
    res.status(400).json({ error: 'playerName is required' });
    return;
  }

  try {
    const row = await getQuery(
      'SELECT player_name AS playerName, clicks, updated_at AS updatedAt FROM player_clicks WHERE player_name = ?',
      [playerName]
    );

    if (!row) {
      res.status(404).json({ error: 'Player not found' });
      return;
    }

    res.status(200).json(row);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch player score' });
  }
});

app.get('/api/clicks/total', async (_req, res) => {
  try {
    const row = await getQuery('SELECT COALESCE(SUM(clicks), 0) AS totalClicks FROM player_clicks');
    res.status(200).json({ totalClicks: row.totalClicks });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch total clicks' });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  const limit = Number.parseInt(req.query.limit, 10) || 10;
  const safeLimit = Math.min(Math.max(limit, 1), 100);

  try {
    const rows = await allQuery(
      `
      SELECT player_name AS playerName, clicks, updated_at AS updatedAt
      FROM player_clicks
      ORDER BY clicks DESC, updated_at ASC
      LIMIT ?
      `,
      [safeLimit]
    );

    res.status(200).json({ leaderboard: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
