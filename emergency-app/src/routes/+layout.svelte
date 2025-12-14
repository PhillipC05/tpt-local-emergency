<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { initDatabase } from '$lib/db/database';

	let { children } = $props();

	onMount(async () => {
		try {
			await initDatabase();
			console.log('Database initialized successfully');
		} catch (error) {
			console.error('Failed to initialize database:', error);
		}
	});
</script>

<svelte:head>
	<title>Emergency Services Management System</title>
	<meta name="description" content="Comprehensive Emergency Services Management" />
</svelte:head>

{@render children()}
