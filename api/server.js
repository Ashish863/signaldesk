import express from 'express';
import { pool } from './db.js';
import { decideIncident } from './incidents.js';
import WebSocket ,{ WebSocketServer } from 'ws';
const app=express();

app.use(express.json());

const checks = [];
const outcomes = new Set([
  'healthy', 'http_error', 'connection_refused', 'timeout', 'request_error',
]);
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

app.post('/checks',async (req, res) => {
  const check = req.body;

  if (
  !check ||
  typeof check.reportId !== 'string' ||
  !uuidV4.test(check.reportId)||
  !outcomes.has(check.outcome) ||
  !Number.isInteger(check.latencyMs) ||
  check.latencyMs < 0 ||
  check.latencyMs > 2147483647 ||
  typeof check.checkedAt !== 'string' ||
  !Number.isFinite(Date.parse(check.checkedAt))
) {
  return res.status(400).json({ error: 'Invalid outcome, latencyMs,  checkedAt, or report_id' });
}

let client;
try {
  client = await pool.connect();
  await client.query('BEGIN');

  await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [3001]);

const { rows } = await client.query(
    `INSERT INTO public.checks
  (checked_at, outcome, status, latency_ms, error_code, report_id)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (report_id) DO NOTHING
RETURNING id, report_id AS "reportId", checked_at AS "checkedAt", outcome,
          status, latency_ms AS "latencyMs", error_code AS "errorCode"`,
    [check.checkedAt, check.outcome, check.status ?? null,
     check.latencyMs, check.errorCode ?? null,check.reportId]
  );

  
  if (rows.length === 0) {
  const { rows: existing } = await client.query(`
    SELECT id, report_id AS "reportId", checked_at AS "checkedAt",
           outcome, status, latency_ms AS "latencyMs", error_code AS "errorCode"
    FROM public.checks
    WHERE report_id = $1
  `, [check.reportId]);

  await client.query('COMMIT');
  return res.status(200).json(existing[0]);
}
  const savedCheck=rows[0];

  const { rows: recent } = await client.query(`
  SELECT outcome FROM public.checks ORDER BY id DESC LIMIT 2
`);
const { rows: open } = await client.query(`
  SELECT id FROM public.incidents
  WHERE resolved_by_check_id IS NULL
  ORDER BY id DESC LIMIT 1
`);

const action = decideIncident({
  recentOutcomes: recent.map(row => row.outcome).reverse(),
  hasOpenIncident: open.length > 0,
});

if (action === 'open') {
  await client.query(
    'INSERT INTO public.incidents (opened_by_check_id) VALUES ($1)',
    [savedCheck.id]
  );
} else if (action === 'resolve') {
  await client.query(
    'UPDATE public.incidents SET resolved_by_check_id = $1 WHERE id = $2',
    [savedCheck.id, open[0].id]
  );
}

 await client.query('COMMIT');
notifyCheckSaved();
return res.status(201).json(savedCheck);
} catch (error) {
  if (client) {
    await client.query('ROLLBACK').catch(err => console.error(err.message));
  }
  console.error('Could not save check:', error.message);
  return res.status(500).json({ error: 'Could not save check' });
} finally {
  client?.release();
}
});


app.get('/checks', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT id, checked_at AS "checkedAt", outcome, status,
             latency_ms AS "latencyMs", error_code AS "errorCode"
      FROM public.checks
      ORDER BY id
    `);
    return res.json(rows);
  } catch (error) {
    console.error('Could not read checks:', error.message);
    return res.status(500).json({ error: 'Could not read checks' });
  }
});

app.get('/incidents', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT id,
       opened_by_check_id AS "openedByCheckId",
       resolved_by_check_id AS "resolvedByCheckId"
FROM public.incidents
ORDER BY id DESC;
    `);
    return res.json(rows);
  } catch (error) {
    console.error('Could not read incidents:', error.message);
    return res.status(500).json({ error: 'Could not read incidents' });
  }
});

const server=app.listen(3001, process.env.HOST ?? '127.0.0.1', () => {
  console.log('SignalDesk API listening on http://127.0.0.1:3001');
});

const wss = new WebSocketServer({ server, path: '/live' });

wss.on('connection', socket => {
  socket.on('error', error => console.error(error.message));
  socket.send(JSON.stringify({ type: 'connected' }));
});

function notifyCheckSaved() {
  const message = JSON.stringify({ type: 'check_saved' });

  for (const socket of wss.clients) {
    if (socket.readyState !== WebSocket.OPEN) continue;
    socket.send(message, error => {
      if (error) console.error('WebSocket notification failed:', error.message);
    });
  }
}