<script lang="ts">
	import { goto } from '$app/navigation';
	import { login, isAuthenticated } from '$lib/services/auth.service';
	import { onMount } from 'svelte';

	let username = '';
	let password = '';
	let error = '';
	let loading = false;

	onMount(() => {
		// Check if already authenticated
		if ($isAuthenticated) {
			goto('/dashboard');
		}
	});

	async function handleLogin() {
		error = '';
		loading = true;

		try {
			await login(username, password);
			goto('/dashboard');
		} catch (err: any) {
			error = err.message || 'Login failed';
		} finally {
			loading = false;
		}
	}
</script>

<div class="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 to-blue-700">
	<div class="card max-w-md w-full p-8">
		<div class="text-center mb-8">
			<h1 class="text-3xl font-bold text-gray-900 mb-2">Emergency Services</h1>
			<p class="text-gray-600">Management System</p>
		</div>

		<form on:submit|preventDefault={handleLogin} class="space-y-4">
			<div>
				<label for="username" class="label">Username</label>
				<input
					id="username"
					type="text"
					bind:value={username}
					class="input-field"
					placeholder="Enter username"
					required
					disabled={loading}
				/>
			</div>

			<div>
				<label for="password" class="label">Password</label>
				<input
					id="password"
					type="password"
					bind:value={password}
					class="input-field"
					placeholder="Enter password"
					required
					disabled={loading}
				/>
			</div>

			{#if error}
				<div class="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
					{error}
				</div>
			{/if}

			<button type="submit" class="btn-primary w-full" disabled={loading}>
				{loading ? 'Logging in...' : 'Login'}
			</button>
		</form>

		<div class="mt-6 text-center text-sm text-gray-600">
			<p>Default credentials:</p>
			<p>Username: <code class="bg-gray-100 px-2 py-1 rounded">admin</code></p>
			<p>Password: <code class="bg-gray-100 px-2 py-1 rounded">admin123</code></p>
		</div>

		<div class="mt-8 text-center text-xs text-gray-500">
			<p>© 2025 Emergency Services Management System</p>
			<p>Version 1.0.0 - Offline Capable</p>
		</div>
	</div>
</div>
