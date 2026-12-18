import express from 'express';

const app=express();

app.use(express.json());

const checks = [];
const outcomes = new Set([
  'healthy', 'http_error', 'connection_refused', 'timeout', 'request_error',
]);

app.post('/checks', (req, res) => {
  const check = req.body;

  if (
    !check ||
    !outcomes.has(check.outcome) ||
    !Number.isFinite(check.latencyMs) ||
    check.latencyMs < 0
  ) {
    return res.status(400).json({ error: 'Invalid outcome or latencyMs' });
  }

  checks.push(check);
  return res.status(201).json(check);
});


app.get('/checks', (req, res) => {
  res.json(checks);
});

app.listen(3001, '127.0.0.1', () => {
  console.log('SignalDesk API listening on http://127.0.0.1:3001');
});