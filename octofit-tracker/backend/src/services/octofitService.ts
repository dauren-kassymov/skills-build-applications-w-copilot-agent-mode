import { Activity, Team, User, Workout } from '../models/index.js';

type HttpError = Error & { status: number };

function httpError(message: string, status: number): HttpError {
  return Object.assign(new Error(message), { status });
}

function requestObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw httpError('Request body must be an object', 400);
  }
  return input as Record<string, unknown>;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw httpError(`${field} is required`, 400);
  }
  return value.trim();
}

function objectId(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw httpError(`${field} must be a valid ID`, 400);
  }
  return value;
}

export async function listActivities() {
  return Activity.find().sort({ occurredAt: -1 }).lean();
}

export async function createActivity(input: unknown) {
  const body = requestObject(input);
  const userId = objectId(body.userId, 'userId');
  const teamId = objectId(body.teamId, 'teamId');
  const type = requiredString(body.type, 'type');
  const minutes = body.minutes;
  if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1) {
    throw httpError('minutes must be a positive integer', 400);
  }
  const [user, team] = await Promise.all([User.exists({ _id: userId }), Team.exists({ _id: teamId })]);
  if (!user || !team) throw httpError('User or team not found', 404);
  return Activity.create({
    user: userId,
    team: teamId,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  const body = requestObject(input);
  const name = requiredString(body.name, 'name');
  const mascot = requiredString(body.mascot, 'mascot');
  const rawMembers = body.members ?? [];
  if (!Array.isArray(rawMembers)) throw httpError('members must be an array', 400);
  const members = rawMembers.map((member) => objectId(member, 'member'));
  if (members.length > 0) {
    const existingMembers = await User.countDocuments({ _id: { $in: members } });
    if (existingMembers !== new Set(members).size) throw httpError('One or more members were not found', 404);
  }
  return Team.create({ name, mascot, members });
}

export async function getLeaderboard() {
  const [teams, totals] = await Promise.all([
    Team.find().lean(),
    Activity.aggregate<{ _id: string; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const totalsByTeam = new Map(totals.map(({ _id, totalPoints }) => [String(_id), totalPoints]));
  return teams
    .map((team) => ({ teamName: team.name, totalPoints: totalsByTeam.get(String(team._id)) ?? 0 }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const email = userEmail.trim().toLowerCase();
  if (!email) throw httpError('userEmail is required', 400);
  const user = await User.findOne({ email }).lean();
  if (!user) throw httpError('User not found', 404);
  const [recentActivity, workouts] = await Promise.all([
    Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean(),
    Workout.find().lean(),
  ]);
  const recentFocus = recentActivity
    ? ({ run: 'endurance', cycle: 'endurance', walk: 'mobility', strength: 'strength' }[recentActivity.type.toLowerCase()] ?? recentActivity.type)
    : undefined;
  const preferredFocus = recentFocus && workouts.some((workout) => workout.focus.toLowerCase() === recentFocus.toLowerCase())
    ? recentFocus
    : user.fitnessGoal;
  const reason = recentFocus && preferredFocus === recentFocus
    ? `Recommended based on your recent ${recentActivity?.type} activity.`
    : `Recommended to support your ${user.fitnessGoal} fitness goal.`;
  return workouts
    .map((workout) => ({ ...workout, reason }))
    .sort((left, right) => Number(right.focus.toLowerCase() === preferredFocus.toLowerCase()) - Number(left.focus.toLowerCase() === preferredFocus.toLowerCase()));
}

export { User };
