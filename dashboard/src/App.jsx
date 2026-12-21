import { useCallback, useEffect, useState } from 'react';

export default function App() {
  const [checks, setChecks] = useState([]);
  const [incidents, setIncidents] = useState(null);
  const [message, setMessage] = useState('Click Refresh to load the dashboard.');
  const [loading, setLoading] = useState(false);
  const [liveStatus, setLiveStatus] = useState('Connecting…');
  const loadLatest=useCallback(async ()=> {
    setLoading(true);
    setMessage('');

    try {
      const [checksResponse, incidentsResponse] = await Promise.all([
        fetch('/checks'),
        fetch('/incidents'),
      ]);

      if (!checksResponse.ok) {
        throw new Error(`Checks API returned ${checksResponse.status}`);
      }
      if (!incidentsResponse.ok) {
        throw new Error(`Incidents API returned ${incidentsResponse.status}`);
      }

      const [checkList, incidentList] = await Promise.all([
        checksResponse.json(),
        incidentsResponse.json(),
      ]);

      setChecks(checkList);
      setIncidents(incidentList);
      if (!checkList.length) setMessage('No checks saved yet.');
    } catch (error) {
      
      setMessage(`Could not refresh dashboard: ${error.message}`);
    } finally {
      setLoading(false);
    }
  },[])

  useEffect(() => {
  let socket;
  let retryTimer;
  let disposed = false;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

  function connect() {
    socket = new WebSocket(`${protocol}//${window.location.host}/live`);

    socket.onopen = () => {
      setLiveStatus('Live updates connected');
      void loadLatest();
    };

    socket.onmessage = event => {
      if (JSON.parse(event.data).type === 'check_saved') void loadLatest();
    };

    socket.onclose = () => {
      if (disposed) return;
      setLiveStatus('Reconnecting… showing last loaded data');
      retryTimer = setTimeout(connect, 2000);
    };
  }

  connect();

  return () => {
    disposed = true;
    clearTimeout(retryTimer);
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
    }
  };
}, [loadLatest]);

  const latest = checks.at(-1);
  const checksById = new Map(checks.map(check => [check.id, check]));
  const activeIncident = incidents?.find(i => i.resolvedByCheckId === null);

  function describeCheck(id) {
    const check = checksById.get(id);
    return check ? `#${id} (${check.outcome})` : `#${id} (details unavailable)`;
  }

  return (
    <main>
      <h1>SignalDesk</h1>
      <button onClick={loadLatest} disabled={loading}>
        {loading ? 'Loading…' : 'Refresh'}
      </button>

      <p role="status">{liveStatus}</p>

      {message && <p>{message}</p>}

      {!loading && latest && (
        <section>
          <h2>Latest saved check</h2>
          <p>{latest.outcome} · {latest.latencyMs} ms</p>
          <p>{new Date(latest.checkedAt).toLocaleString()}</p>
        </section>
      )}

      {!loading && incidents !== null && (
        <>
          <section>
            <h2>Incident status</h2>
            <p>{activeIncident ? `Incident #${activeIncident.id} is open` : 'No active incident'}</p>
          </section>

          <section>
            <h2>Incident history</h2>
            {incidents.length === 0 ? (
              <p>No incidents recorded yet.</p>
            ) : (
              <ul>
                {incidents.map(incident => (
                  <li key={incident.id}>
                    <strong>Incident #{incident.id}</strong>
                    <div>Opened on check {describeCheck(incident.openedByCheckId)}</div>
                    <div>
                      {incident.resolvedByCheckId === null
                        ? 'Still open'
                        : `Resolved on check ${describeCheck(incident.resolvedByCheckId)}`}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {checks.length > 0 && (
  <section>
    <h2>Recent checks</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">Checked at</th>
          <th scope="col">Outcome</th>
          <th scope="col">HTTP status</th>
          <th scope="col">Latency</th>
          <th scope="col">Error code</th>
        </tr>
      </thead>
      <tbody>
        {checks.slice(-20).reverse().map(check => (
          <tr key={check.id}>
            <td>{new Date(check.checkedAt).toLocaleString()}</td>
            <td>{check.outcome}</td>
            <td>{check.status ?? 'No HTTP response'}</td>
            <td>{check.latencyMs} ms</td>
            <td>{check.errorCode ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>
)}

    </main>
  );
}