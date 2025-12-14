import { writable, get } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp, logAudit } from '$lib/db/database';
import type { User, Permission } from '$lib/db/schema';

// Current user store
export const currentUser = writable<User | null>(null);
export const isAuthenticated = writable<boolean>(false);
export const userPermissions = writable<Permission[]>([]);

/**
 * Hash password (in production, use bcrypt on backend)
 * This is a simplified version for demo
 */
async function hashPassword(password: string): Promise<string> {
	// In production, this should be done on a secure backend
	// For now, we'll use a simple hash
	const encoder = new TextEncoder();
	const data = encoder.encode(password);
	const hash = await crypto.subtle.digest('SHA-256', data);
	return Array.from(new Uint8Array(hash))
		.map(b => b.toString(16).padStart(2, '0'))
		.join('');
}

/**
 * Login user
 */
export async function login(username: string, password: string): Promise<User | null> {
	try {
		const passwordHash = await hashPassword(password);

		const users = await query<User>(
			'SELECT * FROM users WHERE username = ? AND password_hash = ? AND status = ?',
			[username, passwordHash, 'active']
		);

		if (users.length === 0) {
			throw new Error('Invalid username or password');
		}

		const user = users[0];

		// Load user permissions
		const permissions = await query<Permission>(
			'SELECT * FROM permissions WHERE role = ? OR role = ?',
			[user.role, 'all']
		);

		currentUser.set(user);
		isAuthenticated.set(true);
		userPermissions.set(permissions);

		await logAudit(user.id, 'login', 'user', user.id);

		return user;
	} catch (error) {
		console.error('Login failed:', error);
		throw error;
	}
}

/**
 * Logout user
 */
export async function logout(): Promise<void> {
	const user = get(currentUser);
	if (user) {
		await logAudit(user.id, 'logout', 'user', user.id);
	}

	currentUser.set(null);
	isAuthenticated.set(false);
	userPermissions.set([]);
}

/**
 * Register new user
 */
export async function registerUser(userData: {
	username: string;
	email: string;
	password: string;
	first_name: string;
	last_name: string;
	badge_number?: string;
	role: User['role'];
	agency_id: string;
}): Promise<User> {
	const user = get(currentUser);
	if (!user || !hasPermission('users', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const passwordHash = await hashPassword(userData.password);

	await execute(
		`INSERT INTO users (id, username, email, password_hash, first_name, last_name, badge_number, role, agency_id, status, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			userData.username,
			userData.email,
			passwordHash,
			userData.first_name,
			userData.last_name,
			userData.badge_number || null,
			userData.role,
			userData.agency_id,
			'active',
			getCurrentTimestamp(),
			getCurrentTimestamp()
		]
	);

	const newUser: User = {
		id,
		username: userData.username,
		email: userData.email,
		password_hash: passwordHash,
		first_name: userData.first_name,
		last_name: userData.last_name,
		badge_number: userData.badge_number,
		role: userData.role,
		agency_id: userData.agency_id,
		status: 'active',
		created_at: getCurrentTimestamp(),
		updated_at: getCurrentTimestamp()
	};

	await logAudit(user.id, 'create', 'user', id, null, newUser);

	return newUser;
}

/**
 * Update user
 */
export async function updateUser(userId: string, updates: Partial<User>): Promise<void> {
	const user = get(currentUser);
	if (!user || (!hasPermission('users', 'write') && user.id !== userId)) {
		throw new Error('Unauthorized');
	}

	const oldUser = await query<User>('SELECT * FROM users WHERE id = ?', [userId]);

	await execute(
		`UPDATE users SET
			email = ?,
			first_name = ?,
			last_name = ?,
			badge_number = ?,
			updated_at = ?
		WHERE id = ?`,
		[
			updates.email || oldUser[0].email,
			updates.first_name || oldUser[0].first_name,
			updates.last_name || oldUser[0].last_name,
			updates.badge_number || oldUser[0].badge_number,
			getCurrentTimestamp(),
			userId
		]
	);

	await logAudit(user.id, 'update', 'user', userId, oldUser[0], updates);
}

/**
 * Get all users
 */
export async function getUsers(agencyId?: string): Promise<User[]> {
	if (!hasPermission('users', 'read')) {
		throw new Error('Unauthorized');
	}

	if (agencyId) {
		return await query<User>('SELECT * FROM users WHERE agency_id = ?', [agencyId]);
	}

	return await query<User>('SELECT * FROM users');
}

/**
 * Get user by ID
 */
export async function getUserById(userId: string): Promise<User | null> {
	const users = await query<User>('SELECT * FROM users WHERE id = ?', [userId]);
	return users.length > 0 ? users[0] : null;
}

/**
 * Check if current user has permission
 */
export function hasPermission(module: string, action: 'read' | 'write' | 'delete' | 'admin'): boolean {
	const user = get(currentUser);
	if (!user) return false;

	// Admin role has all permissions
	if (user.role === 'admin') return true;

	const permissions = get(userPermissions);

	// Check for specific module permission
	const modulePermission = permissions.find(p => p.module === module || p.module === 'all');
	if (!modulePermission) return false;

	switch (action) {
		case 'read':
			return modulePermission.can_read;
		case 'write':
			return modulePermission.can_write;
		case 'delete':
			return modulePermission.can_delete;
		case 'admin':
			return modulePermission.can_admin;
		default:
			return false;
	}
}

/**
 * Get current user
 */
export function getCurrentUser(): User | null {
	return get(currentUser);
}

/**
 * Check if user is authenticated
 */
export function checkAuth(): boolean {
	return get(isAuthenticated);
}
