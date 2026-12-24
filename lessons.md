# Lessons

- **Benchmark map performance in a GPU window, not headless.** Headless
  Chromium paints in software, so paint cost drowns out the JS cost users
  actually feel. `scripts/bench-map.mjs` opens a window and slows the CPU
  4x instead. (2026-12-24)
- **Zoom must not re-render data layers.** d3-zoom fires several events per
  frame; project shapes once per resize, memoise layers, and read the live
  transform from a ref in pointer handlers. (2026-12-24)
