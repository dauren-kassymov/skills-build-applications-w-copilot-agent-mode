import { CapabilityCard } from './CapabilityCard.js';
import { useApiResource } from '../api/useApiResource.js';

type Team = { name: string; mascot: string; members: string[] };
type TeamsResponse = { teams: Team[] };

export default function Teams() {
  const { data, loading, error } = useApiResource<TeamsResponse>('/api/teams');
  return (
    <CapabilityCard title="Teams" description="Manage teams and members.">
      {loading ? <p role="status">Loading teams...</p> : error ? <p role="alert">Unable to load teams: {error}</p> : data?.teams.length ? (
        <ul>{data.teams.map((team) => <li key={team.name}>{team.name} ({team.mascot}) - {team.members.join(', ')}</li>)}</ul>
      ) : <p>No teams yet.</p>}
    </CapabilityCard>
  );
}
