import type { Realm } from './borders'

/** What a place was called in a year and who it answered to. */
export type Status = {
  name: string
  /** Empty when it answered to no one. */
  under: string[]
  /** "under" unless another word is truer: "occupied by", "in union with". */
  how: string
  /** The Wikipedia article this rests on, which the panel opens. Missing when the map's own
   *  name stands: that one is already matched to its article. */
  page?: string
  /** What the label alone would hide: a disputed date, two states in one shape. */
  note?: string
}

type Period = {
  /** The year this ended: that year already shows the next period. Missing on the last. */
  to?: number
  name: string
  under?: string | string[]
  how?: string
  page?: string
  note?: string
}

/** The surveys carry one year's names for every year they are shown: the 1945 map serves 1942
 *  to 1952. This is where the table below takes over from them. */
export const FIRST = 1918

const UK = 'United Kingdom'
const US = 'United States'
const RUSSIA = 'Soviet Russia'
const ANTILLES_UNTIL = 2010

/** Ruled from elsewhere until it became independent, under one name or two. */
const colony = (to: number, was: string, under: string | string[], page: string, now = was, note?: string): Period[] => [
  { to, name: was, under, page, note },
  { name: now },
]
/** A republic of the Soviet Union, and what it was before that. */
const soviet = (name: string, page: string, before: Period[] = [], now = name): Period[] => [
  ...before,
  { to: 1991, name, under: 'USSR', page },
  { name: now },
]
const baltic = (name: string, page: string): Period[] => [
  { to: 1940, name },
  {
    to: 1991, name, under: 'USSR', page,
    note: 'The Soviet Union annexed it in 1940. The United States and many other countries never recognised that.',
  },
  { name },
]
const yugoslav = (to: number, name: string, page: string): Period[] => [{ to, name, under: 'Yugoslavia', page }, { name }]

