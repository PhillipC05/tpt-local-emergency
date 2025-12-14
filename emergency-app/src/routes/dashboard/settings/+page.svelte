<script lang="ts">
	import { onMount } from 'svelte';
	import { syncConfig, updateSyncConfig } from '$lib/db/database';
	import { performSync, pullFromServer, getSyncStats, syncStatus } from '$lib/services/sync.service';
	import { Save, RefreshCw, Download, Database, Cloud } from 'lucide-svelte';

	let config = $state({
		sync_enabled: false,
		sync_mode: 'manual' as 'realtime' | 'scheduled' | 'manual',
		sync_interval: 30,
		backend_type: 'supabase' as 'supabase' | 'digitalocean' | 'railway' | 'custom' | undefined,
		backend_url: '',
		backend_key: ''
	});

	let stats = $state({
		pending: 0,
		synced: 0,
		failed: 0,
		conflicts: 0
	});

	let saving = $state(false);
	let syncing = $state(false);
	let message = $state('');

	onMount(async () => {
		if ($syncConfig) {
			config = {
				sync_enabled: $syncConfig.sync_enabled || false,
				sync_mode: $syncConfig.sync_mode,
				sync_interval: $syncConfig.sync_interval || 30,
				backend_type: $syncConfig.backend_type,
				backend_url: $syncConfig.backend_url || '',
				backend_key: $syncConfig.backend_key || ''
			};
		}

		stats = await getSyncStats();
	});

	async function saveSettings() {
		saving = true;
		message = '';

		try {
			await updateSyncConfig(config);
			message = 'Settings saved successfully!';
		} catch (error: any) {
			message = 'Error saving settings: ' + error.message;
		} finally {
			saving = false;
		}
	}

	async function handleSync() {
		syncing = true;
		message = '';

		try {
			const result = await performSync();
			message = `Sync completed! ${result.success} successful, ${result.failed} failed`;
			stats = await getSyncStats();
		} catch (error: any) {
			message = 'Sync failed: ' + error.message;
		} finally {
			syncing = false;
		}
	}

	async function handlePull() {
		syncing = true;
		message = '';

		try {
			await pullFromServer();
			message = 'Data pulled from server successfully!';
			stats = await getSyncStats();
		} catch (error: any) {
			message = 'Pull failed: ' + error.message;
		} finally {
			syncing = false;
		}
	}
</script>

