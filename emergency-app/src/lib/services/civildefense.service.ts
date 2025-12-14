import { writable } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp, logAudit } from '$lib/db/database';
import { getCurrentUser, hasPermission } from './auth.service';
import type { Shelter, EmergencyAlert, CivilDefenseResource, DisasterPlan } from '$lib/db/schema';

export const activeShelters = writable<Shelter[]>([]);
export const activeAlerts = writable<EmergencyAlert[]>([]);

// ============ SHELTERS ============

export async function createShelter(shelterData: {
	shelter_name: string;
	location_address: string;
	location_lat: number;
	location_lng: number;
	capacity: number;
	contact_person: string;
	contact_phone: string;
	amenities?: string[];
}): Promise<Shelter> {
	const user = getCurrentUser();
	if (!user || !hasPermission('civil_defense', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();

	await execute(
		`INSERT INTO shelters (id, shelter_name, location_address, location_lat, location_lng, capacity, current_occupancy, amenities, status, contact_person, contact_phone, supplies)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			shelterData.shelter_name,
			shelterData.location_address,
			shelterData.location_lat,
			shelterData.location_lng,
			shelterData.capacity,
			0,
			JSON.stringify(shelterData.amenities || []),
			'closed',
			shelterData.contact_person,
			shelterData.contact_phone,
			'{}'
		]
	);

	const shelter: Shelter = {
		id,
		shelter_name: shelterData.shelter_name,
		location_address: shelterData.location_address,
		location_lat: shelterData.location_lat,
		location_lng: shelterData.location_lng,
		capacity: shelterData.capacity,
		current_occupancy: 0,
		amenities: JSON.stringify(shelterData.amenities || []),
		status: 'closed',
		contact_person: shelterData.contact_person,
		contact_phone: shelterData.contact_phone,
		supplies: '{}'
	};

	await logAudit(user.id, 'create', 'shelter', id, null, shelter);
	return shelter;
}

export async function openShelter(shelterId: string): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('civil_defense', 'write')) {
		throw new Error('Unauthorized');
	}

	const timestamp = getCurrentTimestamp();
	await execute('UPDATE shelters SET status = ?, opened_at = ? WHERE id = ?', ['open', timestamp, shelterId]);
	await logAudit(user.id, 'open_shelter', 'shelter', shelterId);
	await loadActiveShelters();
}

export async function closeShelter(shelterId: string): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('civil_defense', 'write')) {
		throw new Error('Unauthorized');
	}

	const timestamp = getCurrentTimestamp();
	await execute('UPDATE shelters SET status = ?, closed_at = ?, current_occupancy = 0 WHERE id = ?', [
		'closed',
		timestamp,
		shelterId
	]);
	await logAudit(user.id, 'close_shelter', 'shelter', shelterId);
	await loadActiveShelters();
}

export async function updateShelterOccupancy(shelterId: string, occupancy: number): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('civil_defense', 'write')) {
		throw new Error('Unauthorized');
	}

	// Check capacity
	const shelters = await query<Shelter>('SELECT capacity, status FROM shelters WHERE id = ?', [shelterId]);
	if (shelters.length === 0) throw new Error('Shelter not found');

	const newStatus = occupancy >= shelters[0].capacity ? 'full' : shelters[0].status;

	await execute('UPDATE shelters SET current_occupancy = ?, status = ? WHERE id = ?', [
		occupancy,
		newStatus,
		shelterId
	]);
	await logAudit(user.id, 'update_occupancy', 'shelter', shelterId);
	await loadActiveShelters();
}

export async function loadActiveShelters(): Promise<void> {
	if (!hasPermission('civil_defense', 'read')) return;
	const shelters = await query<Shelter>('SELECT * FROM shelters WHERE status IN (?, ?)', [
		'open',
		'full'
	]);
	activeShelters.set(shelters);
}

export async function getShelters(): Promise<Shelter[]> {
	if (!hasPermission('civil_defense', 'read')) throw new Error('Unauthorized');
	return await query<Shelter>('SELECT * FROM shelters ORDER BY shelter_name');
}

// ============ EMERGENCY ALERTS ============

export async function issueAlert(alertData: {
	alert_type: EmergencyAlert['alert_type'];
	severity: EmergencyAlert['severity'];
	title: string;
	message: string;
	affected_areas: string[];
	expires_at?: string;
}): Promise<EmergencyAlert> {
	const user = getCurrentUser();
	if (!user || !hasPermission('civil_defense', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO emergency_alerts (id, alert_type, severity, title, message, affected_areas, issued_by, issued_at, expires_at, status)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			alertData.alert_type,
			alertData.severity,
			alertData.title,
			alertData.message,
			JSON.stringify(alertData.affected_areas),
			user.id,
			timestamp,
			alertData.expires_at || null,
			'active'
		]
	);

	const alert: EmergencyAlert = {
		id,
		alert_type: alertData.alert_type,
		severity: alertData.severity,
		title: alertData.title,
		message: alertData.message,
		affected_areas: JSON.stringify(alertData.affected_areas),
		issued_by: user.id,
		issued_at: timestamp,
		expires_at: alertData.expires_at,
		status: 'active'
	};

	await logAudit(user.id, 'issue_alert', 'emergency_alert', id, null, alert);
	await loadActiveAlerts();
	return alert;
}

export async function cancelAlert(alertId: string): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('civil_defense', 'write')) {
		throw new Error('Unauthorized');
	}

	await execute('UPDATE emergency_alerts SET status = ? WHERE id = ?', ['cancelled', alertId]);
	await logAudit(user.id, 'cancel_alert', 'emergency_alert', alertId);
	await loadActiveAlerts();
}

export async function loadActiveAlerts(): Promise<void> {
	if (!hasPermission('civil_defense', 'read')) return;
	const alerts = await query<EmergencyAlert>(
		'SELECT * FROM emergency_alerts WHERE status = ? ORDER BY issued_at DESC',
		['active']
	);
	activeAlerts.set(alerts);
}

export async function getAlerts(): Promise<EmergencyAlert[]> {
	if (!hasPermission('civil_defense', 'read')) throw new Error('Unauthorized');
	return await query<EmergencyAlert>('SELECT * FROM emergency_alerts ORDER BY issued_at DESC LIMIT 50');
}

// ============ RESOURCES ============

export async function addResource(resourceData: {
	resource_name: string;
	type: CivilDefenseResource['type'];
	quantity: number;
	location: string;
	contact_info?: string;
}): Promise<CivilDefenseResource> {
	const user = getCurrentUser();
	if (!user || !hasPermission('civil_defense', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();

	await execute(
		`INSERT INTO civil_defense_resources (id, resource_name, type, quantity, location, status, contact_info, notes)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			resourceData.resource_name,
			resourceData.type,
			resourceData.quantity,
			resourceData.location,
			'available',
			resourceData.contact_info || '',
			''
		]
	);

	const resource: CivilDefenseResource = {
		id,
		resource_name: resourceData.resource_name,
		type: resourceData.type,
		quantity: resourceData.quantity,
		location: resourceData.location,
		status: 'available',
		contact_info: resourceData.contact_info || '',
		notes: ''
	};

	await logAudit(user.id, 'create', 'civil_defense_resource', id, null, resource);
	return resource;
}

export async function getResources(): Promise<CivilDefenseResource[]> {
	if (!hasPermission('civil_defense', 'read')) throw new Error('Unauthorized');
	return await query<CivilDefenseResource>('SELECT * FROM civil_defense_resources ORDER BY resource_name');
}

// ============ DISASTER PLANS ============

export async function createDisasterPlan(planData: {
	plan_name: string;
	disaster_type: string;
	agencies_involved: string[];
	procedures: any;
}): Promise<DisasterPlan> {
	const user = getCurrentUser();
	if (!user || !hasPermission('civil_defense', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO disaster_plans (id, plan_name, disaster_type, agencies_involved, procedures, resources_required, evacuation_routes, shelters_designated, last_reviewed, status)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			planData.plan_name,
			planData.disaster_type,
			JSON.stringify(planData.agencies_involved),
			JSON.stringify(planData.procedures),
			'{}',
			null,
			'[]',
			timestamp,
			'active'
		]
	);

	const plan: DisasterPlan = {
		id,
		plan_name: planData.plan_name,
		disaster_type: planData.disaster_type,
		agencies_involved: JSON.stringify(planData.agencies_involved),
		procedures: JSON.stringify(planData.procedures),
		resources_required: '{}',
		shelters_designated: '[]',
		last_reviewed: timestamp,
		status: 'active'
	};

	await logAudit(user.id, 'create', 'disaster_plan', id, null, plan);
	return plan;
}

export async function getDisasterPlans(): Promise<DisasterPlan[]> {
	if (!hasPermission('civil_defense', 'read')) throw new Error('Unauthorized');
	return await query<DisasterPlan>('SELECT * FROM disaster_plans WHERE status = ? ORDER BY plan_name', [
		'active'
	]);
}
