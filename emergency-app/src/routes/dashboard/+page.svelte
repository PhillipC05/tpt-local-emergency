<script lang="ts">
	import { onMount } from 'svelte';
	import { currentUser } from '$lib/services/auth.service';
	import { activeCalls } from '$lib/services/call.service';
	import { activeIncidents } from '$lib/services/incident.service';
	import { Phone, Radio, AlertCircle, CheckCircle, Clock } from 'lucide-svelte';

	let stats = $state({
		activeCalls: 0,
		activeIncidents: 0,
		dispatchedUnits: 0,
		resolvedToday: 0
	});

	onMount(() => {
		stats.activeCalls = $activeCalls.length;
		stats.activeIncidents = $activeIncidents.length;
	});
</script>

<div class="space-y-6">
	<!-- Welcome -->
	<div class="card">
		<h2 class="text-2xl font-bold mb-2">
			Welcome, {$currentUser?.first_name}!
		</h2>
		<p class="text-gray-600">Emergency Services Management System - Dashboard Overview</p>
	</div>

	<!-- Stats Cards -->
	<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
		<div class="card bg-blue-50 border-l-4 border-blue-500">
			<div class="flex items-center justify-between">
				<div>
					<p class="text-sm text-gray-600">Active Calls</p>
					<p class="text-3xl font-bold text-blue-600">{stats.activeCalls}</p>
				</div>
				<Phone class="w-12 h-12 text-blue-500" />
			</div>
		</div>

		<div class="card bg-red-50 border-l-4 border-red-500">
			<div class="flex items-center justify-between">
				<div>
					<p class="text-sm text-gray-600">Active Incidents</p>
					<p class="text-3xl font-bold text-red-600">{stats.activeIncidents}</p>
				</div>
				<AlertCircle class="w-12 h-12 text-red-500" />
			</div>
		</div>

		<div class="card bg-amber-50 border-l-4 border-amber-500">
			<div class="flex items-center justify-between">
				<div>
					<p class="text-sm text-gray-600">Dispatched Units</p>
					<p class="text-3xl font-bold text-amber-600">{stats.dispatchedUnits}</p>
				</div>
				<Radio class="w-12 h-12 text-amber-500" />
			</div>
		</div>

		<div class="card bg-green-50 border-l-4 border-green-500">
			<div class="flex items-center justify-between">
				<div>
					<p class="text-sm text-gray-600">Resolved Today</p>
					<p class="text-3xl font-bold text-green-600">{stats.resolvedToday}</p>
				</div>
				<CheckCircle class="w-12 h-12 text-green-500" />
			</div>
		</div>
	</div>

	<!-- Quick Actions -->
	<div class="card">
		<h3 class="text-lg font-semibold mb-4">Quick Actions</h3>
		<div class="grid grid-cols-2 md:grid-cols-4 gap-4">
			<a href="/dashboard/calls" class="btn-primary text-center">New Call</a>
			<a href="/dashboard/dispatch" class="btn-primary text-center">Create Incident</a>
			<a href="/dashboard/map" class="btn-secondary text-center">View Map</a>
			<a href="/dashboard/reports" class="btn-secondary text-center">Generate Report</a>
		</div>
	</div>

	<!-- Recent Activity -->
	<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
		<div class="card">
			<h3 class="text-lg font-semibold mb-4 flex items-center">
				<Clock class="w-5 h-5 mr-2" />
				Recent Calls
			</h3>
			{#if $activeCalls.length > 0}
				<div class="space-y-2">
					{#each $activeCalls.slice(0, 5) as call}
						<div class="p-3 bg-gray-50 rounded border-l-4 border-blue-500">
							<div class="flex justify-between items-start">
								<div>
									<p class="font-medium">{call.call_number}</p>
									<p class="text-sm text-gray-600">{call.nature}</p>
									<p class="text-xs text-gray-500">{call.caller_phone}</p>
								</div>
								<span
									class="px-2 py-1 text-xs rounded"
									class:bg-red-100={call.priority <= 2}
									class:text-red-800={call.priority <= 2}
									class:bg-amber-100={call.priority === 3}
									class:text-amber-800={call.priority === 3}
									class:bg-blue-100={call.priority >= 4}
									class:text-blue-800={call.priority >= 4}
								>
									P{call.priority}
								</span>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<p class="text-gray-500 text-center py-8">No active calls</p>
			{/if}
		</div>

		<div class="card">
			<h3 class="text-lg font-semibold mb-4 flex items-center">
				<AlertCircle class="w-5 h-5 mr-2" />
				Active Incidents
			</h3>
			{#if $activeIncidents.length > 0}
				<div class="space-y-2">
					{#each $activeIncidents.slice(0, 5) as incident}
						<div class="p-3 bg-gray-50 rounded border-l-4 border-red-500">
							<div class="flex justify-between items-start">
								<div>
									<p class="font-medium">{incident.incident_number}</p>
									<p class="text-sm text-gray-600">{incident.description}</p>
									<p class="text-xs text-gray-500">{incident.location_address}</p>
								</div>
								<span class="px-2 py-1 text-xs bg-gray-200 rounded capitalize">
									{incident.status}
								</span>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<p class="text-gray-500 text-center py-8">No active incidents</p>
			{/if}
		</div>
	</div>

	<!-- System Status -->
	<div class="card">
		<h3 class="text-lg font-semibold mb-4">System Status</h3>
		<div class="grid grid-cols-2 md:grid-cols-4 gap-4">
			<div class="flex items-center">
				<div class="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
				<span class="text-sm">Database: Online</span>
			</div>
			<div class="flex items-center">
				<div class="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
				<span class="text-sm">Local Storage: Active</span>
			</div>
			<div class="flex items-center">
				<div class="w-3 h-3 bg-gray-400 rounded-full mr-2"></div>
				<span class="text-sm">Cloud Sync: Offline</span>
			</div>
			<div class="flex items-center">
				<div class="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
				<span class="text-sm">VoIP: Ready</span>
			</div>
		</div>
	</div>
</div>
