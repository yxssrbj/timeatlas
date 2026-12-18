// Bends Natural Earth's shaded relief (a plain lon/lat grid, as a 24-bit BMP) into the
// map's Natural Earth projection and writes it as a grey+alpha PNG: black where a slope is
// in shade, white where it catches the light, clear on flat ground and sea.
//   node scripts/build-relief.mjs <relief.bmp> <out.png> [width]
// The page places it over the projected sphere's bounds; projections fitted to any screen
// differ only in scale and offset, so one image fits every size.
import { readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { geoNaturalEarth1, geoPath } from 'd3-geo'

const [input, output, wide = '3072'] = process.argv.slice(2)
if (!input || !output) throw new Error('usage: build-relief.mjs <relief.bmp> <out.png> [width]')

// --- read the BMP: just enough for the uncompressed 24/32-bit files sips writes.
const bmp = readFileSync(input)
if (bmp.toString('latin1', 0, 2) !== 'BM') throw new Error(`${input}: not a BMP`)
const start = bmp.readUInt32LE(10)
const sw = bmp.readInt32LE(18)
const rawH = bmp.readInt32LE(22)
const bpp = bmp.readUInt16LE(28)
if (bpp !== 24 && bpp !== 32) throw new Error(`${input}: ${bpp}-bit BMP, expected 24 or 32`)
const sh = Math.abs(rawH)
const stride = Math.ceil((sw * bpp) / 32) * 4
const grey = (x, y) => bmp[start + (rawH < 0 ? y : sh - 1 - y) * stride + x * (bpp / 8)]

// The commonest grey is flat ground; darker is shade, lighter is lit slope.
const count = new Uint32Array(256)
for (let y = 0; y < sh; y += 7) for (let x = 0; x < sw; x += 7) count[grey(x, y)]++
const flat = count.indexOf(Math.max(...count))

// --- project.
const W = Number(wide)
const projection = geoNaturalEarth1().fitWidth(W, { type: 'Sphere' })
const [[, top], [, bottom]] = geoPath(projection).bounds({ type: 'Sphere' })
projection.translate([projection.translate()[0], projection.translate()[1] - top])
const H = Math.ceil(bottom - top)

const SUB = 2 // samples per pixel side: the source is finer than the output, so average.
const out = Buffer.alloc(W * H * 2)
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    let sum = 0
    let n = 0
    for (let sy = 0; sy < SUB; sy++)
      for (let sx = 0; sx < SUB; sx++) {
        const px = x + (sx + 0.5) / SUB
        const py = y + (sy + 0.5) / SUB
        const p = projection.invert([px, py])
        if (!p || !(Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90)) continue
        // Off the sphere's edge the inverse still answers; the round trip says if it's real.
        const back = projection(p)
        if (!back || Math.abs(back[0] - px) > 0.5 || Math.abs(back[1] - py) > 0.5) continue
        sum += grey(Math.min(sw - 1, ((p[0] + 180) / 360) * sw) | 0, Math.min(sh - 1, ((90 - p[1]) / 180) * sh) | 0)
        n++
      }
    if (!n) continue
    const d = sum / n - flat
    const j = (y * W + x) * 2
    if (d < 0) out[j + 1] = Math.min(255, Math.round((-d / flat) * 255 * 2.6))
    else if (d > 0) (out[j] = 255), (out[j + 1] = Math.min(255, Math.round((d / (255 - flat)) * 255 * 0.9)))
  }

// Self-check: the Himalaya must cast shade, the open Pacific must be clear.
const alphaAt = (lonLat) => {
  const [x, y] = projection(lonLat).map(Math.floor)
  return out[(y * W + x) * 2 + 1]
}
let himalaya = 0
for (let lon = 84; lon <= 90; lon += 0.25) himalaya = Math.max(himalaya, alphaAt([lon, 28]))
if (himalaya < 100 || alphaAt([-150, 0]) !== 0) throw new Error(`relief self-check failed: ${himalaya}, ${alphaAt([-150, 0])}`)

// --- write the PNG: grey+alpha, 8 bits, each row "Sub"-filtered so flat runs compress.
const rows = Buffer.alloc(H * (1 + W * 2))
for (let y = 0; y < H; y++) {
  const o = y * (1 + W * 2)
  rows[o] = 1
  for (let i = 0; i < W * 2; i++) {
    const v = out[y * W * 2 + i]
    rows[o + 1 + i] = (v - (i >= 2 ? out[y * W * 2 + i - 2] : 0)) & 255
  }
}
const chunk = (type, data) => {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length)
  head.write(type, 4, 'latin1')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])))
  return Buffer.concat([head, data, crc])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0)
ihdr.writeUInt32BE(H, 4)
ihdr.set([8, 4, 0, 0, 0], 8)
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(rows, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])
writeFileSync(output, png)
console.log(`relief ${W}×${H}, flat grey ${flat}, ${(png.length / 1e6).toFixed(1)} MB → ${output}`)
