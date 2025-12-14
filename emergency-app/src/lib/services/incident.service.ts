import { writable } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp, logAudit } from '$lib/db/database';
import { getCurrentUser, hasPermission } from './auth.service';
import type { Incident, Unit } from '$lib/db/schema';

// Active incidents store
export const activeIncidents = writable<Incident[]>([]);
export const currentIncident = writable<Incident | null>(null);

/**
 * Create new incident
 */
export async function createIncident(incidentData: {
	call_id?: string;
	type: Incident['type'];
	category: string;
	priority: Incident['priority'];
	location_address: string;
	location_lat?: number;
	location_lng?: number;
	description: string;
	notes?: string;
}): Promise<Incident> {
	const user = getCurrentUser();
	if (!user || !hasPermission('incidents', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const incidentNumber = `INC-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO incidents (id, incident_number, call_id, type, category, priority, status, location_address, location_lat, location_lng, description, notes, created_by, assigned_units, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			incidentNumber,
			incidentData.call_id || null,
			incidentData.type,
			incidentData.category,
			incidentData.priority,
			'pending',
			incidentData.location_address,
			incidentData.location_lat || null,
			incidentData.location_lng || null,
			incidentData.description,
			incidentData.notes || '',
			user.id,
			'[]',
			timestamp
		]
	);

	const incident: Incident = {
		id,
		incident_number: incidentNumber,
		call_id: incidentData.call_id,
		type: incidentData.type,
		category: incidentData.category,
		priority: incidentData.priority,
		status: 'pending',
		location_address: incidentData.location_address,
		location_lat: incidentData.location_lat,
		location_lng: incidentData.location_lng,
		description: incidentData.description,
		notes: incidentData.notes || '',
		created_by: user.id,
		assigned_units: '[]',
		created_at: timestamp
	};

	await logAudit(user.id, 'create', 'incident', id, null, incident);
	await loadActiveIncidents();

	return incident;
}

/**
 * Update incident
 */
export async function updateIncident(incidentId: string, updates: Partial<Incident>): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('incidents', 'write')) {
		throw new Error('Unauthorized');
	}

	const oldIncident = await query<Incident>('SELECT * FROM incidents WHERE id = ?', [incidentId]);

	const fields: string[] = [];
	const values: any[] = [];

	if (updates.status !== undefined) {
		fields.push('status = ?');
		values.push(updates.status);
	}
	if (updates.priority !== undefined) {
		fields.push('priority = ?');
		values.push(updates.priority);
	}
	if (updates.notes !== undefined) {
		fields.push('notes = ?');
		values.push(updates.notes);
	}
	if (updates.assigned_units !== undefined) {
		fields.push('assigned_units = ?');
		values.push(updates.assigned_units);
	}

	if (fields.length > 0) {
		values.push(incidentId);
		await execute(`UPDATE incidents SET ${fields.join(', ')} WHERE id = ?`, values);
		await logAudit(user.id, 'update', 'incident', incidentId, oldIncident[0], updates);
		await loadActiveIncidents();
	}
}

/**
 * Dispatch incident
 */
export async function dispatchIncident(incidentId: string, unitIds: string[]): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('incidents', 'write')) {
		throw new Error('Unauthorized');
	}

	const timestamp = getCurrentTimestamp();

	// Update incident
	await execute(
		'UPDATE incidents SET status = ?, assigned_units = ?, dispatched_at = ? WHERE id = ?',
		['dispatched', JSON.stringify(unitIds), timestamp, incidentId]
	);

	// Update units
	for (const unitId of unitIds) {
		await execute('UPDATE units SET status = ? WHERE id = ?', ['dispatched', unitId]);
	}

	await logAudit(user.id, 'dispatch', 'incident', incidentId);
	await loadActiveIncidents();
}

/**
 * Resolve incident
 */
export async function resolveIncident(incidentId: string, notes?: string): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('incidents', 'write')) {
		throw new Error('Unauthorized');
	}

	const timestamp = getCurrentTimestamp();

	await execute(
		'UPDATE incidents SET status = ?, resolved_at = ?, notes = ? WHERE id = ?',
		['resolved', timestamp, notes || '', incidentId]
	);

	// Get assigned units and set them back to available
	const incidents = await query<Incident>('SELECT assigned_units FROM incidents WHERE id = ?', [incidentId]);
	if (incidents.length > 0) {
		const unitIds = JSON.parse(incidents[0].assigned_units || '[]');
		for (const unitId of unitIds) {
			await execute('UPDATE units SET status = ? WHERE id = ?', ['available', unitId]);
		}
	}

	await logAudit(user.id, 'resolve', 'incident', incidentId);
	await loadActiveIncidents();
}

/**
 * Load active incidents
 */
export async function loadActiveIncidents(): Promise<void> {
	if (!hasPermission('incidents', 'read')) return;

	const incidents = await query<Incident>(
		`SELECT * FROM incidents
		WHERE status IN ('pending', 'dispatched', 'enroute', 'onscene')
		ORDER BY priority ASC, created_at DESC`,
		[]
	);

	activeIncidents.set(incidents);
}

/**
 * Get incident by ID
 */
export async function getIncidentById(incidentId: string): Promise<Incident | null> {
	if (!hasPermission('incidents', 'read')) {
		throw new Error('Unauthorized');
	}

	const incidents = await query<Incident>('SELECT * FROM incidents WHERE id = ?', [incidentId]);
	return incidents.length > 0 ? incidents[0] : null;
}

/**
 * Get incidents by status
 */
export async function getIncidentsByStatus(status: Incident['status']): Promise<Incident[]> {
	if (!hasPermission('incidents', 'read')) {
		throw new Error('Unauthorized');
	}

	return await query<Incident>(
		'SELECT * FROM incidents WHERE status = ? ORDER BY created_at DESC',
		[status]
	);
}

/**
 * Get incidents by type
 */
export async function getIncidentsByType(type: Incident['type']): Promise<Incident[]> {
	if (!hasPermission('incidents', 'read')) {
		throw new Error('Unauthorized');
	}

	return await query<Incident>(
		'SELECT * FROM incidents WHERE type = ? ORDER BY created_at DESC LIMIT 50',
		[type]
	);
}

/**
 * Search incidents
 */
export async function searchIncidents(searchTerm: string): Promise<Incident[]> {
	if (!hasPermission('incidents', 'read')) {
		throw new Error('Unauthorized');
	}

	return await query<Incident>(
		`SELECT * FROM incidents
		WHERE incident_number LIKE ? OR location_address LIKE ? OR description LIKE ?
		ORDER BY created_at DESC LIMIT 50`,
		[`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`]
	);
}

/**
 * Get incidents for map
 */
export async function getIncidentsForMap(): Promise<Incident[]> {
	if (!hasPermission('incidents', 'read')) {
		throw new Error('Unauthorized');
	}

	return await query<Incident>(
		`SELECT * FROM incidents
		WHERE status IN ('pending', 'dispatched', 'enroute', 'onscene')
		AND location_lat IS NOT NULL AND location_lng IS NOT NULL`,
		[]
	);
}
