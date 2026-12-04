import { CapabilityCard } from './CapabilityCard.js';
import { useApiResource } from '../api/useApiResource.js';

type Workout = { title: string; reason: string };
type WorkoutsResponse = { suggestions: Workout[] };

export default function Workouts() {
  const userEmail = 'mona@example.com';
  const { data, loading, error } = useApiResource<WorkoutsResponse>(`/api/workouts/suggestions/${encodeURIComponent(userEmail)}`);
  return (
    <CapabilityCard title="Workout suggestions" description="Recommend workouts from activity patterns.">
      {loading ? <p role="status">Loading workout suggestions...</p> : error ? <p role="alert">Unable to load workout suggestions: {error}</p> : data?.suggestions.length ? (
        <ul>{data.suggestions.map((workout) => <li key={workout.title}>{workout.title}: {workout.reason}</li>)}</ul>
      ) : <p>No workout suggestions yet.</p>}
    </CapabilityCard>
  );
}
