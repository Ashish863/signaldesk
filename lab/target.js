import express from 'express';

const app = express();

app.get('/', (req, res) => res.json({ status: 'healthy' }));

app.get('/slow', (req, res) => {
  setTimeout(() => res.json({ status: 'healthy' }), 4000);
});

app.get('/dependency-down', (req, res) => {
  res.status(503).json({ error: 'Simulated dependency unavailable' });
});

app.listen(3000, process.env.HOST ?? '127.0.0.1', () => {
  console.log('SignalDesk lab target listening on port 3000');
});