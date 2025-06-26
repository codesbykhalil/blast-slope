import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tsconfigPaths from "vite-tsconfig-paths"

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  css: {
    postcss: {
      plugins: [
        require('tailwindcss'),
        require('autoprefixer'),
      ],
    },
  },
  server: {
    proxy: {
      '/chat': {
        target: 'http://212.64.29.33:1126',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/chat/, '')
      },
      '/generate_holes': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true
      }
    }
  }
})
