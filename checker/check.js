async function check() {
    const started = performance.now();
  try {
   const response = await fetch('http://127.0.0.1:3000/', {
  signal: AbortSignal.timeout(2000),
});

console.log({
  checkedAt: new Date().toISOString(),
  outcome: response.ok ? 'healthy' : 'http_error',
  status: response.status,
  latencyMs: Math.round(performance.now() - started),
});
  } catch (error) {
  const code = error.cause?.code ?? error.code ?? null;
  const outcome =
    error.name === 'TimeoutError' ? 'timeout' :
    code === 'ECONNREFUSED' ? 'connection_refused' :
    'request_error';

  console.log({
    checkedAt: new Date().toISOString(),
    outcome,
    status: null,
    latencyMs: Math.round(performance.now() - started),
    errorCode: code,
  });
  process.exitCode = 1;
}
}

check();