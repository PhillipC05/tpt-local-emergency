import { writable } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp, logAudit } from '$lib/db/database';
import { getCurrentUser, hasPermission } from './auth.service';
import type { FireIncident, FireApparatus, Hydrant, FireInspection } from '$lib/db/schema';

export const activeFireIncidents = writable<FireIncident[]>([]);

// ============ FIRE INCIDENTS ============

export async function createFireIncident(fireData: {
	incident_id: string;
	fire_type: FireIncident['fire_type'];
	alarm_level: number;
	origin: string;
	cause?: string;
	suppression_method: string;
	estimated_damage?: number;
	injuries?: number;
	fatalities?: number;
	weather_conditions?: string;
	narrative?: string;
}): Promise<FireIncident> {
	const user = getCurrentUser();
	if (!user || !hasPermission('fire', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO fire_incidents (id, incident_id, fire_type, alarm_level, origin, cause, suppression_method, estimated_damage, injuries, fatalities, exposures, weather_conditions, narrative, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			fireData.incident_id,
			fireData.fire_type,
			fireData.alarm_level,
			fireData.origin,
			fireData.cause || null,
			fireData.suppression_method,
			fireData.estimated_damage || null,
			fireData.injuries || 0,
			fireData.fatalities || 0,
			'[]',
			fireData.weather_conditions || '',
			fireData.narrative || '',
			timestamp
		]
	);

	const fireIncident: FireIncident = {
		id,
		incident_id: fireData.incident_id,
		fire_type: fireData.fire_type,
		alarm_level: fireData.alarm_level,
		origin: fireData.origin,
		cause: fireData.cause,
		suppression_method: fireData.suppression_method,
		estimated_damage: fireData.estimated_damage,
		injuries: fireData.injuries || 0,
		fatalities: fireData.fatalities || 0,
		exposures: '[]',
		weather_conditions: fireData.weather_conditions || '',
		narrative: fireData.narrative || '',
		created_at: timestamp
	};

	await logAudit(user.id, 'create', 'fire_incident', id, null, fireIncident);
	return fireIncident;
}

export async function updateFireIncident(fireId: string, updates: Partial<FireIncident>): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('fire', 'write')) {
		throw new Error('Unauthorized');
	}

	const fields: string[] = [];
	const values: any[] = [];

	if (updates.narrative !== undefined) {
		fields.push('narrative = ?');
		values.push(updates.narrative);
	}
	if (updates.cause !== undefined) {
		fields.push('cause = ?');
		values.push(updates.cause);
	}
	if (updates.estimated_damage !== undefined) {
		fields.push('estimated_damage = ?');
		values.push(updates.estimated_damage);
	}

	if (fields.length > 0) {
		values.push(fireId);
		await execute(`UPDATE fire_incidents SET ${fields.join(', ')} WHERE id = ?`, values);
		await logAudit(user.id, 'update', 'fire_incident', fireId);
	}
}

// ============ APPARATUS ============

export async function addApparatus(apparatusData: {
	apparatus_number: string;
	type: FireApparatus['type'];
	water_capacity?: number;
	pump_capacity?: number;
	ladder_length?: number;
}): Promise<FireApparatus> {
	const user = getCurrentUser();
	if (!user || !hasPermission('fire', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO fire_apparatus (id, apparatus_number, type, status, water_capacity, pump_capacity, ladder_length, last_service, mileage, equipment)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			apparatusData.apparatus_number,
			apparatusData.type,
			'in_service',
			apparatusData.water_capacity || null,
			apparatusData.pump_capacity || null,
			apparatusData.ladder_length || null,
			timestamp,
			0,
			'{}'
		]
	);

	const apparatus: FireApparatus = {
		id,
		apparatus_number: apparatusData.apparatus_number,
		type: apparatusData.type,
		status: 'in_service',
		water_capacity: apparatusData.water_capacity,
		pump_capacity: apparatusData.pump_capacity,
		ladder_length: apparatusData.ladder_length,
		last_service: timestamp,
		mileage: 0,
		equipment: '{}'
	};

	await logAudit(user.id, 'create', 'fire_apparatus', id, null, apparatus);
	return apparatus;
}

export async function getApparatus(): Promise<FireApparatus[]> {
	if (!hasPermission('fire', 'read')) throw new Error('Unauthorized');
	return await query<FireApparatus>('SELECT * FROM fire_apparatus ORDER BY apparatus_number');
}

// ============ HYDRANTS ============

export async function addHydrant(hydrantData: {
	hydrant_number: string;
	location_address: string;
	location_lat: number;
	location_lng: number;
	type: Hydrant['type'];
	flow_rate: number;
	pressure: number;
	condition: Hydrant['condition'];
}): Promise<Hydrant> {
	const user = getCurrentUser();
	if (!user || !hasPermission('fire', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO hydrants (id, hydrant_number, location_address, location_lat, location_lng, type, flow_rate, pressure, condition, last_inspection, notes)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			hydrantData.hydrant_number,
			hydrantData.location_address,
			hydrantData.location_lat,
			hydrantData.location_lng,
			hydrantData.type,
			hydrantData.flow_rate,
			hydrantData.pressure,
			hydrantData.condition,
			timestamp,
			''
		]
	);

	const hydrant: Hydrant = {
		id,
		hydrant_number: hydrantData.hydrant_number,
		location_address: hydrantData.location_address,
		location_lat: hydrantData.location_lat,
		location_lng: hydrantData.location_lng,
		type: hydrantData.type,
		flow_rate: hydrantData.flow_rate,
		pressure: hydrantData.pressure,
		condition: hydrantData.condition,
		last_inspection: timestamp,
		notes: ''
	};

	await logAudit(user.id, 'create', 'hydrant', id, null, hydrant);
	return hydrant;
}

export async function getHydrantsForMap(): Promise<Hydrant[]> {
	if (!hasPermission('fire', 'read')) throw new Error('Unauthorized');
	return await query<Hydrant>('SELECT * FROM hydrants WHERE condition != ?', ['out_of_service']);
}

// ============ INSPECTIONS ============

export async function createInspection(inspectionData: {
	property_address: string;
	property_type: string;
	violations: any[];
	status: FireInspection['status'];
	notes?: string;
}): Promise<FireInspection> {
	const user = getCurrentUser();
	if (!user || !hasPermission('fire', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO fire_inspections (id, property_address, property_type, inspector_id, inspection_date, violations, status, notes, photos)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			inspectionData.property_address,
			inspectionData.property_type,
			user.id,
			timestamp,
			JSON.stringify(inspectionData.violations),
			inspectionData.status,
			inspectionData.notes || '',
			'[]'
		]
	);

	const inspection: FireInspection = {
		id,
		property_address: inspectionData.property_address,
		property_type: inspectionData.property_type,
		inspector_id: user.id,
		inspection_date: timestamp,
		violations: JSON.stringify(inspectionData.violations),
		status: inspectionData.status,
		notes: inspectionData.notes || '',
		photos: '[]'
	};

	await logAudit(user.id, 'create', 'fire_inspection', id, null, inspection);
	return inspection;
}

export async function getInspections(limit: number = 50): Promise<FireInspection[]> {
	if (!hasPermission('fire', 'read')) throw new Error('Unauthorized');
	return await query<FireInspection>(
		'SELECT * FROM fire_inspections ORDER BY inspection_date DESC LIMIT ?',
		[limit]
	);
}
