import { loadGains, loadSnapshot } from './borders.ts'
import { drawSurvey } from './survey.ts'

self.onmessage = ({ data: year }: MessageEvent<number>) => {
  Promise.all([loadSnapshot(year), loadGains(year)])
    .then(([features, gains]) => self.postMessage({ year, survey: { year, features, gains, drawn: drawSurvey(features, gains) } }))
    .catch((e: unknown) => self.postMessage({ year, error: e instanceof Error ? e.message : String(e) }))
}
