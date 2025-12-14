/** @type {import('tailwindcss').Config} */
export default {
	content: ['./src/**/*.{html,js,svelte,ts}'],
	theme: {
		extend: {
			colors: {
				emergency: {
					red: '#DC2626',
					blue: '#2563EB',
					amber: '#F59E0B',
					green: '#16A34A'
				}
			}
		}
	},
	plugins: []
};