const wwiiZone = (zone: string, holder: string, now: string): Period[] => [
  { to: 1945, name: 'Germany', page: 'Nazi Germany' },
  { to: 1949, name: `Germany (${zone} zone)`, under: holder, how: 'occupied by', page: 'Allied-occupied Germany' },
  { name: now },
]
const libya = (name: string, holder: string, page: string): Period[] => [
  { to: 1943, name: 'Italian Libya', under: 'Italy', page: 'Italian Libya' },
  { to: 1951, name, under: holder, page },
  { name: 'Libya' },
]
const indochina = (name: string, page: string): Period[] => [
  { to: 1949, name, under: 'France', page },
  { to: 1954, name: 'Vietnam', under: 'France', page: 'State of Vietnam' },
  { name: 'Vietnam' },
]
const congo: Period[] = [
  { to: 1960, name: 'Belgian Congo', under: 'Belgium', page: 'Belgian Congo' },
  { to: 1964, name: 'Congo-Léopoldville', page: 'First Congolese Republic' },
  { to: 1971, name: 'DR Congo', page: 'Democratic Republic of the Congo' },
  { to: 1997, name: 'Zaire', page: 'Zaire' },
  { name: 'DR Congo', page: 'Democratic Republic of the Congo' },
]
const ghana = colony(1957, 'Gold Coast', UK, 'Gold Coast (British colony)', 'Ghana')
const algeria = colony(1962, 'Algeria', 'France', 'French Algeria')
const angola = colony(1975, 'Angola', 'Portugal', 'Portuguese Angola')
const mozambique = colony(1975, 'Mozambique', 'Portugal', 'Portuguese Mozambique')
const guineaBissau = colony(1974, 'Portuguese Guinea', 'Portugal', 'Portuguese Guinea', 'Guinea-Bissau')
const cameroon = colony(1960, 'French Cameroon', 'France', 'French Cameroon', 'Cameroon')
const middleCongo: Period[] = [
  { to: 1960, name: 'Middle Congo', under: 'France', page: 'French Equatorial Africa' },
  { name: 'Congo', page: 'Republic of the Congo' },
]
const djibouti: Period[] = [
  { to: 1967, name: 'French Somaliland', under: 'France', page: 'French Somaliland' },
  { to: 1977, name: 'Afars and Issas', under: 'France', page: 'French Territory of the Afars and the Issas' },
  { name: 'Djibouti' },
]
const eritrea: Period[] = [
  { to: 1941, name: 'Eritrea', under: 'Italy', page: 'Italian Eritrea' },
  { to: 1952, name: 'Eritrea', under: UK, page: 'British Military Administration (Eritrea)' },
  { to: 1993, name: 'Eritrea', under: 'Ethiopia', page: 'History of Eritrea' },
  { name: 'Eritrea' },
]
const ethiopia: Period[] = [
  { to: 1936, name: 'Ethiopia', page: 'Ethiopian Empire' },
  { to: 1941, name: 'Ethiopia', under: 'Italy', how: 'occupied by', page: 'Italian East Africa' },
  { name: 'Ethiopia' },
]
const madagascar = colony(1960, 'Madagascar', 'France', 'French Madagascar')
const nyasaland = colony(1964, 'Nyasaland', UK, 'Nyasaland', 'Malawi')
const northernRhodesia = colony(1964, 'Northern Rhodesia', UK, 'Northern Rhodesia', 'Zambia')
const rhodesia: Period[] = [
  { to: 1965, name: 'Southern Rhodesia', under: UK, page: 'Southern Rhodesia' },
  {
    to: 1980, name: 'Rhodesia', page: 'Rhodesia',
    note: 'Its white minority government declared independence in 1965, which almost no country recognised. Independence was recognised in 1980, as Zimbabwe.',
  },
  { name: 'Zimbabwe' },
]
const morocco = colony(1956, 'Morocco', 'France', 'French protectorate in Morocco')
const ruandaUrundi = (now: string): Period[] => colony(1962, 'Ruanda-Urundi', 'Belgium', 'Ruanda-Urundi', now)
const equatorialGuinea = colony(1968, 'Spanish Guinea', 'Spain', 'Spanish Guinea', 'Equatorial Guinea')
const ceylon: Period[] = [
  { to: 1948, name: 'Ceylon', under: UK, page: 'British Ceylon' },
  { to: 1972, name: 'Ceylon', page: 'Dominion of Ceylon' },
  { name: 'Sri Lanka' },
]
const eastIndies = colony(
  1949, 'Dutch East Indies', 'Netherlands', 'Dutch East Indies', 'Indonesia',
  'Indonesia declared independence in 1945. The Netherlands recognised it in 1949.',
)
const philippines: Period[] = [
  { to: 1935, name: 'Philippines', under: US, page: 'Insular Government of the Philippine Islands' },
  { to: 1946, name: 'Philippines', under: US, page: 'Commonwealth of the Philippines' },
  { name: 'Philippines' },
]
const trucial = colony(1971, 'Trucial States', UK, 'Trucial States', 'United Arab Emirates')
const mandatePalestine: Period = { to: 1948, name: 'Mandatory Palestine', under: UK, page: 'Mandatory Palestine' }
const syria: Period[] = [
  { to: 1920, name: 'Syria', page: 'Arab Kingdom of Syria' },
  { to: 1946, name: 'Syria', under: 'France', page: 'Mandate for Syria and the Lebanon' },
  { to: 1958, name: 'Syria', page: 'Second Syrian Republic' },
  { to: 1961, name: 'United Arab Republic', page: 'United Arab Republic', note: 'Egypt and Syria were one state from 1958 to 1961.' },
  { name: 'Syria' },
]
const oman: Period[] = [
  { to: 1970, name: 'Muscat and Oman', under: UK, how: 'protected by', page: 'Muscat and Oman', note: 'Independent in name, but in practice under British protection.' },
  { name: 'Oman' },
]
const hejazAndNejd: Period = { to: 1932, name: 'Hejaz and Nejd', page: 'Third Saudi state' }
const belarus = soviet('Byelorussia', 'Byelorussian Soviet Socialist Republic', [
  { to: 1922, name: 'Byelorussia', under: RUSSIA, page: 'Socialist Soviet Republic of Byelorussia' },
], 'Belarus')
const siam: Period[] = [{ to: 1939, name: 'Siam', page: 'Rattanakosin Kingdom (1782–1932)' }, { name: 'Thailand' }]
const surveyed = (name: string, page?: string): Period[] => [{ name, page }]

