import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

/** Code hot-reloads on its own, but the map's data sits in public/, which Vite does not
 *  watch: rebuilding borders, conflicts or the realm crosswalk changed nothing on screen
 *  until you reloaded by hand. The page is fetched once and cached in module state, so a
 *  full reload is the honest answer here rather than a patch-in. Dev only. */
const reloadOnData: PluginOption = {
  name: 'timeatlas-reload-on-data',
  apply: 'serve',
  configureServer(server) {
    const dir = resolve(server.config.publicDir)
    server.watcher.add(dir)
    const reload = (file: string) => {
      if (!file.startsWith(dir)) return
      server.config.logger.info(`data changed: ${file.slice(dir.length + 1)} — reloading`)
      server.hot.send({ type: 'full-reload' })
    }
    server.watcher.on('change', reload)
    server.watcher.on('add', reload)
  },
}

export default defineConfig({ plugins: [react(), reloadOnData] })
