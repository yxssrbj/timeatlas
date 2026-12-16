/** Oceans, seas and the larger gulfs, with a label anchor and how early it appears.
 *  Hand-kept: ~30 names is less work, and less weight, than vendoring a marine dataset.
 *  rank 1 = oceans (always shown), 2 = seas, 3 = gulfs and bays (deeper zoom only). */
export type Sea = { name: string; lon: number; lat: number; rank: 1 | 2 | 3 }

export const SEAS: Sea[] = [
  { name: 'North Pacific Ocean', lon: -152, lat: 30, rank: 1 },
  { name: 'South Pacific Ocean', lon: -125, lat: -25, rank: 1 },
  { name: 'North Atlantic Ocean', lon: -42, lat: 32, rank: 1 },
  { name: 'South Atlantic Ocean', lon: -18, lat: -28, rank: 1 },
  { name: 'Indian Ocean', lon: 78, lat: -28, rank: 1 },
  { name: 'Arctic Ocean', lon: -20, lat: 82, rank: 1 },
  { name: 'Southern Ocean', lon: 60, lat: -60, rank: 1 },

  { name: 'Mediterranean Sea', lon: 17, lat: 35, rank: 2 },
  { name: 'Caribbean Sea', lon: -75, lat: 15, rank: 2 },
  { name: 'North Sea', lon: 3, lat: 56, rank: 2 },
  { name: 'Baltic Sea', lon: 19, lat: 58, rank: 2 },
  { name: 'Black Sea', lon: 34, lat: 43, rank: 2 },
  { name: 'Red Sea', lon: 38, lat: 20, rank: 2 },
  { name: 'Arabian Sea', lon: 63, lat: 14, rank: 2 },
  { name: 'South China Sea', lon: 114, lat: 13, rank: 2 },
  { name: 'Sea of Japan', lon: 135, lat: 40, rank: 2 },
  { name: 'Philippine Sea', lon: 132, lat: 17, rank: 2 },
  { name: 'Coral Sea', lon: 155, lat: -18, rank: 2 },
  { name: 'Tasman Sea', lon: 162, lat: -39, rank: 2 },
  { name: 'Bering Sea', lon: -177, lat: 58, rank: 2 },
  { name: 'Norwegian Sea', lon: 2, lat: 68, rank: 2 },
  { name: 'Barents Sea', lon: 40, lat: 74, rank: 2 },
  { name: 'Sea of Okhotsk', lon: 150, lat: 54, rank: 2 },
  { name: 'East China Sea', lon: 125, lat: 29, rank: 2 },
  { name: 'Andaman Sea', lon: 96, lat: 10, rank: 2 },

  { name: 'Gulf of Mexico', lon: -90, lat: 25, rank: 3 },
  { name: 'Hudson Bay', lon: -86, lat: 60, rank: 3 },
  { name: 'Bay of Bengal', lon: 88, lat: 14, rank: 3 },
  { name: 'Persian Gulf', lon: 51, lat: 27, rank: 3 },
  { name: 'Gulf of Guinea', lon: 2, lat: 2, rank: 3 },
  { name: 'Gulf of Alaska', lon: -145, lat: 56, rank: 3 },
  { name: 'Labrador Sea', lon: -55, lat: 59, rank: 3 },
  { name: 'Gulf of Aden', lon: 48, lat: 12, rank: 3 },
  { name: 'Bay of Biscay', lon: -5, lat: 45, rank: 3 },
  { name: 'Caspian Sea', lon: 51, lat: 42, rank: 3 },
]