/** Keyed by the name the map file uses, oldest period first. */
export const STATUS: Record<string, Period[]> = {
  // Africa
  Algeria: algeria,
  'Algeria (France)': algeria,
  Angola: angola,
  'Angola (Portugal)': angola,
  'Belgian Congo': congo,
  Benin: [
    { to: 1960, name: 'Dahomey', under: 'France', page: 'French Dahomey' },
    { to: 1975, name: 'Dahomey', page: 'Republic of Dahomey' },
    { name: 'Benin' },
  ],
  Botswana: colony(1966, 'Bechuanaland', UK, 'Bechuanaland Protectorate', 'Botswana'),
  'Burkina Faso': [
    { to: 1947, name: 'French West Africa', under: 'France', page: 'French West Africa' },
    { to: 1960, name: 'Upper Volta', under: 'France', page: 'French Upper Volta' },
    { to: 1984, name: 'Upper Volta', page: 'Republic of Upper Volta' },
    { name: 'Burkina Faso' },
  ],
  Burundi: ruandaUrundi('Burundi'),
  Cameroon: cameroon,
  'Central African Republic': [
    { to: 1958, name: 'Ubangi-Shari', under: 'France', page: 'Ubangi-Shari' },
    { to: 1960, name: 'Central African Republic', under: 'France', page: 'Central African Republic' },
    { name: 'Central African Republic' },
  ],
  Chad: colony(1960, 'Chad', 'France', 'French Chad'),
  Congo: middleCongo,
  'Congo (France)': middleCongo,
  'Cyraneica (UK Lybia)': libya('Cyrenaica', UK, 'British Military Administration (Libya)'),
  Djibouti: djibouti,
  Egypt: [
    { to: 1922, name: 'Egypt', under: UK, page: 'Sultanate of Egypt' },
    { to: 1958, name: 'Egypt' },
    { to: 1961, name: 'United Arab Republic', page: 'United Arab Republic', note: 'Egypt and Syria were one state from 1958 to 1961.' },
    { name: 'Egypt' },
  ],
  'Equatorial Guinea': equatorialGuinea,
  Eritrea: eritrea,
  'Eritrea (Italy)': eritrea,
  Ethiopia: ethiopia,
  'Ethiopia (Italy)': ethiopia,
  'Fezzan (Frech Lybia)': libya('Fezzan', 'France', 'Fezzan-Ghadames Military Territory'),
  'French Cameroons': cameroon,
  'French Somaliland': djibouti,
  Gabon: colony(1960, 'Gabon', 'France', 'French Equatorial Africa'),
  'Gambia, The': colony(1965, 'The Gambia', UK, 'Gambia Colony and Protectorate'),
  Ghana: ghana,
  'Gold Coast': ghana,
  Guinea: colony(1958, 'French Guinea', 'France', 'French Guinea', 'Guinea'),
  'Guinea-Bissau': guineaBissau,
  'Guinea-Bissau (Portugal)': guineaBissau,
  'Ivory Coast': colony(1960, 'Ivory Coast', 'France', 'French West Africa'),
  Kenya: [
    { to: 1920, name: 'East Africa Protectorate', under: UK, page: 'East Africa Protectorate' },
    { to: 1963, name: 'Kenya', under: UK, page: 'Kenya Colony' },
    { name: 'Kenya' },
  ],
  Lesotho: colony(1966, 'Basutoland', UK, 'Basutoland', 'Lesotho'),
  Libya: libya('Libya', UK, 'Allied administration of Libya'),
  'Libya (IT)': libya('Libya', UK, 'Allied administration of Libya'),
  Madagascar: madagascar,
  'Madagascar (France)': madagascar,
  Malawi: nyasaland,
  Mali: colony(1960, 'French Sudan', 'France', 'French Sudan', 'Mali'),
  Mauritania: colony(1960, 'Mauritania', 'France', 'French West Africa'),
  Morocco: morocco,
  'Morocco (France)': morocco,
  Mozambique: mozambique,
  'Mozambique (Portugal)': mozambique,
  Namibia: colony(1990, 'South West Africa', 'South Africa', 'South West Africa', 'Namibia'),
  Niger: colony(1960, 'Niger', 'France', 'Colony of Niger'),
  Nigeria: colony(1960, 'Nigeria', UK, 'Colonial Nigeria'),
  'Northern Rhodesia': northernRhodesia,
  Nyasaland: nyasaland,
  Rhodesia: rhodesia,
  Rwanda: ruandaUrundi('Rwanda'),
  'Rwanda (Belgium)': ruandaUrundi('Rwanda'),
  Senegal: colony(1960, 'Senegal', 'France', 'French West Africa'),
  'Sierra Leone': colony(1961, 'Sierra Leone', UK, 'Sierra Leone Colony and Protectorate'),
  // The 1945 map (shown to 1952) draws only the Italian south; the 1960 map draws both.
  Somalia: [
    { to: 1950, name: 'Italian Somaliland', under: UK, page: 'Italian Somaliland' },
    { to: 1953, name: 'Somalia', under: 'Italy', page: 'Trust Territory of Somaliland' },
    {
      to: 1960, name: 'Somalia and British Somaliland', under: ['Italy', UK], page: 'Trust Territory of Somaliland',
      note: 'Italy ran the south and Britain the north. The two joined at independence in 1960.',
    },
    { name: 'Somalia' },
  ],
  'South Sudan': colony(2011, 'Southern Sudan', 'Sudan', 'Southern Sudan Autonomous Region (2005–2011)', 'South Sudan'),
  'Southern Cameroon': [
    { to: 1961, name: 'British Cameroons', under: UK, page: 'British Cameroons' },
    { name: 'Cameroon' },
  ],
  'Southern Rhodesia': rhodesia,
  'Spanish Guinea': equatorialGuinea,
  'Spanish Morocco': colony(1956, 'Spanish Morocco', 'Spain', 'Spanish protectorate in Morocco', 'Morocco'),
  'Spanish Sahara': colony(1976, 'Spanish Sahara', 'Spain', 'Spanish Sahara', 'Western Sahara'),
  Sudan: colony(1956, 'Anglo-Egyptian Sudan', [UK, 'Egypt'], 'Anglo-Egyptian Sudan', 'Sudan'),
  Swaziland: [
    { to: 1968, name: 'Swaziland', under: UK, page: 'History of Eswatini' },
    { to: 2018, name: 'Swaziland', page: 'Eswatini' },
    { name: 'Eswatini', page: 'Eswatini' },
  ],
  'Tanzania, United Republic of': [
    { to: 1961, name: 'Tanganyika', under: UK, page: 'Tanganyika Territory' },
    { to: 1964, name: 'Tanganyika', page: 'Tanganyika (1961–1964)' },
    { name: 'Tanzania' },
  ],
  Togo: colony(1960, 'French Togoland', 'France', 'French Togoland', 'Togo'),
  'Tripolitana (UK Lybia)': libya('Tripolitania', UK, 'British Military Administration (Libya)'),
  Tunisia: colony(1956, 'Tunisia', 'France', 'French protectorate of Tunisia'),
  'Union of South Africa': surveyed('South Africa', 'Union of South Africa'),
  Uganda: colony(1962, 'Uganda', UK, 'Protectorate of Uganda'),
  Zaire: congo,
  'Zaire (Belgium)': congo,
  Zambia: northernRhodesia,
  Zimbabwe: rhodesia,

  // The Middle East
  "Emirate of Bin Shal'an": [
    { to: 1921, name: 'Nejd', page: 'Third Saudi state' },
    { to: 1926, name: 'Nejd', page: 'Third Saudi state' },
    hejazAndNejd,
    { name: 'Saudi Arabia' },
  ],
  Gaza: [
    mandatePalestine,
    { to: 1959, name: 'Gaza Strip', under: 'Egypt', page: 'All-Palestine Protectorate' },
    { to: 1967, name: 'Gaza Strip', under: 'Egypt', page: 'United Arab Republic occupation of the Gaza Strip' },
    { to: 2005, name: 'Gaza Strip', under: 'Israel', how: 'occupied by', page: 'Israeli occupation of the Gaza Strip' },
    {
      name: 'Gaza Strip', under: 'Israel', how: 'occupied by', page: 'Gaza Strip',
      note: 'Israel withdrew its soldiers and settlers in 2005 and says the occupation ended. The United Nations still considers Gaza occupied.',
    },
  ],
  Hail: [
    { to: 1921, name: 'Jabal Shammar', page: 'Emirate of Jabal Shammar' },
    { to: 1926, name: 'Nejd', page: 'Third Saudi state' },
    hejazAndNejd,
    { name: 'Saudi Arabia' },
  ],
  Hejaz: [{ to: 1925, name: 'Hejaz', page: 'Kingdom of Hejaz' }, hejazAndNejd, { name: 'Saudi Arabia' }],
  Iraq: [
    { to: 1921, name: 'Mesopotamia', under: UK, how: 'occupied by', page: 'Mandatory Iraq' },
    { to: 1932, name: 'Iraq', under: UK, page: 'Mandatory Iraq' },
    { name: 'Iraq' },
  ],
  Israel: [mandatePalestine, { name: 'Israel' }],
  Jordan: colony(1946, 'Transjordan', UK, 'Emirate of Transjordan', 'Jordan'),
  Kuwait: colony(1961, 'Kuwait', UK, 'Emirate of Kuwait'),
  Lebanon: colony(1943, 'Lebanon', 'France', 'Greater Lebanon'),
  'Mandatory Palestine (GB)': [
    { to: 1920, name: 'Palestine', under: UK, how: 'occupied by', page: 'Occupied Enemy Territory Administration' },
    mandatePalestine,
    { name: 'Israel' },
  ],
  'Muscat and Oman': oman,
  Oman: oman,
  'Ottoman Sultanate': [{ to: 1922, name: 'Ottoman Empire', page: 'Ottoman Empire' }, { name: 'Turkey', page: 'Turkey' }],
  Qatar: colony(1971, 'Qatar', UK, 'Qatar'),
  'Republic of Turkey': surveyed('Turkey', 'Turkey'),
  Syria: syria,
  'Syria (France)': syria,
  'Trucial Oman': trucial,
  'United Arab Emirates': trucial,
  'West Bank': [
    mandatePalestine,
    { to: 1967, name: 'West Bank', under: 'Jordan', page: 'Jordanian annexation of the West Bank', note: 'Jordan annexed it in 1950, which few countries recognised.' },
    { name: 'West Bank', under: 'Israel', how: 'occupied by', page: 'Israeli occupation of the West Bank' },
  ],
  // The 1938 map (shown to 1941) draws only the north; from the 1945 map on it is one shape.
  Yemen: [
    { to: 1942, name: 'Yemen', page: 'Kingdom of Yemen' },
    { to: 1967, name: 'North Yemen and Aden', page: 'Aden Protectorate', note: 'Two places in one shape: the north was independent, the south was under Britain until 1967.' },
    { to: 1990, name: 'North and South Yemen', page: 'Yemeni unification', note: 'Two states in one shape, until they united in 1990.' },
    { name: 'Yemen' },
  ],
  'Yemen (UK)': colony(1967, 'Aden', UK, 'Aden Protectorate', 'South Yemen'),

  // Asia
  Afghanistan: colony(1919, 'Afghanistan', UK, 'Emirate of Afghanistan'),
  Annam: indochina('Annam', 'Annam (French protectorate)'),
  Bangladesh: [
    { to: 1947, name: 'British Raj', under: UK, page: 'British Raj' },
    { to: 1955, name: 'East Bengal', under: 'Pakistan', page: 'East Bengal' },
    { to: 1971, name: 'East Pakistan', under: 'Pakistan', page: 'East Pakistan' },
    { name: 'Bangladesh' },
  ],
  Brunei: colony(1984, 'Brunei', UK, 'Brunei'),
  Burma: [
    { to: 1948, name: 'Burma', under: UK, page: 'British rule in Burma' },
    { to: 1989, name: 'Burma', page: 'Myanmar' },
    { name: 'Myanmar' },
  ],
  Cambodia: colony(1953, 'Cambodia', 'France', 'French protectorate of Cambodia'),
  Ceylon: ceylon,
  China: [{ to: 1949, name: 'Republic of China', page: 'Republic of China (1912–1949)' }, { name: 'China' }],
  'Chinese Warlords': surveyed('Republic of China', 'Republic of China (1912–1949)'),
  'Chinese warlords': surveyed('Republic of China', 'Republic of China (1912–1949)'),
  'Cochin China': indochina('Cochinchina', 'French Cochinchina'),
  'Dutch East Indies': eastIndies,
  'Dutch Guinea': colony(1962, 'Dutch New Guinea', 'Netherlands', 'Dutch New Guinea', 'Indonesia'),
  'French Indo-China': [{ to: 1954, name: 'French Indochina', under: 'France', page: 'French Indochina' }, { name: 'Vietnam' }],
  'Hong Kong': [
    { to: 1997, name: 'Hong Kong', under: UK, page: 'British Hong Kong' },
    { name: 'Hong Kong', under: 'China', page: 'Hong Kong' },
  ],
  India: colony(1947, 'British Raj', UK, 'British Raj', 'India'),
  Indonesia: eastIndies,
  'Japan (USA)': [
    { to: 1945, name: 'Empire of Japan', page: 'Empire of Japan' },
    { to: 1952, name: 'Japan', under: US, how: 'occupied by', page: 'Occupation of Japan' },
    { name: 'Japan' },
  ],
  Kazakhstan: soviet('Kazakhstan', 'Kazakh Soviet Socialist Republic'),
  'Korea (USA)': [
    { to: 1945, name: 'Korea', under: 'Empire of Japan', page: 'Korea under Japanese rule' },
    { to: 1948, name: 'Korea (American zone)', under: US, how: 'occupied by', page: 'United States Army Military Government in Korea' },
    { name: 'South Korea' },
  ],
  'Korea (USSR)': [
    { to: 1945, name: 'Korea', under: 'Empire of Japan', page: 'Korea under Japanese rule' },
    { to: 1948, name: 'Korea (Soviet zone)', under: 'USSR', how: 'occupied by', page: 'Soviet Civil Administration' },
    { name: 'North Korea' },
  ],
  "Korea, Democratic People's Republic of": surveyed('North Korea'),
  'Korea, Republic of': surveyed('South Korea'),
  Kyrgyzstan: soviet('Kyrgyzstan', 'Kirghiz Soviet Socialist Republic'),
  Laos: colony(1953, 'Laos', 'France', 'French protectorate of Laos'),
  Malaysia: [
    { to: 1957, name: 'Malaya and northern Borneo', under: UK, page: 'British Malaya' },
    { to: 1963, name: 'Malaya and northern Borneo', page: 'Federation of Malaya', note: 'Two places in one shape: Malaya was independent from 1957, while northern Borneo stayed under Britain until 1963.' },
    { name: 'Malaysia' },
  ],
  Manchuria: [
    { to: 1932, name: 'Manchuria', under: 'Republic of China', page: 'Manchuria' },
    { to: 1945, name: 'Manchukuo', under: 'Empire of Japan', page: 'Manchukuo' },
    { to: 1949, name: 'Manchuria', under: 'Republic of China', page: 'Northeast China' },
    { name: 'Manchuria', under: 'China', page: 'Northeast China' },
  ],
  Mongolia: [
    { to: 1919, name: 'Mongolia', under: 'Republic of China', page: 'Bogd Khanate of Mongolia', note: 'It ran its own affairs, with China as overlord.' },
    { to: 1921, name: 'Mongolia', under: 'Republic of China', how: 'occupied by', page: 'Occupation of Mongolia' },
    { name: 'Mongolia' },
  ],
  Pakistan: colony(1947, 'British Raj', UK, 'British Raj', 'Pakistan'),
  Philippines: philippines,
  'Rattanakosin Kingdom': siam,
  Siam: siam,
  'Sri Lanka': ceylon,
  Taiwan: [
    { to: 1945, name: 'Taiwan', under: 'Empire of Japan', page: 'Taiwan under Japanese rule' },
    { to: 1949, name: 'Taiwan', under: 'Republic of China', page: 'Retrocession of Taiwan' },
    { name: 'Taiwan' },
  ],
  Tajikistan: soviet('Tajikistan', 'Tajik Soviet Socialist Republic'),
  Tibet: [
    { to: 1951, name: 'Tibet', page: 'Tibet (1912–1951)', note: 'It governed itself, while China claimed it. No major country recognised it as independent.' },
    { name: 'Tibet', under: 'China', page: 'Tibet Autonomous Region' },
  ],
  Tonkin: indochina('Tonkin', 'Tonkin (French protectorate)'),
  Turkmenistan: soviet('Turkmenistan', 'Turkmen Soviet Socialist Republic'),
  Uzbekistan: soviet('Uzbekistan', 'Uzbek Soviet Socialist Republic'),
  Vietnam: [
    { to: 1954, name: 'Vietnam', under: 'France', page: 'State of Vietnam' },
    { to: 1976, name: 'North and South Vietnam', page: 'Vietnam War', note: 'Two states in one shape: Vietnam was split in 1954 and united in 1976.' },
    { name: 'Vietnam' },
  ],
  Xinjiang: [
    { to: 1949, name: 'Xinjiang', under: 'Republic of China', page: 'Xinjiang Province, Republic of China' },
    { name: 'Xinjiang', under: 'China', page: 'Xinjiang' },
  ],

  // Europe
  Armenia: soviet('Armenia', 'Armenian Soviet Socialist Republic', [
    { to: 1920, name: 'Armenia', page: 'First Republic of Armenia' },
    { to: 1922, name: 'Armenia', under: RUSSIA, page: 'Armenian Soviet Socialist Republic' },
  ]),
  Austria: [
    { to: 1938, name: 'Austria' },
    { to: 1945, name: 'Austria', under: 'Germany', page: 'Austria within Nazi Germany' },
    { to: 1955, name: 'Austria', under: ['USSR', US, UK, 'France'], how: 'occupied by', page: 'Allied-occupied Austria' },
    { name: 'Austria' },
  ],
  Azerbaijan: soviet('Azerbaijan', 'Azerbaijan Soviet Socialist Republic', [
    { to: 1920, name: 'Azerbaijan', page: 'Azerbaijan Democratic Republic' },
    { to: 1922, name: 'Azerbaijan', under: RUSSIA, page: 'Azerbaijan Soviet Socialist Republic' },
  ]),
  'Bosnia and Herzegovina': yugoslav(1992, 'Bosnia and Herzegovina', 'Socialist Republic of Bosnia and Herzegovina'),
  Byelarus: belarus,
  Croatia: yugoslav(1991, 'Croatia', 'Socialist Republic of Croatia'),
  Cyprus: colony(1960, 'Cyprus', UK, 'British Cyprus'),
  'Czech Republic': colony(1993, 'Czech lands', 'Czechoslovakia', 'Czech Socialist Republic', 'Czech Republic'),
  Estonia: baltic('Estonia', 'Estonian Soviet Socialist Republic'),
  'Far Eastern SSR': [
    { to: 1920, name: 'Russia', page: 'Russian Civil War' },
    { to: 1922, name: 'Far Eastern Republic', page: 'Far Eastern Republic' },
    { name: 'USSR', page: 'Soviet Union' },
  ],
  Georgia: soviet('Georgia', 'Georgian Soviet Socialist Republic', [
    { to: 1921, name: 'Georgia', page: 'Democratic Republic of Georgia' },
    { to: 1922, name: 'Georgia', under: RUSSIA, page: 'Georgian Soviet Socialist Republic' },
  ]),
  Germany: [
    { to: 1945, name: 'Germany' },
    { to: 1990, name: 'East and West Germany', page: 'History of Germany (1945–1990)', note: 'Two states in one shape, until they united in 1990.' },
    { name: 'Germany' },
  ],
  'Germany (France)': wwiiZone('French', 'France', 'West Germany'),
  'Germany (Soviet)': wwiiZone('Soviet', 'USSR', 'East Germany'),
  'Germany (UK)': wwiiZone('British', UK, 'West Germany'),
  'Germany (USA)': wwiiZone('American', US, 'West Germany'),
  Iceland: [
    { to: 1944, name: 'Iceland', under: 'Denmark', how: 'in union with', page: 'Kingdom of Iceland', note: 'Its own state from 1918, sharing a king with Denmark until 1944.' },
    { name: 'Iceland' },
  ],
  Ireland: colony(1922, 'Ireland', UK, 'United Kingdom of Great Britain and Ireland'),
  Latvia: baltic('Latvia', 'Latvian Soviet Socialist Republic'),
  Lithuania: baltic('Lithuania', 'Lithuanian Soviet Socialist Republic'),
  Macedonia: [
    { to: 1991, name: 'Macedonia', under: 'Yugoslavia', page: 'Socialist Republic of Macedonia' },
    { to: 2019, name: 'Macedonia' },
    { name: 'North Macedonia' },
  ],
  Moldova: soviet('Moldavia', 'Moldavian Soviet Socialist Republic', [], 'Moldova'),
  Montenegro: [
    { to: 1992, name: 'Montenegro', under: 'Yugoslavia', page: 'Socialist Republic of Montenegro' },
    { to: 2006, name: 'Montenegro', under: 'Serbia and Montenegro', how: 'part of', page: 'Serbia and Montenegro' },
    { name: 'Montenegro' },
  ],
  Russia: soviet('Russia', 'Russian Soviet Federative Socialist Republic'),
  'Saar Protectorate': [
    { to: 1945, name: 'Germany', page: 'Nazi Germany' },
    { to: 1947, name: 'Germany (French zone)', under: 'France', how: 'occupied by', page: 'Allied-occupied Germany' },
    { to: 1957, name: 'Saar', under: 'France', page: 'Saar Protectorate' },
    { name: 'West Germany' },
  ],
  Serbia: [
    { to: 1992, name: 'Serbia', under: 'Yugoslavia', page: 'Socialist Republic of Serbia' },
    { to: 2006, name: 'Serbia', under: 'Serbia and Montenegro', how: 'part of', page: 'Serbia and Montenegro' },
    { name: 'Serbia' },
  ],
  Slovakia: colony(1993, 'Slovakia', 'Czechoslovakia', 'Slovak Socialist Republic'),
  Slovenia: yugoslav(1991, 'Slovenia', 'Socialist Republic of Slovenia'),
  'South Russia': [
    { to: 1920, name: 'South Russia', page: 'South Russia (1919–1920)' },
    { to: 1922, name: 'Soviet Russia', page: 'Russian Soviet Federative Socialist Republic' },
    { name: 'USSR', page: 'Soviet Union' },
  ],
  USSR: [
    { to: 1922, name: 'Soviet Russia', page: 'Russian Soviet Federative Socialist Republic' },
    { name: 'USSR' },
  ],
  Ukraine: soviet('Ukraine', 'Ukrainian Soviet Socialist Republic', [
    { to: 1920, name: 'Ukraine', page: "Ukrainian People's Republic" },
    { to: 1922, name: 'Ukraine', under: RUSSIA, page: 'Ukrainian Soviet Socialist Republic' },
  ]),
  'United Kingdom of Great Britain and Ireland': surveyed(UK, UK),
  'White Russia': belarus,

  // The Americas and the Pacific
  'Antigua and Barbuda': colony(1981, 'Antigua and Barbuda', UK, 'Antigua and Barbuda'),
  Bahamas: colony(1973, 'Bahamas', UK, 'The Bahamas'),
  Barbados: colony(1966, 'Barbados', UK, 'Barbados'),
  Belize: [
    { to: 1973, name: 'British Honduras', under: UK, page: 'British Honduras' },
    { to: 1981, name: 'Belize', under: UK, page: 'Belize' },
    { name: 'Belize' },
  ],
  Bonaire: [
    { to: ANTILLES_UNTIL, name: 'Netherlands Antilles', under: 'Netherlands', page: 'Netherlands Antilles' },
    { name: 'Bonaire', under: 'Netherlands', page: 'Bonaire' },
  ],
  Curaçao: [
    { to: ANTILLES_UNTIL, name: 'Netherlands Antilles', under: 'Netherlands', page: 'Netherlands Antilles' },
    { name: 'Curaçao', under: 'Netherlands', page: 'Curaçao' },
  ],
  Dominica: colony(1978, 'Dominica', UK, 'Dominica'),
  'Dominican Republic': [
    { to: 1924, name: 'Dominican Republic', under: US, how: 'occupied by', page: 'Military Government of Santo Domingo' },
    { name: 'Dominican Republic' },
  ],
  Fiji: colony(1970, 'Fiji', UK, 'Colony of Fiji'),
  Grenada: colony(1974, 'Grenada', UK, 'Grenada'),
  Guyana: colony(1966, 'British Guiana', UK, 'British Guiana', 'Guyana'),
  Haiti: [
    { to: 1934, name: 'Haiti', under: US, how: 'occupied by', page: 'United States occupation of Haiti' },
    { name: 'Haiti' },
  ],
  Jamaica: colony(1962, 'Jamaica', UK, 'Colony of Jamaica'),
  'Jamaica (UK)': colony(1962, 'Jamaica', UK, 'Colony of Jamaica'),
  'Papua New Guinea': colony(1975, 'Papua and New Guinea', 'Australia', 'Territory of Papua and New Guinea', 'Papua New Guinea'),
  'Saint Kitts and Nevis': colony(1983, 'Saint Kitts and Nevis', UK, 'Saint Kitts and Nevis'),
  'Saint Lucia': colony(1979, 'Saint Lucia', UK, 'Saint Lucia'),
  'Saint Vincent and the Grenadines': colony(1979, 'Saint Vincent and the Grenadines', UK, 'Saint Vincent and the Grenadines'),
  Samoa: [
    { to: 1962, name: 'Western Samoa', under: 'New Zealand', page: 'Territory of Western Samoa' },
    { to: 1997, name: 'Western Samoa' },
    { name: 'Samoa' },
  ],
  Suriname: colony(1975, 'Suriname', 'Netherlands', 'Surinam (Dutch colony)'),
  Tonga: colony(1970, 'Tonga', UK, 'Tonga'),
  Trinidad: colony(1962, 'Trinidad and Tobago', UK, 'Trinidad and Tobago'),
  USA: surveyed(US),
}

/** The period a realm of this name was in, if the table has it. */
const periodOf = (name: string, year: number): Period | undefined =>
  year < FIRST ? undefined : STATUS[name]?.find((p) => p.to === undefined || year < p.to)

export function statusOf({ NAME, SUBJECTO }: Pick<Realm, 'NAME' | 'SUBJECTO'>, year: number): Status {
  const period = periodOf(NAME, year)
  if (period) {
    const { name, under = [], how = 'under', page, note } = period
    // A new name can't use the article matched to the old one.
    return { name, under: [under].flat(), how, page: page ?? (name === NAME ? undefined : name), note }
  }
  // The map's own ruler, by the name that ruler had this year.
  const ruler = periodOf(SUBJECTO, year)?.name ?? SUBJECTO
  return { name: NAME, under: ruler === NAME ? [] : [ruler], how: 'under', page: undefined, note: undefined }
}
