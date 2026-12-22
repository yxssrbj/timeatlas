/** What people worked out or did first, and where: one icon each, from its year until its era
 *  ends. Every year, place and sentence was read from the linked Wikipedia article; the list and
 *  what was left out are in docs/superpowers/specs/2026-12-22-breakthroughs-design.md. */

import { eraOf } from './look.ts'
import type { Point } from './theatre.ts'

export type Breakthrough = {
  year: number
  name: string
  place: string
  /** Longitude, latitude. */
  at: Point
  /** The article the entry was read from. */
  article: string
  story: string
  /** Where the pin is not exactly where it happened. */
  pin?: string
  /** An outline in a 24 x 24 box, drawn for this map. */
  icon: string
}

export const reached = (b: Breakthrough, year: number) => b.year <= year && eraOf(b.year) === eraOf(year)

/** Moves points closer than `gap` just far enough apart that their icons don't overlap. */
export function spread(points: Point[], gap: number): Point[] {
  const out = points.map(([x, y]): Point => [x, y])
  for (let round = 0; round < 200; round++) {
    let moved = false
    for (let i = 0; i < out.length; i++)
      for (let j = 0; j < i; j++) {
        const dx = out[i][0] - out[j][0]
        const dy = out[i][1] - out[j][1]
        const away = Math.hypot(dx, dy)
        if (away >= gap - 0.1) continue
        moved = true
        // Two at the very same spot have no direction to part in, so they get one each.
        const [ux, uy] = away > 0.01 ? [dx / away, dy / away] : [Math.cos(i), Math.sin(i)]
        const push = (gap - away) / 2
        out[i] = [out[i][0] + ux * push, out[i][1] + uy * push]
        out[j] = [out[j][0] - ux * push, out[j][1] - uy * push]
      }
    if (!moved) break
  }
  return out
}

