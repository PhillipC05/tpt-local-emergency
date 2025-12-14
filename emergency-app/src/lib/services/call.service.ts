import { writable } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp, logAudit } from '$lib/db/database';
import { getCurrentUser, hasPermission } from './auth.service';
import type { Call } from '$lib/db/schema';

// Active calls store
export const activeCalls = writable<Call[]>([]);
export const currentCall = writable<Call | null>(null);

/**
 * Create new emergency call
 */
export async function createCall(callData: {
	caller_name?: string;
	caller_phone: string;
	caller_location?: string;
	call_type: Call['call_type'];
	priority: Call['priority'];
	nature: string;
	notes?: string;
}): Promise<Call> {
	const user = getCurrentUser();
	if (!user || !hasPermission('calls', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const callNumber = `CALL-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO calls (id, call_number, caller_name, caller_phone, caller_location, call_type, priority, nature, notes, received_by, received_at, status, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			callNumber,
			callData.caller_name || null,
			callData.caller_phone,
			callData.caller_location || null,
			callData.call_type,
			callData.priority,
			callData.nature,
			callData.notes || '',
			user.id,
			timestamp,
			'active',
			timestamp
		]
	);

	const call: Call = {
		id,
		call_number: callNumber,
		caller_name: callData.caller_name,
		caller_phone: callData.caller_phone,
		caller_location: callData.caller_location,
		call_type: callData.call_type,
		priority: callData.priority,
		nature: callData.nature,
		notes: callData.notes || '',
		received_by: user.id,
		received_at: timestamp,
		status: 'active',
		created_at: timestamp
	};

	await logAudit(user.id, 'create', 'call', id, null, call);
	await loadActiveCalls();

	return call;
}

/**
 * Update call
 */
export async function updateCall(callId: string, updates: Partial<Call>): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('calls', 'write')) {
		throw new Error('Unauthorized');
	}

	const oldCall = await query<Call>('SELECT * FROM calls WHERE id = ?', [callId]);

	const fields: string[] = [];
	const values: any[] = [];

	if (updates.notes !== undefined) {
		fields.push('notes = ?');
		values.push(updates.notes);
	}
	if (updates.status !== undefined) {
		fields.push('status = ?');
		values.push(updates.status);
	}
	if (updates.ended_at !== undefined) {
		fields.push('ended_at = ?');
		values.push(updates.ended_at);
	}
	if (updates.duration !== undefined) {
		fields.push('duration = ?');
		values.push(updates.duration);
	}

	if (fields.length > 0) {
		values.push(callId);
		await execute(`UPDATE calls SET ${fields.join(', ')} WHERE id = ?`, values);
		await logAudit(user.id, 'update', 'call', callId, oldCall[0], updates);
		await loadActiveCalls();
	}
}

/**
 * Complete call
 */
export async function completeCall(callId: string, notes?: string): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('calls', 'write')) {
		throw new Error('Unauthorized');
	}

	const calls = await query<Call>('SELECT * FROM calls WHERE id = ?', [callId]);
	if (calls.length === 0) throw new Error('Call not found');

	const call = calls[0];
	const endTime = getCurrentTimestamp();
	const duration = Math.floor((new Date(endTime).getTime() - new Date(call.received_at).getTime()) / 1000);

	await execute(
		'UPDATE calls SET status = ?, ended_at = ?, duration = ?, notes = ? WHERE id = ?',
		['completed', endTime, duration, notes || call.notes, callId]
	);

	await logAudit(user.id, 'complete', 'call', callId);
	await loadActiveCalls();
}

/**
 * Load active calls
 */
export async function loadActiveCalls(): Promise<void> {
	if (!hasPermission('calls', 'read')) return;

	const calls = await query<Call>(
		'SELECT * FROM calls WHERE status = ? ORDER BY priority ASC, received_at DESC',
		['active']
	);

	activeCalls.set(calls);
}

/**
 * Get call by ID
 */
export async function getCallById(callId: string): Promise<Call | null> {
	if (!hasPermission('calls', 'read')) {
		throw new Error('Unauthorized');
	}

	const calls = await query<Call>('SELECT * FROM calls WHERE id = ?', [callId]);
	return calls.length > 0 ? calls[0] : null;
}

/**
 * Get calls by status
 */
export async function getCallsByStatus(status: Call['status']): Promise<Call[]> {
	if (!hasPermission('calls', 'read')) {
		throw new Error('Unauthorized');
	}

	return await query<Call>(
		'SELECT * FROM calls WHERE status = ? ORDER BY received_at DESC',
		[status]
	);
}

/**
 * Search calls
 */
export async function searchCalls(searchTerm: string): Promise<Call[]> {
	if (!hasPermission('calls', 'read')) {
		throw new Error('Unauthorized');
	}

	return await query<Call>(
		`SELECT * FROM calls
		WHERE caller_phone LIKE ? OR caller_name LIKE ? OR call_number LIKE ? OR nature LIKE ?
		ORDER BY received_at DESC LIMIT 50`,
		[`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`]
	);
}

/**
 * Start call recording
 */
export async function startCallRecording(callId: string, recordingPath: string): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('calls', 'write')) {
		throw new Error('Unauthorized');
	}

	await execute('UPDATE calls SET recording_path = ? WHERE id = ?', [recordingPath, callId]);
	await logAudit(user.id, 'start_recording', 'call', callId);
}