<div class="space-y-6 max-w-4xl">
	<!-- Sync Configuration -->
	<div class="card">
		<div class="flex items-center mb-6">
			<Cloud class="w-6 h-6 mr-2 text-blue-600" />
			<h2 class="text-xl font-bold">Sync Configuration</h2>
		</div>

		<div class="space-y-4">
			<!-- Enable Sync -->
			<div class="flex items-center space-x-3">
				<input
					type="checkbox"
					id="sync_enabled"
					bind:checked={config.sync_enabled}
					class="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
				/>
				<label for="sync_enabled" class="font-medium">Enable Cloud Sync</label>
			</div>

			{#if config.sync_enabled}
				<!-- Sync Mode -->
				<div>
					<label class="label">Sync Mode</label>
					<select bind:value={config.sync_mode} class="input-field">
						<option value="manual">Manual</option>
						<option value="scheduled">Scheduled</option>
						<option value="realtime">Real-time (Advanced)</option>
					</select>
				</div>

				{#if config.sync_mode === 'scheduled'}
					<!-- Sync Interval -->
					<div>
						<label class="label">Sync Interval (minutes)</label>
						<input type="number" bind:value={config.sync_interval} class="input-field" min="1" />
					</div>
				{/if}

				<!-- Backend Type -->
				<div>
					<label class="label">Backend Provider</label>
					<select bind:value={config.backend_type} class="input-field">
						<option value="supabase">Supabase</option>
						<option value="digitalocean">Digital Ocean</option>
						<option value="railway">Railway</option>
						<option value="custom">Custom</option>
					</select>
				</div>

				<!-- Backend URL -->
				<div>
					<label class="label">Backend URL</label>
					<input
						type="url"
						bind:value={config.backend_url}
						class="input-field"
						placeholder="https://your-project.supabase.co"
					/>
				</div>

				<!-- Backend Key -->
				<div>
					<label class="label">API Key / Token</label>
					<input
						type="password"
						bind:value={config.backend_key}
						class="input-field"
						placeholder="Your API key or token"
					/>
					<p class="text-xs text-gray-500 mt-1">This will be stored securely in local database</p>
				</div>
			{/if}
		</div>

		<div class="mt-6 flex space-x-4">
			<button
				on:click={saveSettings}
				disabled={saving}
				class="btn-primary flex items-center"
			>
				<Save class="w-4 h-4 mr-2" />
				{saving ? 'Saving...' : 'Save Settings'}
			</button>

			{#if config.sync_enabled}
				<button
					on:click={handleSync}
					disabled={syncing || $syncStatus === 'syncing'}
					class="btn-secondary flex items-center"
				>
					<RefreshCw class="w-4 h-4 mr-2" class:animate-spin={syncing} />
					Push to Server
				</button>

				<button
					on:click={handlePull}
					disabled={syncing || $syncStatus === 'syncing'}
					class="btn-secondary flex items-center"
				>
					<Download class="w-4 h-4 mr-2" />
					Pull from Server
				</button>
			{/if}
		</div>

		{#if message}
			<div
				class="mt-4 p-3 rounded"
				class:bg-green-100={message.includes('successfully')}
				class:text-green-800={message.includes('successfully')}
				class:bg-red-100={message.includes('Error') || message.includes('failed')}
				class:text-red-800={message.includes('Error') || message.includes('failed')}
			>
				{message}
			</div>
		{/if}
	</div>

	<!-- Sync Statistics -->
	<div class="card">
		<div class="flex items-center mb-6">
			<Database class="w-6 h-6 mr-2 text-blue-600" />
			<h2 class="text-xl font-bold">Sync Statistics</h2>
		</div>

		<div class="grid grid-cols-2 md:grid-cols-4 gap-4">
			<div class="p-4 bg-blue-50 rounded-lg">
				<p class="text-sm text-gray-600">Pending</p>
				<p class="text-2xl font-bold text-blue-600">{stats.pending}</p>
			</div>

			<div class="p-4 bg-green-50 rounded-lg">
				<p class="text-sm text-gray-600">Synced</p>
				<p class="text-2xl font-bold text-green-600">{stats.synced}</p>
			</div>

			<div class="p-4 bg-red-50 rounded-lg">
				<p class="text-sm text-gray-600">Failed</p>
				<p class="text-2xl font-bold text-red-600">{stats.failed}</p>
			</div>

			<div class="p-4 bg-amber-50 rounded-lg">
				<p class="text-sm text-gray-600">Conflicts</p>
				<p class="text-2xl font-bold text-amber-600">{stats.conflicts}</p>
			</div>
		</div>
	</div>

	<!-- System Information -->
	<div class="card">
		<h2 class="text-xl font-bold mb-6">System Information</h2>

		<div class="space-y-2">
			<div class="flex justify-between py-2 border-b">
				<span class="text-gray-600">Application Version</span>
				<span class="font-medium">1.0.0</span>
			</div>

			<div class="flex justify-between py-2 border-b">
				<span class="text-gray-600">Database Type</span>
				<span class="font-medium">SQLite (Local)</span>
			</div>

			<div class="flex justify-between py-2 border-b">
				<span class="text-gray-600">Offline Mode</span>
				<span class="font-medium text-green-600">Enabled</span>
			</div>

			<div class="flex justify-between py-2 border-b">
				<span class="text-gray-600">Platform</span>
				<span class="font-medium">Tauri Desktop</span>
			</div>

			<div class="flex justify-between py-2">
				<span class="text-gray-600">Last Sync</span>
				<span class="font-medium">{$syncConfig?.last_sync || 'Never'}</span>
			</div>
		</div>
	</div>

	<!-- About -->
	<div class="card">
		<h2 class="text-xl font-bold mb-4">About</h2>
		<p class="text-gray-600 mb-4">
			Emergency Services Management System - A comprehensive, offline-first solution for managing
			emergency services operations including call centers, dispatch, police, fire, EMS, search &
			rescue, and civil defense.
		</p>
		<p class="text-sm text-gray-500">
			Built with Tauri, SvelteKit, SQLite, and modern web technologies.
		</p>
	</div>
</div>
