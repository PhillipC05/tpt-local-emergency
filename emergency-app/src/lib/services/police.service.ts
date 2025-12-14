import { writable } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp, logAudit } from '$lib/db/database';
import { getCurrentUser, hasPermission } from './auth.service';
import type { PoliceCase, Evidence, PatrolLog } from '$lib/db/schema';

export const activeCases = writable<PoliceCase[]>([]);
export const currentCase = writable<PoliceCase | null>(null);

// ============ POLICE CASES ============

export async function createCase(caseData: {
	incident_id?: string;
	type: PoliceCase['type'];
	classification: string;
	suspects?: any[];
	victims?: any[];
	witnesses?: any[];
	narrative?: string;
}): Promise<PoliceCase> {
	const user = getCurrentUser();
	if (!user || !hasPermission('police', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const caseNumber = `CASE-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO police_cases (id, case_number, incident_id, type, classification, status, primary_officer, assigned_officers, suspects, victims, witnesses, narrative, evidence_ids, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			caseNumber,
			caseData.incident_id || null,
			caseData.type,
			caseData.classification,
			'open',
			user.id,
			JSON.stringify([user.id]),
			JSON.stringify(caseData.suspects || []),
			JSON.stringify(caseData.victims || []),
			JSON.stringify(caseData.witnesses || []),
			caseData.narrative || '',
			'[]',
			timestamp
		]
	);

	const policeCase: PoliceCase = {
		id,
		case_number: caseNumber,
		incident_id: caseData.incident_id,
		type: caseData.type,
		classification: caseData.classification,
		status: 'open',
		primary_officer: user.id,
		assigned_officers: JSON.stringify([user.id]),
		suspects: JSON.stringify(caseData.suspects || []),
		victims: JSON.stringify(caseData.victims || []),
		witnesses: JSON.stringify(caseData.witnesses || []),
		narrative: caseData.narrative || '',
		evidence_ids: '[]',
		created_at: timestamp
	};

	await logAudit(user.id, 'create', 'police_case', id, null, policeCase);
	return policeCase;
}

export async function updateCase(caseId: string, updates: Partial<PoliceCase>): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('police', 'write')) {
		throw new Error('Unauthorized');
	}

	const oldCase = await query<PoliceCase>('SELECT * FROM police_cases WHERE id = ?', [caseId]);

	const fields: string[] = [];
	const values: any[] = [];

	if (updates.status) {
		fields.push('status = ?');
		values.push(updates.status);
		if (updates.status === 'closed') {
			fields.push('closed_at = ?');
			values.push(getCurrentTimestamp());
		}
	}
	if (updates.narrative !== undefined) {
		fields.push('narrative = ?');
		values.push(updates.narrative);
	}
	if (updates.suspects !== undefined) {
		fields.push('suspects = ?');
		values.push(updates.suspects);
	}
	if (updates.victims !== undefined) {
		fields.push('victims = ?');
		values.push(updates.victims);
	}
	if (updates.witnesses !== undefined) {
		fields.push('witnesses = ?');
		values.push(updates.witnesses);
	}

	if (fields.length > 0) {
		values.push(caseId);
		await execute(`UPDATE police_cases SET ${fields.join(', ')} WHERE id = ?`, values);
		await logAudit(user.id, 'update', 'police_case', caseId, oldCase[0], updates);
	}
}

export async function getCaseById(caseId: string): Promise<PoliceCase | null> {
	if (!hasPermission('police', 'read')) throw new Error('Unauthorized');
	const cases = await query<PoliceCase>('SELECT * FROM police_cases WHERE id = ?', [caseId]);
	return cases.length > 0 ? cases[0] : null;
}

export async function searchCases(searchTerm: string): Promise<PoliceCase[]> {
	if (!hasPermission('police', 'read')) throw new Error('Unauthorized');
	return await query<PoliceCase>(
		`SELECT * FROM police_cases WHERE case_number LIKE ? OR classification LIKE ? ORDER BY created_at DESC LIMIT 50`,
		[`%${searchTerm}%`, `%${searchTerm}%`]
	);
}

// ============ EVIDENCE ============

export async function addEvidence(evidenceData: {
	case_id: string;
	type: string;
	description: string;
	location_found: string;
	storage_location: string;
	photos?: string[];
}): Promise<Evidence> {
	const user = getCurrentUser();
	if (!user || !hasPermission('police', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const evidenceNumber = `EVID-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
	const timestamp = getCurrentTimestamp();

	const chainOfCustody = [
		{
			officer_id: user.id,
			action: 'collected',
			timestamp
		}
	];

	await execute(
		`INSERT INTO evidence (id, case_id, evidence_number, type, description, location_found, collected_by, collected_at, chain_of_custody, storage_location, status, photos)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			evidenceData.case_id,
			evidenceNumber,
			evidenceData.type,
			evidenceData.description,
			evidenceData.location_found,
			user.id,
			timestamp,
			JSON.stringify(chainOfCustody),
			evidenceData.storage_location,
			'collected',
			JSON.stringify(evidenceData.photos || [])
		]
	);

	// Update case evidence_ids
	const cases = await query<PoliceCase>('SELECT evidence_ids FROM police_cases WHERE id = ?', [
		evidenceData.case_id
	]);
	if (cases.length > 0) {
		const evidenceIds = JSON.parse(cases[0].evidence_ids || '[]');
		evidenceIds.push(id);
		await execute('UPDATE police_cases SET evidence_ids = ? WHERE id = ?', [
			JSON.stringify(evidenceIds),
			evidenceData.case_id
		]);
	}

	const evidence: Evidence = {
		id,
		case_id: evidenceData.case_id,
		evidence_number: evidenceNumber,
		type: evidenceData.type,
		description: evidenceData.description,
		location_found: evidenceData.location_found,
		collected_by: user.id,
		collected_at: timestamp,
		chain_of_custody: JSON.stringify(chainOfCustody),
		storage_location: evidenceData.storage_location,
		status: 'collected',
		photos: JSON.stringify(evidenceData.photos || [])
	};

	await logAudit(user.id, 'create', 'evidence', id, null, evidence);
	return evidence;
}

export async function updateEvidenceChainOfCustody(
	evidenceId: string,
	action: string
): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('police', 'write')) {
		throw new Error('Unauthorized');
	}

	const evidence = await query<Evidence>('SELECT chain_of_custody FROM evidence WHERE id = ?', [
		evidenceId
	]);
	if (evidence.length === 0) throw new Error('Evidence not found');

	const chainOfCustody = JSON.parse(evidence[0].chain_of_custody || '[]');
	chainOfCustody.push({
		officer_id: user.id,
		action,
		timestamp: getCurrentTimestamp()
	});

	await execute('UPDATE evidence SET chain_of_custody = ? WHERE id = ?', [
		JSON.stringify(chainOfCustody),
		evidenceId
	]);
	await logAudit(user.id, 'update_chain_of_custody', 'evidence', evidenceId);
}

export async function getEvidenceByCase(caseId: string): Promise<Evidence[]> {
	if (!hasPermission('police', 'read')) throw new Error('Unauthorized');
	return await query<Evidence>('SELECT * FROM evidence WHERE case_id = ?', [caseId]);
}

// ============ PATROL LOGS ============

export async function startPatrol(unitId: string, mileageStart?: number): Promise<PatrolLog> {
	const user = getCurrentUser();
	if (!user || !hasPermission('police', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO patrol_logs (id, officer_id, unit_id, shift_start, activities, mileage_start, notes)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		[id, user.id, unitId, timestamp, '[]', mileageStart || null, '']
	);

	const patrolLog: PatrolLog = {
		id,
		officer_id: user.id,
		unit_id: unitId,
		shift_start: timestamp,
		activities: '[]',
		mileage_start: mileageStart,
		notes: ''
	};

	await logAudit(user.id, 'start_patrol', 'patrol_log', id, null, patrolLog);
	return patrolLog;
}

export async function endPatrol(
	patrolLogId: string,
	mileageEnd?: number,
	notes?: string
): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('police', 'write')) {
		throw new Error('Unauthorized');
	}

	const timestamp = getCurrentTimestamp();
	await execute('UPDATE patrol_logs SET shift_end = ?, mileage_end = ?, notes = ? WHERE id = ?', [
		timestamp,
		mileageEnd || null,
		notes || '',
		patrolLogId
	]);
	await logAudit(user.id, 'end_patrol', 'patrol_log', patrolLogId);
}

export async function addPatrolActivity(patrolLogId: string, activity: any): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('police', 'write')) {
		throw new Error('Unauthorized');
	}

	const logs = await query<PatrolLog>('SELECT activities FROM patrol_logs WHERE id = ?', [
		patrolLogId
	]);
	if (logs.length === 0) throw new Error('Patrol log not found');

	const activities = JSON.parse(logs[0].activities || '[]');
	activities.push({ ...activity, timestamp: getCurrentTimestamp() });

	await execute('UPDATE patrol_logs SET activities = ? WHERE id = ?', [
		JSON.stringify(activities),
		patrolLogId
	]);
	await logAudit(user.id, 'add_patrol_activity', 'patrol_log', patrolLogId);
}
