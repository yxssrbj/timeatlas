import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { LIVE_VOICE, VOICE } from './src/narration.ts'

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

/** The war replay's narrator, spoken live by Kokoro on this machine, so development needs
 *  no recordings: GET /__voice?text=… answers with a WAV. A deployed site has no server and
 *  plays the recordings from npm run narration instead. Dev only.
 *  shortcut: kokoro-js is installed with npm i --no-save kokoro-js (~400 MB), so a plain
 *  npm install drops it; without it the page falls back to the browser's voice. */
const liveVoice: PluginOption = {
  name: 'timeatlas-live-voice',
  apply: 'serve',
  configureServer(server) {
    let tts: Promise<any> | undefined
    // One line at a time, in the order asked, so the line wanted first is ready first.
    let queue: Promise<unknown> = Promise.resolve()
    const spoken = new Map<string, Promise<Buffer>>()
    const say = (text: string) => {
      let wav = spoken.get(text)
      if (!wav) {
        // Named through a variable so type-checking passes on a clone without kokoro-js.
        const kokoro = 'kokoro-js'
        tts ??= import(kokoro).then(({ KokoroTTS }) =>
          KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }),
        )
        wav = (queue = queue.then(async () => {
          const audio = await (await tts!).generate(text, { voice: VOICE })
          return Buffer.from(audio.toWav())
        })) as Promise<Buffer>
        spoken.set(text, wav)
        wav.catch(() => spoken.delete(text))
      }
      return wav
    }
    server.middlewares.use(LIVE_VOICE, (req, res) => {
      const text = new URL(req.url ?? '', 'http://x').searchParams.get('text')?.slice(0, 2000)
      if (!text) return void ((res.statusCode = 400), res.end())
      say(text).then(
        (wav) => {
          res.setHeader('Content-Type', 'audio/wav')
          res.end(wav)
        },
        (err) => {
          server.config.logger.warn(`live voice unavailable (npm i --no-save kokoro-js): ${err.message ?? err}`)
          res.statusCode = 503
          res.end()
        },
      )
    })
  },
}

/** Vercel's visitor counter. Vercel serves the script itself, so a build made anywhere else
 *  leaves it out rather than asking for a file that isn't there. */
const visitorCount: PluginOption = {
  name: 'timeatlas-visitor-count',
  apply: 'build',
  transformIndexHtml: () =>
    process.env.VERCEL ? [{ tag: 'script', attrs: { defer: true, src: '/_vercel/insights/script.js' }, injectTo: 'head' }] : [],
}

export default defineConfig({ plugins: [react(), reloadOnData, liveVoice, visitorCount] })