export const BREAKTHROUGHS: Breakthrough[] = [
  {
    year: 1522, name: 'First voyage around the world', place: 'Sanlúcar, Spain', at: [-6.35, 36.77],
    article: 'Magellan expedition',
    story: 'Five ships left Spain in 1519. One, the Victoria, came home on 6 September 1522 with 18 men, led by Juan Sebastián Elcano. Ferdinand Magellan, who set out in command, had been killed in the Philippines the year before.',
    icon: 'M3 16h18l-2.5 4.5h-13zM12 16V3M12 4c4 1.5 6 5 6 9h-6M12 6C9 8 7 10.5 6.5 13H12',
  },
  {
    year: 1554, name: 'Silver refined with mercury', place: 'Pachuca, Mexico', at: [-98.75, 20.1],
    article: 'Patio process',
    story: 'Mercury draws silver out of its ore. Bartolomé de Medina was the first to use it on a large scale, and silver output grew. So did the demand for labour: from 1572 Spain’s viceroy Francisco Toledo drafted Indigenous people to work in the mines.',
    icon: 'M3 19l2-5h6l2 5zM11 19l2-5h6l2 5zM7 11l2-5h6l2 5zM12 2v1.5M5 4l1 1M19 4l-1 1',
  },
  {
    year: 1577, name: 'Taqi ad-Din’s observatory', place: 'Istanbul, Ottoman Empire', at: [28.95, 41.01],
    article: 'Constantinople observatory of Taqi ad-Din',
    story: 'The astronomer Taqi ad-Din founded one of the largest observatories of the pre-modern world. It lasted only a few years: it was destroyed in 1580.',
    icon: 'M4 20h16M6 20v-7h12v7M6 13a6 6 0 0 1 12 0M12 7l3-5M10.5 20v-4h3v4',
  },
  {
    year: 1592, name: 'The turtle ship goes to battle', place: 'Sacheon, Korea', at: [128.08, 35.07],
    article: 'Battle of Sacheon (1592)',
    story: 'Admiral Yi Sun-sin first sent his turtle ship, a warship with a covered deck, against Japan’s invasion fleet here. An older kind of turtle ship was already recorded in 1413, so this marks a battle, not the invention.',
    icon: 'M2.5 14h17l-2 5h-12zM4 14c1-5 4-7 7.5-7s6.5 2 7.5 7M19 14l3-3-1.5-2M8 14v-5M11.5 14V7M15 14v-5',
  },
  {
    year: 1596, name: 'Li Shizhen’s book of medicines', place: 'Nanjing, China', at: [118.78, 32.06],
    article: 'Bencao Gangmu',
    story: 'Li Shizhen drew on hundreds of earlier works for his great guide to medicines, the Bencao Gangmu. He finished the draft in 1578. It was printed in 1596, three years after he died.',
    icon: 'M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14M7.5 13c0-3 1-4 2.5-5M7.5 13c-1.5-1-2-2-2-3.5',
  },
  {
    year: 1608, name: 'The telescope', place: 'Middelburg, Netherlands', at: [3.62, 51.5],
    article: 'History of the telescope',
    story: 'On 2 October 1608 the spectacle-maker Hans Lippershey asked for a patent on an instrument “for seeing things far away as if they were nearby”. Another Dutch maker applied within weeks, and others later claimed to have been first.',
    pin: 'The pin is on Lippershey’s home town.',
    icon: 'M3 13.5l12-6 2 4-12 5.5zM15 7.5l3.5-2 2.5 5-4 1M11 14.5L8 21M11 14.5l3.5 6.5',
  },

  {
    year: 1712, name: 'A steam engine that pumps mines', place: 'Tipton, England', at: [-2.08, 52.53],
    article: 'Newcomen atmospheric engine',
    story: 'Thomas Newcomen’s engine used steam to pump water out of mines. The one put up at a coal works here in 1712 is among the first with reliable records.',
    icon: 'M3 7l18-3M12 5.5V20M8 20h8M5 7v5M3.5 12h3v8h-3zM19 4.5V13M17.5 13h3',
  },
  {
    year: 1721, name: 'Smallpox inoculation', place: 'Boston, North America', at: [-71.06, 42.36],
    article: 'Onesimus (Bostonian)',
    story: 'Onesimus, an enslaved man, had told Cotton Mather how he was protected from smallpox in Africa: a little matter from a sore, put into a small cut. When smallpox struck Boston in 1721, Mather pressed for it and the doctor Zabdiel Boylston tried it.',
    icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM12 8v7M8.5 11.5h7',
  },
  {
    year: 1734, name: 'Giant sundials and star instruments', place: 'Jaipur, India', at: [75.82, 26.92],
    article: 'Jantar Mantar, Jaipur',
    story: 'Sawai Jai Singh, the king who founded Jaipur, built 19 instruments big enough to walk around, for measuring the time and the sky. One is still the largest stone sundial in the world. The site was finished in 1734.',
    icon: 'M3 20h18M7 20L17 6v14M4 15c0-4 2-7 5-8M20 6V3M17.5 4L16 2M22 8l-1.5-1',
  },
  {
    year: 1780, name: 'Mysore’s iron war rockets', place: 'Pollilur, India', at: [79.7, 12.83],
    article: 'Mysorean rockets',
    story: 'Mysore fought the East India Company with rockets cased in iron, while Europe’s had no iron case and a shorter reach. In this battle a stray rocket is thought to have blown up the British ammunition. It marks a battle they were used in, not their invention.',
    pin: 'The pin is on Kanchipuram, the city next to the battlefield.',
    icon: 'M14 4l6-1-1 6-8 8-4-4zM7 13l-4 1 3-5h4M10 17l-1 4 5-3v-4M3 21l4-4',
  },
  {
    year: 1783, name: 'People fly in a balloon', place: 'Paris, France', at: [2.27, 48.86],
    article: 'Montgolfier brothers',
    story: 'On 21 November 1783 Pilâtre de Rozier and the marquis d’Arlandes made the first free flight by people, in a hot-air balloon built by the Montgolfier brothers.',
    icon: 'M12 2.5a6.5 6.5 0 0 1 3.5 12h-7a6.5 6.5 0 0 1 3.5-12zM9.5 14.5l.8 4M14.5 14.5l-.8 4M10 18.5h4v3h-4z',
  },
  {
    year: 1796, name: 'The smallpox vaccine', place: 'Berkeley, England', at: [-2.46, 51.69],
    article: 'James Phipps',
    story: 'Milkers who caught mild cowpox were said to be safe from smallpox. Edward Jenner tested that in May 1796 by giving cowpox to James Phipps, his gardener’s eight-year-old son. The boy was later given smallpox itself more than twenty times and came through it.',
    icon: 'M4 20l4-4M7 13l4 4M8.5 14.5L15 8l3 3-6.5 6.5M16.5 9.5L20 6M18.5 4.5l3 3',
  },

  {
    year: 1804, name: 'Surgery under general anaesthetic', place: 'Wakayama, Japan', at: [135.17, 34.23],
    article: 'Hanaoka Seishū',
    story: 'On 13 October 1804 Hanaoka Seishū put his patient Kan Aiya to sleep with a drug he had developed, and removed her breast cancer. He is said to have been the first to operate this way.',
    pin: 'The pin is on Wakayama, the region where he worked.',
    icon: 'M3 21L14 10M14 10l3-7c3 2 4 5 3 8l-3 3zM5 5h5l-5 5h5M12 2.5h2.5L12 5h2.5',
  },
  {
    year: 1825, name: 'A public steam railway', place: 'Darlington, England', at: [-1.55, 54.53],
    article: 'Stockton and Darlington Railway',
    story: 'The Stockton and Darlington was the world’s first public railway to use steam locomotives. It opened on 27 September 1825, joining coal mines near Shildon to Darlington and Stockton.',
    icon: 'M3 15h13V9H9V6H6v3H3zM16 15h5V6h-5M7 18a1.8 1.8 0 1 0 .01 0M12 18a1.8 1.8 0 1 0 .01 0M18.5 17a2.3 2.3 0 1 0 .01 0',
  },
  {
    year: 1827, name: 'The oldest surviving photograph', place: 'Saint-Loup-de-Varennes, France', at: [4.86, 46.73],
    article: 'View from the Window at Le Gras',
    story: 'In the summer of 1827 Nicéphore Niépce caught the view from a window of his country house. No older photograph survives.',
    icon: 'M3 8h4l1.5-2.5h7L17 8h4v11H3zM12 9.5a3.7 3.7 0 1 0 .01 0',
  },
  {
    year: 1852, name: 'Everest found to be the highest', place: 'Dehradun, India', at: [78.03, 30.34],
    article: 'Mount Everest',
    story: 'From measurements taken far away, the mathematician Radhanath Sikdar worked out that a mountain known as Peak XV was the world’s highest. Andrew Waugh, who ran the survey, announced it in 1856.',
    pin: 'The pin is on the survey’s headquarters, where he did the sums, not on the mountain.',
    icon: 'M2 20L10 6l4 6 2-3 6 11zM7.5 10.5l2.5 2 2-2.5M10 6V2l4 1.5-4 1.5',
  },
  {
    year: 1869, name: 'The Suez Canal opens', place: 'Port Said, Egypt', at: [32.31, 31.26],
    article: 'Suez Canal',
    story: 'From 17 November 1869 ships could sail between Europe and Asia without going around Africa. It took some ten years to dig, with forced labour until 1864.',
    icon: 'M3 3c4 5 4 13 0 18M21 3c-4 5-4 13 0 18M8.5 13h7l-1.5 4h-4zM12 13V7l3 3.5h-3',
  },
  {
    year: 1876, name: 'The telephone', place: 'Boston, US', at: [-71.06, 42.36],
    article: 'Alexander Graham Bell',
    story: 'On 10 March 1876 Alexander Graham Bell used his instrument to call his assistant Thomas Watson, who was in another room and out of earshot.',
    icon: 'M5 9c0-6 14-6 14 0v2h-4V8.5H9V11H5zM8 13h8l2.5 7h-13zM12 15a1.7 1.7 0 1 0 .01 0',
  },

  {
    year: 1886, name: 'A practical motor car', place: 'Mannheim, Germany', at: [8.47, 49.49],
    article: 'Benz Patent-Motorwagen',
    story: 'Carl Benz drove his three-wheeled Motorwagen around Mannheim in the summer of 1886. It is widely regarded as the first practical car.',
    icon: 'M3 15V9h6l2 4h9v2M9 9V5M7 15a3 3 0 1 0 .01 0M18 16a2.5 2.5 0 1 0 .01 0',
  },
  {
    year: 1897, name: 'Mosquitoes shown to spread malaria', place: 'Secunderabad, India', at: [78.5, 17.44],
    article: 'History of malaria',
    story: 'Ronald Ross, a British army surgeon, found the malaria parasite inside a mosquito and so proved how the disease spreads. World Mosquito Day marks the discovery.',
    icon: 'M12 8v9M12 17l-1.5 4M12 8a1.5 1.5 0 1 0-.01 0M12 5V2M12 10C8 6 4 6 2.5 8c2 3 6 4 9.5 3M12 10c4-4 8-4 9.5-2-2 3-6 4-9.5 3M12 14l-5 5M12 14l5 5',
  },
  {
    year: 1903, name: 'Powered flight', place: 'Kitty Hawk, US', at: [-75.7, 36.08],
    article: 'Wright Flyer',
    story: 'On 17 December 1903 the Wright brothers’ Flyer made the first sustained, controlled flight by a powered aircraft with a person aboard. The first hop lasted 12 seconds and covered 120 feet (37 m).',
    icon: 'M2 7h20M2 14h20M6 7v7M18 7v7M10 7v7M14 7v7M12 14v5M9 19h6',
  },
  {
    year: 1909, name: 'Chagas disease discovered', place: 'Lassance, Brazil', at: [-44.58, -17.89],
    article: 'Carlos Chagas',
    story: 'While fighting malaria in this small town, Carlos Chagas noticed blood-sucking bugs in people’s houses. On 14 April 1909 he found the parasite they carry in the blood of Berenice, a two-year-old girl. The disease is named after him.',
    icon: 'M10 3a7 7 0 1 0 .01 0M15 15l6 6M10 7v6M7.5 8.5l5 3M12.5 8.5l-5 3',
  },
  {
    year: 1921, name: 'Insulin', place: 'Toronto, Canada', at: [-79.39, 43.66],
    article: 'Insulin',
    story: 'Frederick Banting and Charles Best isolated insulin in John Macleod’s laboratory at the University of Toronto. In January 1922 it was first given to a patient: Leonard Thompson, 14, who was dying of diabetes.',
    icon: 'M9 3h6v3H9zM8 6h8c1.5 1 2 2.5 2 4v11H6V10c0-1.5.5-3 2-4zM6 12h12M6 18h12M12 13.5v3M10.5 15h3',
  },
  {
    year: 1928, name: 'Penicillin', place: 'London, England', at: [-0.17, 51.52],
    article: 'Discovery of penicillin',
    story: 'At St Mary’s Hospital, Alexander Fleming showed that a mould gives off something that kills bacteria. He named it penicillin.',
    icon: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 14.5h9',
  },

  {
    year: 1945, name: 'The first atomic bomb test', place: 'New Mexico, US', at: [-106.48, 33.68],
    article: 'Trinity (nuclear test)',
    story: 'The US Army set off the first nuclear weapon at 5:29 in the morning on 16 July 1945. On 9 August a bomb of the same design was dropped on Nagasaki.',
    icon: 'M12 10.5a1.5 1.5 0 1 0 .01 0M12 7.5c5.5 0 10 2 10 4.5s-4.5 4.5-10 4.5S2 14.5 2 12s4.5-4.5 10-4.5zM8.1 9.75C10.9 5 14.8 2 17 3.3s1.7 6.2-1.1 11-6.7 7.7-8.9 6.4-1.7-6.2 1.1-11zM15.9 9.75C13.1 5 9.2 2 7 3.3s-1.7 6.2 1.1 11 6.7 7.7 8.9 6.4 1.7-6.2-1.1-11z',
  },
  {
    year: 1951, name: 'The hormone behind the pill', place: 'Mexico City, Mexico', at: [-99.13, 19.43],
    article: 'Luis E. Miramontes',
    story: 'On 15 October 1951 Luis Miramontes, a chemistry student at the Syntex laboratory, completed the first synthesis of norethisterone. It turned out to be the first contraceptive ever made that could be taken as a pill.',
    icon: 'M4 5h16v14H4zM8 8.5a1 1 0 1 0 .01 0M12 8.5a1 1 0 1 0 .01 0M16 8.5a1 1 0 1 0 .01 0M8 13.5a1 1 0 1 0 .01 0M12 13.5a1 1 0 1 0 .01 0M16 13.5a1 1 0 1 0 .01 0',
  },
  {
    year: 1957, name: 'Sputnik, the first satellite', place: 'Baikonur, Soviet Union', at: [63.3, 45.97],
    article: 'Sputnik 1',
    story: 'The Soviet Union launched Sputnik 1 on 4 October 1957. Its radio signals could be picked up for 22 days, until the batteries ran out, and it burned up in January 1958.',
    icon: 'M12 8a4 4 0 1 0 .01 0M9 14.5L3 20M10 15.5L7 22M8.5 10L2 11M14.5 8.5L20 3',
  },
  {
    year: 1964, name: 'The bullet train', place: 'Tokyo, Japan', at: [139.77, 35.68],
    article: 'Tokaido Shinkansen',
    story: 'The world’s first high-speed railway line opened between Tokyo and Osaka on 1 October 1964, in time for the Tokyo Olympics.',
    icon: 'M2 16V8h9c5 0 9 3 11 6 .5 1 0 2-1 2zM13 8.5V12h6M5 11h2M9 11h1.5M2 20h20',
  },
  {
    year: 1967, name: 'A human heart transplant', place: 'Cape Town, South Africa', at: [18.46, -33.94],
    article: 'Christiaan Barnard',
    story: 'On 3 December 1967 Christiaan Barnard gave Louis Washkansky the heart of Denise Darvall, who had been in an accident the day before. It was the first transplant from one person to another. Washkansky lived for 18 days.',
    icon: 'M12 20C6 16 3 12.5 3 9a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 9c0 3.5-3 7-9 11zM5.5 12H9l1.5-3 2.5 5 1.5-2h4',
  },
  {
    year: 1969, name: 'People land on the Moon', place: 'launched from Florida, US', at: [-80.6, 28.61],
    article: 'Apollo 11',
    story: 'Neil Armstrong and Buzz Aldrin landed on 20 July 1969, while Michael Collins stayed in orbit around the Moon.',
    pin: 'The pin is on the launch pad, since the Moon isn’t on this map.',
    icon: 'M12 2c3 2.5 4 6 4 10v3H8v-3c0-4 1-7.5 4-10zM8 12l-3 4v3l3-2M16 12l3 4v3l-3-2M10.5 18L12 22l1.5-4M12 7.5a1.3 1.3 0 1 0 .01 0',
  },
  {
    year: 1977, name: 'The last natural case of smallpox', place: 'Merca, Somalia', at: [44.77, 1.71],
    article: 'Ali Maow Maalin',
    story: 'Ali Maow Maalin, a hospital cook, caught smallpox in October 1977 and recovered. He is the last person known to have caught it naturally. Two years later the World Health Organization declared it gone.',
    icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM8.5 12l2.5 2.5 4.5-5',
  },
  {
    year: 1989, name: 'The World Wide Web', place: 'CERN, Switzerland', at: [6.06, 46.23],
    article: 'World Wide Web',
    story: 'Tim Berners-Lee proposed the web in March 1989 while working at CERN, the physics laboratory. It opened to the public in 1993.',
    icon: 'M12 3a9 9 0 1 0 .01 0M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
  },
  {
    year: 2007, name: 'M-Pesa, money by phone', place: 'Kenya', at: [36.82, -1.29],
    article: 'M-PESA',
    story: 'Safaricom launched M-Pesa in March 2007. People could keep money on a mobile phone, send it by text message and turn it back into cash. Pesa is Swahili for money.',
    pin: 'It launched across Kenya; the pin is on Nairobi, where Safaricom is based.',
    icon: 'M7 2.5h10v19H7zM7 6h10M7 17.5h10M12 9.2a2.6 2.6 0 1 0 .01 0M12 8v7',
  },
]
