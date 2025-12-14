import { writable, get } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp } from '$lib/db/database';
import { getSupabase, syncConfig } from '$lib/db/database';
import type { SyncLog } from '$lib/db/schema';

export const syncStatus = writable<'idle' | 'syncing' | 'error'>('idle');
export const lastSyncTime = writable<string | null>(null);
export const syncProgress = writable<{ current: number; total: number }>({ current: 0, total: 0 });

const SYNC_TABLES = [
	'calls',
	'incidents',
	'units',
	'police_cases',
	'evidence',
	'fire_incidents',
	'patient_care_reports',
	'sar_missions',
	'shelters',
	'emergency_alerts'
];

/**
 * Log sync operation
 */
async function logSync(
	entityType: string,
	entityId: string,
	operation: 'create' | 'update' | 'delete',
	status: SyncLog['sync_status'] = 'pending'
): Promise<void> {
	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO sync_logs (id, entity_type, entity_id, operation, local_timestamp, sync_status)
		VALUES (?, ?, ?, ?, ?, ?)`,
		[id, entityType, entityId, operation, timestamp, status]
	);
}

/**
 * Get pending sync items
 */
async function getPendingSyncs(): Promise<SyncLog[]> {
	return await query<SyncLog>(
		`SELECT * FROM sync_logs WHERE sync_status = ? ORDER BY local_timestamp ASC`,
		['pending']
	);
}

/**
 * Sync a single entity to Supabase
 */
async function syncEntity(log: SyncLog): Promise<boolean> {
	const supabase = getSupabase();
	if (!supabase) {
		console.warn('Supabase not initialized');
		return false;
	}

	try {
		// Get the entity data from local database
		const entityData = await query<any>(
			`SELECT * FROM ${log.entity_type} WHERE id = ?`,
			[log.entity_id]
		);

		if (entityData.length === 0 && log.operation !== 'delete') {
			console.warn(`Entity ${log.entity_type}:${log.entity_id} not found locally`);
			return false;
		}

		let result;

		switch (log.operation) {
			case 'create':
			case 'update':
				result = await supabase
					.from(log.entity_type)
					.upsert(entityData[0]);
				break;
			case 'delete':
				result = await supabase
					.from(log.entity_type)
					.delete()
					.eq('id', log.entity_id);
				break;
		}

		if (result.error) {
			console.error('Sync error:', result.error);
			await execute(
				`UPDATE sync_logs SET sync_status = ?, error_message = ? WHERE id = ?`,
				['failed', result.error.message, log.id]
			);
			return false;
		}

		// Update sync log
		await execute(
			`UPDATE sync_logs SET sync_status = ?, server_timestamp = ? WHERE id = ?`,
			['synced', getCurrentTimestamp(), log.id]
		);

		return true;
	} catch (error: any) {
		console.error('Sync exception:', error);
		await execute(
			`UPDATE sync_logs SET sync_status = ?, error_message = ? WHERE id = ?`,
			['failed', error.message, log.id]
		);
		return false;
	}
}

/**
 * Perform full sync
 */
export async function performSync(): Promise<{ success: number; failed: number }> {
	const config = get(syncConfig);

	if (!config?.sync_enabled) {
		console.log('Sync is disabled');
		return { success: 0, failed: 0 };
	}

	syncStatus.set('syncing');

	try {
		const pendingSyncs = await getPendingSyncs();
		syncProgress.set({ current: 0, total: pendingSyncs.length });

		let successCount = 0;
		let failedCount = 0;

		for (let i = 0; i < pendingSyncs.length; i++) {
			const log = pendingSyncs[i];
			const success = await syncEntity(log);

			if (success) {
				successCount++;
			} else {
				failedCount++;
			}

			syncProgress.set({ current: i + 1, total: pendingSyncs.length });
		}

		// Update last sync time
		await execute(
			`UPDATE sync_config SET last_sync = ? WHERE id = ?`,
			[getCurrentTimestamp(), 'default-sync']
		);

		lastSyncTime.set(getCurrentTimestamp());
		syncStatus.set('idle');

		return { success: successCount, failed: failedCount };
	} catch (error) {
		console.error('Sync failed:', error);
		syncStatus.set('error');
		return { success: 0, failed: 0 };
	}
}

/**
 * Pull data from server (download sync)
 */
export async function pullFromServer(): Promise<void> {
	const supabase = getSupabase();
	if (!supabase) {
		console.warn('Supabase not initialized');
		return;
	}

	syncStatus.set('syncing');

	try {
		for (const table of SYNC_TABLES) {
			// Get latest timestamp from local
			const latest = await query<any>(
				`SELECT MAX(updated_at) as last_updated FROM ${table}`
			);
			const lastUpdated = latest[0]?.last_updated || '1970-01-01T00:00:00Z';

			// Fetch new/updated records from server
			const { data, error } = await supabase
				.from(table)
				.select('*')
				.gt('updated_at', lastUpdated);

			if (error) {
				console.error(`Error pulling ${table}:`, error);
				continue;
			}

			if (data && data.length > 0) {
				// Upsert into local database
				for (const record of data) {
					// Convert record to SQL insert/update
					// This is simplified - production would need proper schema mapping
					const keys = Object.keys(record);
					const values = Object.values(record);
					const placeholders = keys.map(() => '?').join(', ');

					await execute(
						`INSERT OR REPLACE INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`,
						values
					);
				}

				console.log(`Pulled ${data.length} records from ${table}`);
			}
		}

		syncStatus.set('idle');
		lastSyncTime.set(getCurrentTimestamp());
	} catch (error) {
		console.error('Pull failed:', error);
		syncStatus.set('error');
	}
}

/**
 * Start automatic sync interval
 */
export function startAutoSync(): void {
	const config = get(syncConfig);

	if (!config?.sync_enabled || config.sync_mode !== 'scheduled' || !config.sync_interval) {
		return;
	}

	// Convert minutes to milliseconds
	const interval = config.sync_interval * 60 * 1000;

	setInterval(() => {
		performSync();
	}, interval);

	console.log(`Auto-sync started: every ${config.sync_interval} minutes`);
}

/**
 * Handle conflict resolution
 */
export async function resolveConflict(
	syncLogId: string,
	resolution: 'use_local' | 'use_server' | 'merge'
): Promise<void> {
	const logs = await query<SyncLog>('SELECT * FROM sync_logs WHERE id = ?', [syncLogId]);
	if (logs.length === 0) return;

	const log = logs[0];

	switch (resolution) {
		case 'use_local':
			// Force push local version
			await syncEntity(log);
			break;
		case 'use_server':
			// Mark as resolved and skip
			await execute(
				`UPDATE sync_logs SET sync_status = ?, conflict_resolution = ? WHERE id = ?`,
				['synced', 'server_version_used', syncLogId]
			);
			break;
		case 'merge':
			// Custom merge logic - would need implementation per entity type
			console.log('Merge not yet implemented');
			break;
	}
}

/**
 * Get sync statistics
 */
export async function getSyncStats(): Promise<{
	pending: number;
	synced: number;
	failed: number;
	conflicts: number;
}> {
	const stats = await query<any>(
		`SELECT
			sync_status,
			COUNT(*) as count
		FROM sync_logs
		GROUP BY sync_status`
	);

	const result = {
		pending: 0,
		synced: 0,
		failed: 0,
		conflicts: 0
	};

	for (const stat of stats) {
		switch (stat.sync_status) {
			case 'pending':
				result.pending = stat.count;
				break;
			case 'synced':
				result.synced = stat.count;
				break;
			case 'failed':
				result.failed = stat.count;
				break;
			case 'conflict':
				result.conflicts = stat.count;
				break;
		}
	}

	return result;
}
