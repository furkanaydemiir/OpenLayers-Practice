import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // OpenLayers'ın ön-paketleme sırasında parçalanmasını devre dışı bırakır
    exclude: ['ol']
  }
})