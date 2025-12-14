<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import {
		currentUser,
		isAuthenticated,
		logout,
		hasPermission
	} from '$lib/services/auth.service';
	import {
		Phone,
		Radio,
		Map,
		Shield,
		Flame,
		Ambulance,
		Mountain,
		AlertTriangle,
		FileText,
		Share2,
		Settings,
		LogOut,
		Menu
	} from 'lucide-svelte';

	let { children } = $props();
	let sidebarOpen = $state(true);

	onMount(() => {
		if (!$isAuthenticated) {
			goto('/');
		}
	});

	async function handleLogout() {
		await logout();
		goto('/');
	}

	const menuItems = [
		{ path: '/dashboard', label: 'Dashboard', icon: Menu, permission: null },
		{ path: '/dashboard/calls', label: 'Call Center', icon: Phone, permission: 'calls' },
		{ path: '/dashboard/dispatch', label: 'CAD / Dispatch', icon: Radio, permission: 'incidents' },
		{ path: '/dashboard/map', label: 'Live Map', icon: Map, permission: 'incidents' },
		{ path: '/dashboard/police', label: 'Police', icon: Shield, permission: 'police' },
		{ path: '/dashboard/fire', label: 'Fire', icon: Flame, permission: 'fire' },
		{ path: '/dashboard/ems', label: 'EMS', icon: Ambulance, permission: 'ems' },
		{ path: '/dashboard/sar', label: 'Search & Rescue', icon: Mountain, permission: 'sar' },
		{
			path: '/dashboard/civildefense',
			label: 'Civil Defense',
			icon: AlertTriangle,
			permission: 'civil_defense'
		},
		{ path: '/dashboard/reports', label: 'Reports', icon: FileText, permission: null },
		{ path: '/dashboard/sharing', label: 'Inter-Agency', icon: Share2, permission: null },
		{ path: '/dashboard/settings', label: 'Settings', icon: Settings, permission: null }
	];

	function isActive(itemPath: string): boolean {
		return $page.url.pathname === itemPath || $page.url.pathname.startsWith(itemPath + '/');
	}

	function canAccess(permission: string | null): boolean {
		if (!permission) return true;
		return $currentUser?.role === 'admin' || hasPermission(permission, 'read');
	}
</script>

{#if $isAuthenticated}
	<div class="flex h-screen bg-gray-100">
		<!-- Sidebar -->
		<aside
			class="bg-gray-900 text-white transition-all duration-300"
			class:w-64={sidebarOpen}
			class:w-20={!sidebarOpen}
		>
			<div class="p-4 flex items-center justify-between">
				{#if sidebarOpen}
					<h2 class="text-xl font-bold">Emergency Services</h2>
				{/if}
				<button
					on:click={() => (sidebarOpen = !sidebarOpen)}
					class="p-2 rounded hover:bg-gray-800"
				>
					<Menu class="w-6 h-6" />
				</button>
			</div>

			<nav class="mt-8">
				{#each menuItems as item}
					{#if canAccess(item.permission)}
						<a
							href={item.path}
							class="flex items-center px-4 py-3 hover:bg-gray-800 transition-colors"
							class:bg-blue-600={isActive(item.path)}
						>
							<svelte:component this={item.icon} class="w-5 h-5" />
							{#if sidebarOpen}
								<span class="ml-3">{item.label}</span>
							{/if}
						</a>
					{/if}
				{/each}
			</nav>

			<div class="absolute bottom-0 w-full p-4 border-t border-gray-800">
				<button
					on:click={handleLogout}
					class="flex items-center w-full px-4 py-3 hover:bg-gray-800 rounded transition-colors"
				>
					<LogOut class="w-5 h-5" />
					{#if sidebarOpen}
						<span class="ml-3">Logout</span>
					{/if}
				</button>
			</div>
		</aside>

		<!-- Main Content -->
		<div class="flex-1 flex flex-col overflow-hidden">
			<!-- Header -->
			<header class="bg-white shadow-sm px-6 py-4">
				<div class="flex items-center justify-between">
					<h1 class="text-2xl font-semibold text-gray-800">
						{menuItems.find((item) => isActive(item.path))?.label || 'Dashboard'}
					</h1>
					<div class="flex items-center space-x-4">
						<div class="text-right">
							<p class="text-sm font-medium text-gray-900">
								{$currentUser?.first_name}
								{$currentUser?.last_name}
							</p>
							<p class="text-xs text-gray-600 capitalize">{$currentUser?.role}</p>
						</div>
						<div
							class="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-semibold"
						>
							{$currentUser?.first_name?.charAt(0)}{$currentUser?.last_name?.charAt(0)}
						</div>
					</div>
				</div>
			</header>

			<!-- Page Content -->
			<main class="flex-1 overflow-x-hidden overflow-y-auto bg-gray-100 p-6">
				{@render children()}
			</main>
		</div>
	</div>
{:else}
	<div class="flex items-center justify-center h-screen">
		<p>Loading...</p>
	</div>
{/if}
