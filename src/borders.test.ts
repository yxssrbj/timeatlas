import { test } from 'node:test'
import assert from 'node:assert/strict'
import { geoArea } from 'd3-geo'
import { realmsOf, realmAt, biggestNamed, fixWinding } from './borders.ts'
import { inBounds, rulerAt } from './provinces.ts'

const square = (ring: number[][]) => ({
  type: 'Feature' as const,
  properties: {},
  geometry: { type: 'Polygon' as const, coordinates: [ring] },
})

test('a backwards ring is flipped back to its small side', () => {
  // Wound the wrong way, so d3 reads it as the whole globe minus the square.
  const backwards = square([
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ])
  assert.ok(geoArea(backwards) > 2 * Math.PI)
  assert.ok(geoArea(fixWinding(backwards)) < 0.1)
})

test('a correctly wound ring is left alone', () => {
  const fine = square([
    [0, 0],
    [0, 10],
    [10, 10],
    [10, 0],
    [0, 0],
  ])
  const before = geoArea(fine)
  assert.equal(geoArea(fixWinding(fine)), before)
})

test('only the inside-out piece of a multipolygon is flipped', () => {
  const bad = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ]
  const good = [
    [40, 0],
    [40, 5],
    [45, 5],
    [45, 0],
    [40, 0],
  ]
  const f = {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'MultiPolygon' as const, coordinates: [[bad], [good]] },
  }
  assert.ok(geoArea(f) > 2 * Math.PI)
  assert.ok(geoArea(fixWinding(f)) < 0.1)
})

test('the largest piece wins when a snapshot repeats a name', () => {
  const piece = (lon: number, size: number) => ({
    type: 'Feature' as const,
    properties: { NAME: 'Ottoman Empire', SUBJECTO: 'Ottoman Empire', wikipedia: '' },
    geometry: {
      type: 'Polygon' as const,
      coordinates: [
        [
          [lon, 0],
          [lon, size],
          [lon + size, size],
          [lon + size, 0],
          [lon, 0],
        ],
      ],
    },
  })
  const small = piece(0, 1)
  const large = piece(40, 10)
  const features = {
    type: 'FeatureCollection' as const,
    features: [small, large, { ...piece(80, 30), properties: { ...piece(80, 30).properties, NAME: 'Persia' } }],
  }
  assert.equal(biggestNamed(features, 'Ottoman Empire'), large)
  assert.equal(biggestNamed(features, 'Nowhere'), undefined)
})

test('a province shows its ruler only where the year has one', () => {
  const holdings = {
    provinces: 3,
    rulers: [
      ['Spanish Empire', 'rgb(199,170,0)'],
      ['Kingdom of England', 'rgb(181,0,51)'],
    ] as [string, string][],
    held: { 1700: [2, 0, 1], 2012: [] },
  }
  assert.deepEqual(rulerAt(holdings, 1700, 0), ['Kingdom of England', 'rgb(181,0,51)'])
  assert.deepEqual(rulerAt(holdings, 1700, 2), ['Spanish Empire', 'rgb(199,170,0)'])
  // Nobody held it, the year has no ownership published, and the year is not a snapshot.
  assert.equal(rulerAt(holdings, 1700, 1), undefined)
  assert.equal(rulerAt(holdings, 2012, 0), undefined)
  assert.equal(rulerAt(holdings, 1650, 0), undefined)
  assert.equal(rulerAt(undefined, 1700, 0), undefined)
})

test('the box test rules a point in or out, date line included', () => {
  const spain: [[number, number], [number, number]] = [
    [-9, 36],
    [3, 44],
  ]
  assert.equal(inBounds(spain, [-3, 40]), true)
  assert.equal(inBounds(spain, [10, 40]), false)
  assert.equal(inBounds(spain, [-3, 50]), false)
  // Chukotka runs across the date line: its east edge sits west of its west edge.
  const chukotka: [[number, number], [number, number]] = [
    [170, 62],
    [-173, 70],
  ]
  assert.equal(inBounds(chukotka, [179, 65]), true)
  assert.equal(inBounds(chukotka, [-178, 65]), true)
  assert.equal(inBounds(chukotka, [100, 65]), false)
})

const land = (NAME: string, x: number, y: number, size: number) =>
  ({
    type: 'Feature',
    properties: { NAME, SUBJECTO: NAME, wikipedia: '' },
    geometry: { type: 'Polygon', coordinates: [[[x, y], [x, y + size], [x + size, y + size], [x + size, y], [x, y]]] },
  }) as never

test('a spot belongs to the realm drawn there, and a port to the only realm beside it', () => {
  const map = { type: 'FeatureCollection', features: [land('West', 0, 0, 5), land('East', 5, 0, 5)] } as never
  const at = (lon: number, lat: number) => realmAt(map, lon, lat)?.properties.NAME
  assert.equal(at(2, 2), 'West')
  assert.equal(at(-0.1, 2), 'West')
  // Out at sea, or off a coast two realms share, there is no telling.
  assert.equal(at(-3, 2), undefined)
  assert.equal(at(5, -0.1), undefined)
})

test('land the source left blank is said to have no recorded borders, not no people', () => {
  const ring = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]
  const topo = { type: 'Topology', arcs: [ring], objects: { a: { type: 'GeometryCollection', geometries: [{ type: 'Polygon', arcs: [[0]], properties: {} }] } } }
  assert.equal(realmsOf(topo).features[0].properties.NAME, 'No borders recorded')
})
