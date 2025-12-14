import { writable } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp, logAudit } from '$lib/db/database';
import { getCurrentUser, hasPermission } from './auth.service';
import type { SARMission, SAREquipment, SARTeam } from '$lib/db/schema';

export const activeMissions = writable<SARMission[]>([]);

// ============ SAR MISSIONS ============

export async function createMission(missionData: {
	incident_id?: string;
	mission_type: SARMission['mission_type'];
	subject_name: string;
	subject_description: string;
	last_known_location: string;
	location_lat?: number;
	location_lng?: number;
	weather?: string;
	terrain?: string;
}): Promise<SARMission> {
	const user = getCurrentUser();
	if (!user || !hasPermission('sar', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const missionNumber = `SAR-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO sar_missions (id, mission_number, incident_id, mission_type, subject_name, subject_description, last_known_location, location_lat, location_lng, search_area, weather, terrain, status, team_leader, teams_deployed, resources, timeline, outcome, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			missionNumber,
			missionData.incident_id || null,
			missionData.mission_type,
			missionData.subject_name,
			missionData.subject_description,
			missionData.last_known_location,
			missionData.location_lat || null,
			missionData.location_lng || null,
			null,
			missionData.weather || '',
			missionData.terrain || '',
			'planning',
			user.id,
			'[]',
			'{}',
			'[]',
			'',
			timestamp
		]
	);

	const mission: SARMission = {
		id,
		mission_number: missionNumber,
		incident_id: missionData.incident_id,
		mission_type: missionData.mission_type,
		subject_name: missionData.subject_name,
		subject_description: missionData.subject_description,
		last_known_location: missionData.last_known_location,
		location_lat: missionData.location_lat,
		location_lng: missionData.location_lng,
		weather: missionData.weather || '',
		terrain: missionData.terrain || '',
		status: 'planning',
		team_leader: user.id,
		teams_deployed: '[]',
		resources: '{}',
		timeline: '[]',
		outcome: '',
		created_at: timestamp
	};

	await logAudit(user.id, 'create', 'sar_mission', id, null, mission);
	await loadActiveMissions();
	return mission;
}

export async function updateMission(missionId: string, updates: Partial<SARMission>): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('sar', 'write')) {
		throw new Error('Unauthorized');
	}

	const fields: string[] = [];
	const values: any[] = [];

	if (updates.status !== undefined) {
		fields.push('status = ?');
		values.push(updates.status);
		if (updates.status === 'completed' || updates.status === 'cancelled') {
			fields.push('completed_at = ?');
			values.push(getCurrentTimestamp());
		}
	}
	if (updates.outcome !== undefined) {
		fields.push('outcome = ?');
		values.push(updates.outcome);
	}
	if (updates.teams_deployed !== undefined) {
		fields.push('teams_deployed = ?');
		values.push(updates.teams_deployed);
	}

	if (fields.length > 0) {
		values.push(missionId);
		await execute(`UPDATE sar_missions SET ${fields.join(', ')} WHERE id = ?`, values);
		await logAudit(user.id, 'update', 'sar_mission', missionId);
		await loadActiveMissions();
	}
}

export async function addMissionEvent(missionId: string, event: any): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('sar', 'write')) {
		throw new Error('Unauthorized');
	}

	const missions = await query<SARMission>('SELECT timeline FROM sar_missions WHERE id = ?', [missionId]);
	if (missions.length === 0) throw new Error('Mission not found');

	const timeline = JSON.parse(missions[0].timeline || '[]');
	timeline.push({ ...event, timestamp: getCurrentTimestamp(), recorded_by: user.id });

	await execute('UPDATE sar_missions SET timeline = ? WHERE id = ?', [
		JSON.stringify(timeline),
		missionId
	]);
	await logAudit(user.id, 'add_event', 'sar_mission', missionId);
}

export async function loadActiveMissions(): Promise<void> {
	if (!hasPermission('sar', 'read')) return;
	const missions = await query<SARMission>(
		'SELECT * FROM sar_missions WHERE status IN (?, ?, ?) ORDER BY created_at DESC',
		['planning', 'active', 'suspended']
	);
	activeMissions.set(missions);
}

export async function getMissionById(missionId: string): Promise<SARMission | null> {
	if (!hasPermission('sar', 'read')) throw new Error('Unauthorized');
	const missions = await query<SARMission>('SELECT * FROM sar_missions WHERE id = ?', [missionId]);
	return missions.length > 0 ? missions[0] : null;
}

// ============ SAR EQUIPMENT ============

export async function addEquipment(equipmentData: {
	equipment_name: string;
	type: SAREquipment['type'];
	condition: SAREquipment['condition'];
	location: string;
}): Promise<SAREquipment> {
	const user = getCurrentUser();
	if (!user || !hasPermission('sar', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO sar_equipment (id, equipment_name, type, condition, last_inspection, location, assigned_to, notes)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		[id, equipmentData.equipment_name, equipmentData.type, equipmentData.condition, timestamp, equipmentData.location, null, '']
	);

	const equipment: SAREquipment = {
		id,
		equipment_name: equipmentData.equipment_name,
		type: equipmentData.type,
		condition: equipmentData.condition,
		last_inspection: timestamp,
		location: equipmentData.location,
		notes: ''
	};

	await logAudit(user.id, 'create', 'sar_equipment', id, null, equipment);
	return equipment;
}

export async function getEquipment(): Promise<SAREquipment[]> {
	if (!hasPermission('sar', 'read')) throw new Error('Unauthorized');
	return await query<SAREquipment>('SELECT * FROM sar_equipment ORDER BY equipment_name');
}

// ============ SAR TEAMS ============

export async function createTeam(teamData: {
	team_name: string;
	specialty: string;
	members: string[];
}): Promise<SARTeam> {
	const user = getCurrentUser();
	if (!user || !hasPermission('sar', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();

	await execute(
		`INSERT INTO sar_teams (id, team_name, specialty, members, certifications, equipment_assigned, status)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		[id, teamData.team_name, teamData.specialty, JSON.stringify(teamData.members), '[]', '[]', 'active']
	);

	const team: SARTeam = {
		id,
		team_name: teamData.team_name,
		specialty: teamData.specialty,
		members: JSON.stringify(teamData.members),
		certifications: '[]',
		equipment_assigned: '[]',
		status: 'active'
	};

	await logAudit(user.id, 'create', 'sar_team', id, null, team);
	return team;
}

export async function getTeams(): Promise<SARTeam[]> {
	if (!hasPermission('sar', 'read')) throw new Error('Unauthorized');
	return await query<SARTeam>('SELECT * FROM sar_teams WHERE status = ?', ['active']);
}
