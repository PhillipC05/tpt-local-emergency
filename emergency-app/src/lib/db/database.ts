import Database from '@tauri-apps/plugin-sql';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { writable, get } from 'svelte/store';
import type { SyncConfig } from './schema';

export type DatabaseBackend = 'sqlite' | 'supabase' | 'postgres';

// Store for database connection
export const db = writable<Database | null>(null);
export const supabaseClient = writable<SupabaseClient | null>(null);
export const currentBackend = writable<DatabaseBackend>('sqlite');
export const syncConfig = writable<SyncConfig | null>(null);

/**
 * Initialize SQLite database
 */
export async function initSQLite(): Promise<Database> {
	try {
		const database = await Database.load('sqlite:emergency.db');

		// Read and execute initialization SQL
		const initSQL = await fetch('/db/init.sql').then(r => r.text());
		const statements = initSQL.split(';').filter(s => s.trim());

		for (const statement of statements) {
			if (statement.trim()) {
				await database.execute(statement);
			}
		}

		db.set(database);
		currentBackend.set('sqlite');
		console.log('SQLite database initialized');
		return database;
	} catch (error) {
		console.error('Failed to initialize SQLite:', error);
		throw error;
	}
}

/**
 * Initialize Supabase connection
 */
export async function initSupabase(url: string, key: string): Promise<SupabaseClient> {
	try {
		const client = createClient(url, key);
		supabaseClient.set(client);
		currentBackend.set('supabase');
		console.log('Supabase client initialized');
		return client;
	} catch (error) {
		console.error('Failed to initialize Supabase:', error);
		throw error;
	}
}

/**
 * Get current database connection
 */
export function getDatabase(): Database | null {
	return get(db);
}

/**
 * Get Supabase client
 */
export function getSupabase(): SupabaseClient | null {
	return get(supabaseClient);
}

/**
 * Execute SQL query on current backend
 */
export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
	const backend = get(currentBackend);

	if (backend === 'sqlite') {
		const database = getDatabase();
		if (!database) throw new Error('SQLite not initialized');
		return await database.select<T>(sql, params);
	} else if (backend === 'supabase') {
		// For Supabase, we'll use the ORM methods instead of raw SQL
		// This is handled in specific service methods
		throw new Error('Use service methods for Supabase queries');
	}

	return [];
}

/**
 * Execute SQL mutation on current backend
 */
export async function execute(sql: string, params: any[] = []): Promise<void> {
	const backend = get(currentBackend);

	if (backend === 'sqlite') {
		const database = getDatabase();
		if (!database) throw new Error('SQLite not initialized');
		await database.execute(sql, params);
	} else if (backend === 'supabase') {
		throw new Error('Use service methods for Supabase mutations');
	}
}

/**
 * Load sync configuration
 */
export async function loadSyncConfig(): Promise<SyncConfig | null> {
	try {
		const config = await query<SyncConfig>(
			'SELECT * FROM sync_config WHERE id = ?',
			['default-sync']
		);

		if (config.length > 0) {
			syncConfig.set(config[0]);
			return config[0];
		}
		return null;
	} catch (error) {
		console.error('Failed to load sync config:', error);
		return null;
	}
}

/**
 * Update sync configuration
 */
export async function updateSyncConfig(config: Partial<SyncConfig>): Promise<void> {
	const current = get(syncConfig);
	const updated = { ...current, ...config };

	await execute(
		`UPDATE sync_config SET
			sync_enabled = ?,
			sync_mode = ?,
			sync_interval = ?,
			backend_type = ?,
			backend_url = ?,
			backend_key = ?
		WHERE id = ?`,
		[
			updated.sync_enabled ? 1 : 0,
			updated.sync_mode,
			updated.sync_interval,
			updated.backend_type,
			updated.backend_url,
			updated.backend_key,
			'default-sync'
		]
	);

	syncConfig.set(updated as SyncConfig);
}

/**
 * Generate UUID v4
 */
export function generateId(): string {
	return crypto.randomUUID();
}

/**
 * Get current timestamp in ISO format
 */
export function getCurrentTimestamp(): string {
	return new Date().toISOString();
}

/**
 * Log audit entry
 */
export async function logAudit(
	userId: string,
	action: string,
	entityType: string,
	entityId: string,
	oldValues?: any,
	newValues?: any
): Promise<void> {
	await execute(
		`INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, old_values, new_values, timestamp)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			generateId(),
			userId,
			action,
			entityType,
			entityId,
			oldValues ? JSON.stringify(oldValues) : null,
			newValues ? JSON.stringify(newValues) : null,
			getCurrentTimestamp()
		]
	);
}

/**
 * Initialize the database system
 */
export async function initDatabase(): Promise<void> {
	// Always initialize SQLite for offline-first
	await initSQLite();

	// Load sync configuration
	const config = await loadSyncConfig();

	// If sync is enabled and configured, initialize remote backend
	if (config?.sync_enabled && config.backend_type === 'supabase' && config.backend_url && config.backend_key) {
		try {
			await initSupabase(config.backend_url, config.backend_key);
		} catch (error) {
			console.error('Failed to initialize remote backend, continuing with local only:', error);
		}
	}
}
