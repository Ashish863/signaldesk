import { useState } from 'react';

const diagnoses = {
  timeout: {
    title: 'Response deadline exceeded',
    explanation: 'The checker did not receive an HTTP response in time. The server may still be running.',
    next: 'Check target availability and measure the response time of the same endpoint.',
  },
  connection_refused: {
    title: 'TCP connection refused',
    explanation: 'The connection was refused before an HTTP response could be received.',
    next: 'Check whether the target process is listening on the expected port.',
  },
  http_error: {
    title: 'Unsuccessful HTTP response',
    explanation: 'The server responded, but its HTTP status was not successful.',
    next: 'Inspect the HTTP status, application logs and dependencies.',
  },
  request_error: {
    title: 'Other request or network failure',
    explanation: 'The request failed for another reason. The error code is needed to narrow it down.',
    next: 'Investigate the recorded error code, DNS and network connectivity.',
  },
};

export default function InvestigationMode({ incidents, checksById }) {
  const [selectedId, setSelectedId] = useState('');
  const [guess, setGuess] = useState(null);

  const incident = incidents?.find(i => i.id === selectedId);
  const evidence = incident && checksById.get(incident.openedByCheckId);
  const diagnosis = evidence && diagnoses[evidence.outcome];

  return (
    <section className="panel wide">
      <h2>Investigation mode</h2>
      <p>Choose a case and classify the failure using its evidence.</p>

      <select value={selectedId} onChange={event => {
        setSelectedId(event.target.value);
        setGuess(null);
      }}>
        <option value="">Select an incident</option>
        {incidents?.map(i => (
          <option key={i.id} value={i.id}>Incident #{i.id}</option>
        ))}
      </select>

      {evidence && diagnosis && (
        <>
          <p>HTTP status: {evidence.status ?? 'No HTTP response'}</p>
          <p>Latency: {evidence.latencyMs} ms</p>
          <p>Error code: {evidence.errorCode ?? '—'}</p>
          <div className="diagnosis-options">
            {Object.entries(diagnoses).map(([key, item]) => (
              <button key={key} onClick={() => setGuess(key)}>
                {item.title}
              </button>
            ))}
          </div>
          {guess && (
            <div role="status">
              <h3>{guess === evidence.outcome ? 'Correct classification' : 'Review the evidence'}</h3>
              <p>{diagnosis.explanation}</p>
              <p><strong>Next step:</strong> {diagnosis.next}</p>
            </div>
          )}
        </>
      )}
      {incident && !evidence && <p>Opening check details unavailable.</p>}
    </section>
  );
}