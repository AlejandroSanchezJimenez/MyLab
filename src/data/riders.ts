export interface RiderLivery {
  id: string;
  team: string;
  name: string;
  bikeName: string;
  number: string;
  primaryColor: string;    // Main brand color (tank, upper fairing, front wing)
  secondaryColor: string;  // Belly pan / secondary stripe
  baseColor: string;       // Mid-fairing base
  accentColor: string;     // Highlights / decals / wind tunnel glow
  numberColor: string;     // Race number fill
  numberStroke: string;    // Race number outline
  brandText: string;       // Upper fairing text
  sponsorMain: string;     // Mid-fairing main sponsor
  sponsorSub: string;      // Belly pan sponsor
  hasMonsterClaws?: boolean;
  isRepsol?: boolean;
  rimColor?: string;
  frameColor?: string;
}

export const MOTOGP_RIDERS: RiderLivery[] = [
  // DUCATI LENOVO TEAM
  {
    id: 'bagnaia-63',
    team: 'DUCATI LENOVO TEAM',
    name: 'PECCO BAGNAIA',
    bikeName: 'DUCATI DESMOSEDICI GP',
    number: '63',
    primaryColor: '#d90416',
    secondaryColor: '#b80010',
    baseColor: '#141418',
    accentColor: '#ff2a3c',
    numberColor: '#ff1828',
    numberStroke: '#ffffff',
    brandText: 'DUCATI',
    sponsorMain: 'LENOVO',
    sponsorSub: 'SHELL',
  },
  {
    id: 'marquez-ducati-93',
    team: 'DUCATI LENOVO TEAM',
    name: 'MARC MÁRQUEZ',
    bikeName: 'DUCATI DESMOSEDICI GP',
    number: '93',
    primaryColor: '#d90416',
    secondaryColor: '#99000d',
    baseColor: '#111216',
    accentColor: '#ff1e2d',
    numberColor: '#ffffff',
    numberStroke: '#d90416',
    brandText: 'DUCATI',
    sponsorMain: 'LENOVO',
    sponsorSub: 'RED BULL',
  },

  // MONSTER ENERGY YAMAHA MOTOGP
  {
    id: 'quartararo-20',
    team: 'MONSTER ENERGY YAMAHA',
    name: 'FABIO QUARTARARO',
    bikeName: 'YAMAHA YZR-M1',
    number: '20',
    primaryColor: '#0042d6',
    secondaryColor: '#003ed0',
    baseColor: '#0d1016',
    accentColor: '#76ff03',
    numberColor: '#ff1834',
    numberStroke: '#ffffff',
    brandText: 'YAMAHA',
    sponsorMain: 'MONSTER',
    sponsorSub: 'ENEOS',
    hasMonsterClaws: true,
  },
  {
    id: 'rossi-46',
    team: 'MONSTER ENERGY YAMAHA',
    name: 'VALENTINO ROSSI',
    bikeName: 'YAMAHA YZR-M1',
    number: '46',
    primaryColor: '#0048e8',
    secondaryColor: '#0036b8',
    baseColor: '#0d111a',
    accentColor: '#e6ff00',
    numberColor: '#e6ff00',
    numberStroke: '#0b0e14',
    brandText: 'YAMAHA',
    sponsorMain: 'VR | 46',
    sponsorSub: 'MOVISTAR',
    hasMonsterClaws: true,
  },

  // APRILIA RACING
  {
    id: 'martin-89',
    team: 'APRILIA RACING',
    name: 'JORGE MARTÍN',
    bikeName: 'APRILIA RS-GP',
    number: '89',
    primaryColor: '#181820',
    secondaryColor: '#7c2ae8',
    baseColor: '#0c0d12',
    accentColor: '#ff1e42',
    numberColor: '#ffffff',
    numberStroke: '#ff1e42',
    brandText: 'APRILIA',
    sponsorMain: 'APRILIA',
    sponsorSub: 'CASTROL',
  },
  {
    id: 'bezzecchi-72',
    team: 'APRILIA RACING',
    name: 'MARCO BEZZECCHI',
    bikeName: 'APRILIA RS-GP',
    number: '72',
    primaryColor: '#181820',
    secondaryColor: '#7c2ae8',
    baseColor: '#0c0d12',
    accentColor: '#e6ff00',
    numberColor: '#e6ff00',
    numberStroke: '#181820',
    brandText: 'APRILIA',
    sponsorMain: 'APRILIA',
    sponsorSub: 'CASTROL',
  },

  // RED BULL KTM FACTORY RACING
  {
    id: 'acosta-37',
    team: 'RED BULL KTM FACTORY',
    name: 'PEDRO ACOSTA',
    bikeName: 'KTM RC16',
    number: '37',
    primaryColor: '#ff6200',
    secondaryColor: '#0c1c3d',
    baseColor: '#0e1930',
    accentColor: '#ff6200',
    numberColor: '#ff6200',
    numberStroke: '#ffffff',
    brandText: 'KTM',
    sponsorMain: 'RED BULL',
    sponsorSub: 'MOTOREX',
  },
  {
    id: 'binder-33',
    team: 'RED BULL KTM FACTORY',
    name: 'BRAD BINDER',
    bikeName: 'KTM RC16',
    number: '33',
    primaryColor: '#ff6200',
    secondaryColor: '#0c1c3d',
    baseColor: '#0e1930',
    accentColor: '#ff2a3c',
    numberColor: '#ffffff',
    numberStroke: '#ff6200',
    brandText: 'KTM',
    sponsorMain: 'RED BULL',
    sponsorSub: 'MOTOREX',
  },

  // REPSOL HONDA TEAM (LEGENDS)
  {
    id: 'marquez-honda-93',
    team: 'REPSOL HONDA TEAM',
    name: 'MARC MÁRQUEZ',
    bikeName: 'REPSOL HONDA RC213V',
    number: '93',
    primaryColor: '#ff7300',
    secondaryColor: '#0c1844',
    baseColor: '#ffffff',
    accentColor: '#e61919',
    numberColor: '#ffffff',
    numberStroke: '#111827',
    brandText: 'HRC',
    sponsorMain: 'REPSOL',
    sponsorSub: 'Red Bull',
    isRepsol: true,
    rimColor: '#ff5e00',
    frameColor: '#b8c2d0',
  },
  {
    id: 'pedrosa-26',
    team: 'REPSOL HONDA TEAM',
    name: 'DANI PEDROSA',
    bikeName: 'REPSOL HONDA RC213V',
    number: '26',
    primaryColor: '#ff7300',
    secondaryColor: '#0c1844',
    baseColor: '#ffffff',
    accentColor: '#e61919',
    numberColor: '#ffffff',
    numberStroke: '#0c1844',
    brandText: 'HRC',
    sponsorMain: 'REPSOL',
    sponsorSub: 'Red Bull',
    isRepsol: true,
    rimColor: '#ff5e00',
    frameColor: '#b8c2d0',
  },
];
