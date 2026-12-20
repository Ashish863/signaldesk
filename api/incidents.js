export function decideIncident({ recentOutcomes, hasOpenIncident }) {
  if (recentOutcomes.length < 2) return 'none';

  const [previous, latest] = recentOutcomes;

  if (!hasOpenIncident && previous !== 'healthy' && latest !== 'healthy') {
    return 'open';
  }

  if (hasOpenIncident && previous === 'healthy' && latest === 'healthy') {
    return 'resolve';
  }

  return 'none';
}