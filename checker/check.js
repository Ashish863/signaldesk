import {randomUUID} from 'crypto'
const path = process.argv.includes('--dependency-down')
  ? '/dependency-down'
  : process.argv.includes('--slow') ? '/slow' : '/';

const targetOrigin = process.env.TARGET_ORIGIN ?? 'http://127.0.0.1:3000';
const url = `${targetOrigin}${path}`;
const ingestUrl = process.env.INGEST_URL ?? 'http://127.0.0.1:3001/checks';

async function check() {
    const started = performance.now();
  try {
   const response = await fetch(url, {
  signal: AbortSignal.timeout(2000),
});

const result={
    checkedAt: new Date().toISOString(),
    outcome: response.ok ? 'healthy' : 'http_error',
  status: response.status,
  latencyMs: Math.round(performance.now() - started),
  errorCode:null
}

return result;
  } catch (error) {
  const code = error.cause?.code ?? error.code ?? null;
  const outcome =
    error.name === 'TimeoutError' ? 'timeout' :
    code === 'ECONNREFUSED' ? 'connection_refused' :
    'request_error';

    const result={
    checkedAt: new Date().toISOString(),
    outcome,
    status: null,
    latencyMs: Math.round(performance.now() - started),
    errorCode: code,
    }
  
  return result;
}
}

async function postReport(infoData) {
  const body = JSON.stringify(infoData);

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await fetch(ingestUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(2000),
      });
    } catch (error) {
      const code = error.cause?.code;
      const retryable = error.name === 'TimeoutError' ||
        ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT'].includes(code);

      if (attempt === 2 || !retryable) throw error;
      console.warn('Could not reach SignalDesk. Retrying once.');
    }
  }
}
async function main(){
  const infoData = { ...(await check()), reportId: randomUUID() };
  try {
    const updateData=await postReport(infoData)
    if(!updateData.ok){
      throw new Error(`HTTP error! Status: ${updateData.status}`);
    }
     const result = await updateData.json();
    console.log("Success:", result);
  } catch (error) {
    console.error("Error posting data:", error);
    process.exitCode=1
  }


}

main()
