import { defineConfig } from 'vite';

// Toppnivå-await (Rapier laddas innan spelet startar) kräver es2022.
// base './' gör att bygget fungerar i en undermapp (t.ex. hemsida/toytorque/) och i Mac-appen.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // Fysikmotorn och 3D-biblioteket får egna filer. De ändras bara när biblioteken byts, så en
    // spelare som kommer tillbaka efter en uppdatering laddar bara om spelets egen kod (en fjärdedel).
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@dimforge/')) return 'rapier';
          if (id.includes('node_modules/three/')) return 'three';
        },
      },
    },
    chunkSizeWarningLimit: 2200, // Rapier är 2 MB i en fil (wasm som text) och går inte att dela
  },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
});
