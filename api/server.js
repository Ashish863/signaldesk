import express from 'express';
import { pool } from './db.js';
const app=express();

app.use(express.json());

const checks = [];
const outcomes = new Set([
  'healthy', 'http_error', 'connection_refused', 'timeout', 'request_error',
]);

app.post('/checks',async (req, res) => {
  const check = req.body;

  if (
  !check ||
  !outcomes.has(check.outcome) ||
  !Number.isInteger(check.latencyMs) ||
  check.latencyMs < 0 ||
  check.latencyMs > 2147483647 ||
  typeof check.checkedAt !== 'string' ||
  !Number.isFinite(Date.parse(check.checkedAt))
) {
  return res.status(400).json({ error: 'Invalid outcome, latencyMs, or checkedAt' });
}
try {
  const { rows } = await pool.query(
    `INSERT INTO public.checks
       (checked_at, outcome, status, latency_ms, error_code)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, checked_at AS "checkedAt", outcome, status,
               latency_ms AS "latencyMs", error_code AS "errorCode"`,
    [check.checkedAt, check.outcome, check.status ?? null,
     check.latencyMs, check.errorCode ?? null]
  );
  return res.status(201).json(rows[0]);
} catch (error) {
  console.error('Could not save check:', error.message);
  return res.status(500).json({ error: 'Could not save check' });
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

app.listen(3001, '127.0.0.1', () => {
  console.log('SignalDesk API listening on http://127.0.0.1:3001');
});