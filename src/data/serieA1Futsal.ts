import { FutsalRole, KitCollar, KitPattern, PlayerAttributes } from '../types/futsal';

export interface SerieA1ClubSeed {
  id: string;
  name: string;
  shortName: string;
  city: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  numberColor: string;
  crestKey: string;
  kitPattern: KitPattern;
  kitCollar: KitCollar;
}

export interface SerieA1PlayerSeed {
  firstName: string;
  lastName: string;
  age: number;
  role: FutsalRole;
  nationality: string;
  clubId: string;
  clubName: string;
  value: number;
  overall: number;
  shirtNumber: number;
}

export const SERIE_A1_SOURCE_NOTE =
  'Dati stagione 2026/27 Serie A Calcio a 5 Italia (Girone Unico, 14 squadre) da Tuttocampo / Divisione Calcio a 5.';

export const SERIE_A1_PRESET_CONFIG = {
  name: 'Serie A1 Calcio a 5 Italia',
  description:
    'Campionato ufficiale di Serie A1 Futsal italiano 2026/27 (Girone Unico, 14 squadre) con club e giocatori reali tratti da Tuttocampo.',
  primaryColor: '#0B3B8C',
  secondaryColor: '#FFFFFF',
  logoKey: 'trophy',
  maxParticipants: 14,
  initialCredits: 500,
  benchSize: 7,
  halfDurationMinutes: 40,
  doubleRoundRobin: true,
} as const;

export const SERIE_A1_CLUBS: SerieA1ClubSeed[] = [
  {
    id: 'meta_catania',
    name: 'Meta Catania',
    shortName: 'MCT',
    city: 'Catania',
    primaryColor: '#D62828',
    secondaryColor: '#1D4ED8',
    accentColor: '#FFFFFF',
    numberColor: '#FFFFFF',
    crestKey: 'shield',
    kitPattern: 'stripes',
    kitCollar: 'vneck',
  },
  {
    id: 'l84_torino',
    name: 'L84 Torino',
    shortName: 'L84',
    city: 'Volpiano (TO)',
    primaryColor: '#111827',
    secondaryColor: '#16A34A',
    accentColor: '#FFFFFF',
    numberColor: '#FFFFFF',
    crestKey: 'diamond',
    kitPattern: 'sash',
    kitCollar: 'round',
  },
  {
    id: 'feldi_eboli',
    name: 'Feldi Eboli',
    shortName: 'FEL',
    city: 'Eboli (SA)',
    primaryColor: '#DC2626',
    secondaryColor: '#1E3A8A',
    accentColor: '#F59E0B',
    numberColor: '#FFFFFF',
    crestKey: 'flame',
    kitPattern: 'halves',
    kitCollar: 'vneck',
  },
  {
    id: 'napoli_futsal',
    name: 'Napoli Futsal',
    shortName: 'NAP',
    city: 'Napoli',
    primaryColor: '#0284C7',
    secondaryColor: '#FFFFFF',
    accentColor: '#0B3B8C',
    numberColor: '#FFFFFF',
    crestKey: 'star',
    kitPattern: 'solid',
    kitCollar: 'vneck',
  },
  {
    id: 'sandro_abate',
    name: 'Sandro Abate',
    shortName: 'SAB',
    city: 'Avellino',
    primaryColor: '#15803D',
    secondaryColor: '#FFFFFF',
    accentColor: '#052E16',
    numberColor: '#FFFFFF',
    crestKey: 'shield',
    kitPattern: 'stripes_wide',
    kitCollar: 'polo',
  },
  {
    id: 'benevento_5',
    name: 'Benevento 5',
    shortName: 'BEN',
    city: 'Benevento',
    primaryColor: '#FACC15',
    secondaryColor: '#DC2626',
    accentColor: '#111827',
    numberColor: '#111827',
    crestKey: 'crown',
    kitPattern: 'stripes',
    kitCollar: 'round',
  },
  {
    id: 'active_network',
    name: 'Active Network',
    shortName: 'ACT',
    city: 'Viterbo',
    primaryColor: '#0F172A',
    secondaryColor: '#F97316',
    accentColor: '#FFFFFF',
    numberColor: '#FFFFFF',
    crestKey: 'bolt',
    kitPattern: 'chevron',
    kitCollar: 'round',
  },
  {
    id: 'came_treviso',
    name: 'Came Treviso',
    shortName: 'CAM',
    city: 'Treviso',
    primaryColor: '#1E3A8A',
    secondaryColor: '#FFFFFF',
    accentColor: '#38BDF8',
    numberColor: '#FFFFFF',
    crestKey: 'shield',
    kitPattern: 'band_horizontal',
    kitCollar: 'vneck',
  },
  {
    id: 'fortitudo_pomezia',
    name: 'Fortitudo Pomezia',
    shortName: 'POM',
    city: 'Pomezia (RM)',
    primaryColor: '#991B1B',
    secondaryColor: '#1E40AF',
    accentColor: '#FACC15',
    numberColor: '#FFFFFF',
    crestKey: 'trophy',
    kitPattern: 'vertical_center',
    kitCollar: 'round',
  },
  {
    id: 'sala_consilina',
    name: 'Sporting Sala Consilina',
    shortName: 'SSC',
    city: 'Sala Consilina (SA)',
    primaryColor: '#F59E0B',
    secondaryColor: '#16A34A',
    accentColor: '#FFFFFF',
    numberColor: '#111827',
    crestKey: 'star',
    kitPattern: 'pinstripes',
    kitCollar: 'polo',
  },
  {
    id: 'roma_1927',
    name: 'Roma 1927 Futsal',
    shortName: 'ROM',
    city: 'Roma',
    primaryColor: '#7F1D1D',
    secondaryColor: '#F59E0B',
    accentColor: '#FFFFFF',
    numberColor: '#FACC15',
    crestKey: 'crown',
    kitPattern: 'solid',
    kitCollar: 'vneck',
  },
  {
    id: 'petrarca',
    name: 'Vinumitaly Petrarca',
    shortName: 'PET',
    city: 'Padova',
    primaryColor: '#111827',
    secondaryColor: '#FFFFFF',
    accentColor: '#0EA5E9',
    numberColor: '#FFFFFF',
    crestKey: 'shield',
    kitPattern: 'stripes',
    kitCollar: 'polo',
  },
  {
    id: 'defender_giovinazzo',
    name: 'Defender Giovinazzo',
    shortName: 'GIO',
    city: 'Giovinazzo (BA)',
    primaryColor: '#16A34A',
    secondaryColor: '#FFFFFF',
    accentColor: '#14532D',
    numberColor: '#FFFFFF',
    crestKey: 'diamond',
    kitPattern: 'hoops',
    kitCollar: 'round',
  },
  {
    id: 'global_work_capurso',
    name: 'Global Work Capurso',
    shortName: 'CAP',
    city: 'Capurso (BA)',
    primaryColor: '#7C2D12',
    secondaryColor: '#FFFFFF',
    accentColor: '#F97316',
    numberColor: '#FFFFFF',
    crestKey: 'flame',
    kitPattern: 'gradient',
    kitCollar: 'round',
  },
];

// Real 2026/27 Serie A Calcio a 5 Italy players sourced from Tuttocampo / Divisione Calcio a 5
export const SERIE_A1_PLAYERS: SerieA1PlayerSeed[] = [
  // META CATANIA
  { firstName: 'Pedro', lastName: 'Siqueira', age: 28, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'meta_catania', clubName: 'Meta Catania', value: 26, overall: 83, shirtNumber: 1 },
  { firstName: 'Daniele Santo', lastName: 'Dovara', age: 27, role: FutsalRole.POR, nationality: 'Italia', clubId: 'meta_catania', clubName: 'Meta Catania', value: 20, overall: 79, shirtNumber: 12 },
  { firstName: 'Carmelo', lastName: 'Musumeci', age: 35, role: FutsalRole.UNI, nationality: 'Italia', clubId: 'meta_catania', clubName: 'Meta Catania', value: 38, overall: 88, shirtNumber: 22 },
  { firstName: 'Rafael', lastName: 'Fits', age: 34, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'meta_catania', clubName: 'Meta Catania', value: 40, overall: 89, shirtNumber: 9 },
  { firstName: 'Michele', lastName: 'Podda', age: 26, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'meta_catania', clubName: 'Meta Catania', value: 30, overall: 84, shirtNumber: 10 },
  { firstName: 'Giovanni', lastName: 'Pulvirenti', age: 30, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'meta_catania', clubName: 'Meta Catania', value: 31, overall: 84, shirtNumber: 7 },
  { firstName: 'Maurizio', lastName: 'Silvestri', age: 27, role: FutsalRole.ULT, nationality: 'Italia', clubId: 'meta_catania', clubName: 'Meta Catania', value: 24, overall: 80, shirtNumber: 4 },
  { firstName: 'Henry', lastName: 'Alamikkotervo', age: 25, role: FutsalRole.PIV, nationality: 'Finlandia', clubId: 'meta_catania', clubName: 'Meta Catania', value: 27, overall: 82, shirtNumber: 11 },
  { firstName: 'Brandon', lastName: 'Diaz', age: 30, role: FutsalRole.LAT, nationality: 'Spagna', clubId: 'meta_catania', clubName: 'Meta Catania', value: 26, overall: 81, shirtNumber: 8 },
  { firstName: 'Albertico', lastName: 'Lahuerta', age: 22, role: FutsalRole.LAT, nationality: 'Spagna', clubId: 'meta_catania', clubName: 'Meta Catania', value: 24, overall: 79, shirtNumber: 14 },
  { firstName: 'Lucas', lastName: 'Luquinhas', age: 32, role: FutsalRole.ULT, nationality: 'Brasile', clubId: 'meta_catania', clubName: 'Meta Catania', value: 29, overall: 83, shirtNumber: 5 },

  // L84 TORINO
  { firstName: 'Carlos Henrique', lastName: 'Dal Cin', age: 32, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'l84_torino', clubName: 'L84 Torino', value: 30, overall: 85, shirtNumber: 1 },
  { firstName: 'Henrique', lastName: 'Barbieri', age: 24, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'l84_torino', clubName: 'L84 Torino', value: 20, overall: 78, shirtNumber: 12 },
  { firstName: 'Maximiliano', lastName: 'Rescia', age: 39, role: FutsalRole.ULT, nationality: 'Argentina', clubId: 'l84_torino', clubName: 'L84 Torino', value: 32, overall: 85, shirtNumber: 4 },
  { firstName: 'Murilo', lastName: 'Schiochet', age: 33, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'l84_torino', clubName: 'L84 Torino', value: 33, overall: 85, shirtNumber: 7 },
  { firstName: 'Giuliano', lastName: 'Fortini', age: 30, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'l84_torino', clubName: 'L84 Torino', value: 32, overall: 84, shirtNumber: 10 },
  { firstName: 'Francesco', lastName: 'Liberti', age: 29, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'l84_torino', clubName: 'L84 Torino', value: 29, overall: 83, shirtNumber: 8 },
  { firstName: 'Julio', lastName: 'De Oliveira', age: 35, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'l84_torino', clubName: 'L84 Torino', value: 37, overall: 87, shirtNumber: 9 },
  { firstName: 'Gilvan', lastName: 'Ferreira', age: 28, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'l84_torino', clubName: 'L84 Torino', value: 27, overall: 82, shirtNumber: 19 },
  { firstName: 'José Antonio', lastName: 'Josiko', age: 34, role: FutsalRole.LAT, nationality: 'Spagna', clubId: 'l84_torino', clubName: 'L84 Torino', value: 28, overall: 82, shirtNumber: 11 },
  { firstName: 'Lucas', lastName: 'Siqueira', age: 26, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'l84_torino', clubName: 'L84 Torino', value: 26, overall: 81, shirtNumber: 6 },
  { firstName: 'Matheus', lastName: 'Dias', age: 27, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'l84_torino', clubName: 'L84 Torino', value: 25, overall: 80, shirtNumber: 14 },

  // FELDI EBOLI
  { firstName: 'Lorenzo', lastName: 'Pietrangelo', age: 31, role: FutsalRole.POR, nationality: 'Italia', clubId: 'feldi_eboli', clubName: 'Feldi Eboli', value: 27, overall: 83, shirtNumber: 1 },
  { firstName: 'Breno', lastName: 'Bertoline', age: 26, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'feldi_eboli', clubName: 'Feldi Eboli', value: 21, overall: 79, shirtNumber: 12 },
  { firstName: 'Venâncio', lastName: 'Baldasso', age: 30, role: FutsalRole.ULT, nationality: 'Italia', clubId: 'feldi_eboli', clubName: 'Feldi Eboli', value: 33, overall: 86, shirtNumber: 5 },
  { firstName: 'Felipe', lastName: 'Echavarria', age: 30, role: FutsalRole.PIV, nationality: 'Colombia', clubId: 'feldi_eboli', clubName: 'Feldi Eboli', value: 35, overall: 86, shirtNumber: 9 },
  { firstName: 'Emiliano', lastName: 'Gastaldo', age: 28, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'feldi_eboli', clubName: 'Feldi Eboli', value: 28, overall: 82, shirtNumber: 7 },
  { firstName: 'Giuseppe', lastName: 'Lavrendi', age: 25, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'feldi_eboli', clubName: 'Feldi Eboli', value: 22, overall: 78, shirtNumber: 11 },
  { firstName: 'Riccardo', lastName: 'Siddi', age: 27, role: FutsalRole.UNI, nationality: 'Italia', clubId: 'feldi_eboli', clubName: 'Feldi Eboli', value: 25, overall: 80, shirtNumber: 8 },
  { firstName: 'Lucas', lastName: 'Braga', age: 26, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'feldi_eboli', clubName: 'Feldi Eboli', value: 27, overall: 82, shirtNumber: 10 },

  // NAPOLI FUTSAL
  { firstName: 'Thiago', lastName: 'Guitta', age: 39, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 34, overall: 88, shirtNumber: 14 },
  { firstName: 'Joao Carlos', lastName: 'Timm', age: 28, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 22, overall: 80, shirtNumber: 18 },
  { firstName: 'Wesley', lastName: 'Bocão', age: 34, role: FutsalRole.ULT, nationality: 'Brasile', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 31, overall: 84, shirtNumber: 4 },
  { firstName: 'Fernando', lastName: 'Perugino', age: 28, role: FutsalRole.ULT, nationality: 'Italia', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 25, overall: 80, shirtNumber: 6 },
  { firstName: 'Javier Adolfo', lastName: 'Salas', age: 33, role: FutsalRole.LAT, nationality: 'Paraguay', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 36, overall: 87, shirtNumber: 10 },
  { firstName: 'Attilio', lastName: 'Arillo', age: 30, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 28, overall: 82, shirtNumber: 9 },
  { firstName: 'Luis Felipe', lastName: 'Turmena', age: 35, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 34, overall: 86, shirtNumber: 17 },
  { firstName: 'Paulo César', lastName: 'Pauleta', age: 32, role: FutsalRole.LAT, nationality: 'Portogallo', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 31, overall: 84, shirtNumber: 20 },
  { firstName: 'Guilherme', lastName: 'Guilhermão', age: 29, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 35, overall: 86, shirtNumber: 8 },
  { firstName: 'Hugo Miguel', lastName: 'Neves', age: 28, role: FutsalRole.PIV, nationality: 'Portogallo', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 30, overall: 83, shirtNumber: 32 },
  { firstName: 'Leonardo', lastName: 'Micheletto', age: 26, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 26, overall: 81, shirtNumber: 77 },
  { firstName: 'Luis Henrique', lastName: 'Bortoletto', age: 25, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'napoli_futsal', clubName: 'Napoli Futsal', value: 24, overall: 79, shirtNumber: 66 },

  // SANDRO ABATE
  { firstName: 'Jurij', lastName: 'Bellobuono', age: 28, role: FutsalRole.POR, nationality: 'Italia', clubId: 'sandro_abate', clubName: 'Sandro Abate', value: 29, overall: 84, shirtNumber: 1 },
  { firstName: 'Raffaele', lastName: 'Vitiello', age: 24, role: FutsalRole.POR, nationality: 'Italia', clubId: 'sandro_abate', clubName: 'Sandro Abate', value: 18, overall: 75, shirtNumber: 12 },
  { firstName: 'Leandro', lastName: 'Cuzzolino', age: 39, role: FutsalRole.UNI, nationality: 'Argentina', clubId: 'sandro_abate', clubName: 'Sandro Abate', value: 35, overall: 87, shirtNumber: 10 },
  { firstName: 'Cristian', lastName: 'Borruto', age: 39, role: FutsalRole.LAT, nationality: 'Argentina', clubId: 'sandro_abate', clubName: 'Sandro Abate', value: 33, overall: 85, shirtNumber: 7 },
  { firstName: 'Marcelo', lastName: 'Marcelinho', age: 29, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'sandro_abate', clubName: 'Sandro Abate', value: 32, overall: 84, shirtNumber: 9 },
  { firstName: 'Renzo', lastName: 'Grasso', age: 28, role: FutsalRole.ULT, nationality: 'Italia', clubId: 'sandro_abate', clubName: 'Sandro Abate', value: 25, overall: 80, shirtNumber: 4 },
  { firstName: 'Massimo', lastName: 'De Luca', age: 31, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'sandro_abate', clubName: 'Sandro Abate', value: 27, overall: 82, shirtNumber: 11 },

  // BENEVENTO 5
  { firstName: 'Riccardo', lastName: 'Ditano', age: 28, role: FutsalRole.POR, nationality: 'Italia', clubId: 'benevento_5', clubName: 'Benevento 5', value: 20, overall: 78, shirtNumber: 1 },
  { firstName: 'Germano', lastName: 'Montefalcone', age: 32, role: FutsalRole.POR, nationality: 'Italia', clubId: 'benevento_5', clubName: 'Benevento 5', value: 19, overall: 77, shirtNumber: 12 },
  { firstName: 'Agustin', lastName: 'Sosa', age: 31, role: FutsalRole.ULT, nationality: 'Argentina', clubId: 'benevento_5', clubName: 'Benevento 5', value: 24, overall: 80, shirtNumber: 4 },
  { firstName: 'Paulo', lastName: 'Pelezinho', age: 29, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'benevento_5', clubName: 'Benevento 5', value: 28, overall: 83, shirtNumber: 26 },
  { firstName: 'Rafael', lastName: 'Rafinha', age: 33, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'benevento_5', clubName: 'Benevento 5', value: 27, overall: 82, shirtNumber: 10 },
  { firstName: 'Gonzalo', lastName: 'Pires', age: 32, role: FutsalRole.LAT, nationality: 'Argentina', clubId: 'benevento_5', clubName: 'Benevento 5', value: 24, overall: 80, shirtNumber: 7 },
  { firstName: 'Matheus', lastName: 'Barichello', age: 31, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'benevento_5', clubName: 'Benevento 5', value: 24, overall: 79, shirtNumber: 8 },
  { firstName: 'Nicolas', lastName: 'Lamas', age: 32, role: FutsalRole.PIV, nationality: 'Uruguay', clubId: 'benevento_5', clubName: 'Benevento 5', value: 26, overall: 81, shirtNumber: 9 },
  { firstName: 'Guilherme', lastName: 'Gui', age: 35, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'benevento_5', clubName: 'Benevento 5', value: 25, overall: 80, shirtNumber: 19 },
  { firstName: 'Umberto', lastName: 'Caruso', age: 33, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'benevento_5', clubName: 'Benevento 5', value: 21, overall: 78, shirtNumber: 11 },
  { firstName: 'Emanuele', lastName: 'Volonnino', age: 34, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'benevento_5', clubName: 'Benevento 5', value: 19, overall: 76, shirtNumber: 6 },

  // ACTIVE NETWORK VITERBO
  { firstName: 'Daniele', lastName: 'Ducci', age: 28, role: FutsalRole.POR, nationality: 'Italia', clubId: 'active_network', clubName: 'Active Network', value: 22, overall: 79, shirtNumber: 1 },
  { firstName: 'Filippo', lastName: 'Braconcini', age: 28, role: FutsalRole.POR, nationality: 'Italia', clubId: 'active_network', clubName: 'Active Network', value: 17, overall: 74, shirtNumber: 12 },
  { firstName: 'Pau', lastName: 'Recasens', age: 27, role: FutsalRole.ULT, nationality: 'Spagna', clubId: 'active_network', clubName: 'Active Network', value: 25, overall: 80, shirtNumber: 4 },
  { firstName: 'Gabriel', lastName: 'Pina', age: 29, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'active_network', clubName: 'Active Network', value: 25, overall: 81, shirtNumber: 7 },
  { firstName: 'Giuseppe', lastName: 'Curri', age: 34, role: FutsalRole.ULT, nationality: 'Italia', clubId: 'active_network', clubName: 'Active Network', value: 21, overall: 78, shirtNumber: 5 },
  { firstName: 'Nicola', lastName: 'Degan', age: 26, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'active_network', clubName: 'Active Network', value: 20, overall: 77, shirtNumber: 8 },
  { firstName: 'Javier', lastName: 'Chino', age: 35, role: FutsalRole.PIV, nationality: 'Spagna', clubId: 'active_network', clubName: 'Active Network', value: 32, overall: 85, shirtNumber: 9 },
  { firstName: 'Vinicius', lastName: 'Calvanese', age: 25, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'active_network', clubName: 'Active Network', value: 25, overall: 80, shirtNumber: 11 },
  { firstName: 'Lorenzo', lastName: 'Kullani', age: 23, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'active_network', clubName: 'Active Network', value: 19, overall: 76, shirtNumber: 14 },

  // CAME TREVISO
  { firstName: 'Alessandro', lastName: 'Fior', age: 29, role: FutsalRole.POR, nationality: 'Italia', clubId: 'came_treviso', clubName: 'Came Treviso', value: 22, overall: 79, shirtNumber: 1 },
  { firstName: 'Leonardo', lastName: 'Politano', age: 23, role: FutsalRole.POR, nationality: 'Italia', clubId: 'came_treviso', clubName: 'Came Treviso', value: 16, overall: 73, shirtNumber: 95 },
  { firstName: 'Giancarlos', lastName: 'Antoniazzi', age: 31, role: FutsalRole.ULT, nationality: 'Brasile', clubId: 'came_treviso', clubName: 'Came Treviso', value: 25, overall: 81, shirtNumber: 5 },
  { firstName: 'Arlan Pablo', lastName: 'Japa Vieira', age: 33, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'came_treviso', clubName: 'Came Treviso', value: 30, overall: 84, shirtNumber: 12 },
  { firstName: 'Jhonatan', lastName: 'Linhares', age: 28, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'came_treviso', clubName: 'Came Treviso', value: 26, overall: 81, shirtNumber: 11 },
  { firstName: 'Geremia', lastName: 'Bui', age: 25, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'came_treviso', clubName: 'Came Treviso', value: 21, overall: 78, shirtNumber: 7 },
  { firstName: 'Fahd', lastName: 'Yamoul', age: 24, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'came_treviso', clubName: 'Came Treviso', value: 20, overall: 77, shirtNumber: 24 },
  { firstName: 'Matteo', lastName: 'Gargantini', age: 27, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'came_treviso', clubName: 'Came Treviso', value: 24, overall: 80, shirtNumber: 96 },
  { firstName: 'Luiz', lastName: 'Luizinho', age: 29, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'came_treviso', clubName: 'Came Treviso', value: 25, overall: 80, shirtNumber: 10 },
  { firstName: 'André', lastName: 'Ferreira', age: 28, role: FutsalRole.UNI, nationality: 'Portogallo', clubId: 'came_treviso', clubName: 'Came Treviso', value: 24, overall: 79, shirtNumber: 8 },

  // FORTITUDO POMEZIA
  { firstName: 'Francesco', lastName: 'Molitierno', age: 37, role: FutsalRole.POR, nationality: 'Italia', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 26, overall: 82, shirtNumber: 1 },
  { firstName: 'Alessandro', lastName: 'Bonci', age: 22, role: FutsalRole.POR, nationality: 'Italia', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 16, overall: 73, shirtNumber: 12 },
  { firstName: 'Pablo', lastName: 'Taborda', age: 40, role: FutsalRole.ULT, nationality: 'Argentina', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 30, overall: 84, shirtNumber: 4 },
  { firstName: 'Eduardo', lastName: 'Dudù', age: 28, role: FutsalRole.ULT, nationality: 'Brasile', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 25, overall: 80, shirtNumber: 5 },
  { firstName: 'Juliao', lastName: 'Murilo', age: 30, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 26, overall: 81, shirtNumber: 10 },
  { firstName: 'Michal', lastName: 'Raubo', age: 27, role: FutsalRole.UNI, nationality: 'Polonia', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 24, overall: 79, shirtNumber: 8 },
  { firstName: 'Daniele', lastName: 'Gattarelli', age: 26, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 21, overall: 78, shirtNumber: 7 },
  { firstName: 'Christopher', lastName: 'Cutrupi', age: 25, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 21, overall: 78, shirtNumber: 14 },
  { firstName: 'Matteus', lastName: 'Reinaldi', age: 29, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 24, overall: 80, shirtNumber: 11 },
  { firstName: 'Federico', lastName: 'Barra', age: 28, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 24, overall: 80, shirtNumber: 9 },
  { firstName: 'Pedro', lastName: 'Toro Garcia', age: 31, role: 'PIV' as FutsalRole, nationality: 'Spagna', clubId: 'fortitudo_pomezia', clubName: 'Fortitudo Pomezia', value: 28, overall: 83, shirtNumber: 19 },

  // SPORTING SALA CONSILINA
  { firstName: 'Deividi', lastName: 'Deivao', age: 29, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 24, overall: 80, shirtNumber: 20 },
  { firstName: 'Erick', lastName: 'Nossal', age: 27, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 20, overall: 77, shirtNumber: 21 },
  { firstName: 'Diego', lastName: 'Carducci', age: 26, role: FutsalRole.ULT, nationality: 'Italia', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 21, overall: 78, shirtNumber: 2 },
  { firstName: 'Simone', lastName: 'Foti', age: 25, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 20, overall: 77, shirtNumber: 3 },
  { firstName: 'Lorenzo', lastName: 'Guerra', age: 24, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 20, overall: 77, shirtNumber: 7 },
  { firstName: 'Walex', lastName: 'Raimundo', age: 28, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 25, overall: 80, shirtNumber: 9 },
  { firstName: 'Igor', lastName: 'Dos Santos', age: 29, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 26, overall: 81, shirtNumber: 17 },
  { firstName: 'Italo', lastName: 'Rossetti', age: 30, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 25, overall: 80, shirtNumber: 4 },
  { firstName: 'Leo', lastName: 'Brunelli', age: 29, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 26, overall: 81, shirtNumber: 11 },
  { firstName: 'Felipe', lastName: 'Felipinho', age: 27, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'sala_consilina', clubName: 'Sporting Sala Consilina', value: 24, overall: 80, shirtNumber: 10 },

  // ROMA 1927 FUTSAL
  { firstName: 'Nicolas', lastName: 'Sarmiento', age: 34, role: FutsalRole.POR, nationality: 'Argentina', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 33, overall: 87, shirtNumber: 1 },
  { firstName: 'Emanuele', lastName: 'Fionchetti', age: 20, role: FutsalRole.POR, nationality: 'Italia', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 15, overall: 72, shirtNumber: 3 },
  { firstName: 'Fabricio', lastName: 'Calderolli', age: 40, role: FutsalRole.UNI, nationality: 'Italia', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 28, overall: 83, shirtNumber: 11 },
  { firstName: 'Rodolfo', lastName: 'Fortino', age: 43, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 29, overall: 84, shirtNumber: 20 },
  { firstName: 'Cainan', lastName: 'De Oliveira', age: 36, role: FutsalRole.ULT, nationality: 'Brasile', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 28, overall: 83, shirtNumber: 33 },
  { firstName: 'Antonino', lastName: 'Isgrò', age: 24, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 26, overall: 81, shirtNumber: 10 },
  { firstName: 'Besart', lastName: 'Seferi', age: 22, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 21, overall: 78, shirtNumber: 7 },
  { firstName: 'Gabriel', lastName: 'Pina', age: 33, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 25, overall: 80, shirtNumber: 23 },
  { firstName: 'Matheus', lastName: 'Sacon', age: 37, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 26, overall: 81, shirtNumber: 89 },
  { firstName: 'Paulo Marcelo', lastName: 'Da Melo', age: 19, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'roma_1927', clubName: 'Roma 1927 Futsal', value: 18, overall: 75, shirtNumber: 13 },

  // VINUMITALY PETRARCA
  { firstName: 'Daniele', lastName: 'Feverati', age: 28, role: FutsalRole.POR, nationality: 'Italia', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 21, overall: 78, shirtNumber: 1 },
  { firstName: 'Roberto', lastName: 'Furlan', age: 19, role: FutsalRole.POR, nationality: 'Italia', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 14, overall: 70, shirtNumber: 12 },
  { firstName: 'Victor', lastName: 'Mello', age: 36, role: FutsalRole.ULT, nationality: 'Brasile', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 26, overall: 82, shirtNumber: 4 },
  { firstName: 'Rafinha', lastName: 'Novaes', age: 38, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 26, overall: 81, shirtNumber: 10 },
  { firstName: 'Antonio', lastName: 'Molaro', age: 28, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 24, overall: 79, shirtNumber: 7 },
  { firstName: 'Diohan', lastName: 'Barbieri', age: 29, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 25, overall: 80, shirtNumber: 8 },
  { firstName: 'Thomas', lastName: 'Minatel', age: 21, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 18, overall: 75, shirtNumber: 14 },
  { firstName: 'Francesco', lastName: 'Mascambruni', age: 19, role: FutsalRole.ULT, nationality: 'Italia', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 16, overall: 73, shirtNumber: 5 },
  { firstName: 'Alessandro', lastName: 'Gallocchio', age: 19, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'petrarca', clubName: 'Vinumitaly Petrarca', value: 17, overall: 74, shirtNumber: 9 },

  // DEFENDER GIOVINAZZO
  { firstName: 'Thiago', lastName: 'Perez', age: 29, role: FutsalRole.POR, nationality: 'Brasile', clubId: 'defender_giovinazzo', clubName: 'Defender Giovinazzo', value: 21, overall: 78, shirtNumber: 20 },
  { firstName: 'Fabrizio', lastName: 'Rafanelli', age: 26, role: FutsalRole.POR, nationality: 'Italia', clubId: 'defender_giovinazzo', clubName: 'Defender Giovinazzo', value: 16, overall: 73, shirtNumber: 12 },
  { firstName: 'Angelo', lastName: 'Piscitelli', age: 27, role: FutsalRole.ULT, nationality: 'Italia', clubId: 'defender_giovinazzo', clubName: 'Defender Giovinazzo', value: 20, overall: 77, shirtNumber: 8 },
  { firstName: 'Lucas', lastName: 'Baroni', age: 28, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'defender_giovinazzo', clubName: 'Defender Giovinazzo', value: 23, overall: 79, shirtNumber: 7 },
  { firstName: 'Flavio', lastName: 'Fanfulla', age: 26, role: FutsalRole.PIV, nationality: 'Italia', clubId: 'defender_giovinazzo', clubName: 'Defender Giovinazzo', value: 21, overall: 78, shirtNumber: 9 },
  { firstName: 'Bernardo', lastName: 'Difonzo', age: 24, role: FutsalRole.UNI, nationality: 'Italia', clubId: 'defender_giovinazzo', clubName: 'Defender Giovinazzo', value: 19, overall: 76, shirtNumber: 10 },
  { firstName: 'Mateus', lastName: 'Barbosa', age: 27, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'defender_giovinazzo', clubName: 'Defender Giovinazzo', value: 22, overall: 78, shirtNumber: 11 },

  // GLOBAL WORK CAPURSO
  { firstName: 'Giuseppe', lastName: 'Micoli', age: 34, role: FutsalRole.POR, nationality: 'Italia', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 22, overall: 79, shirtNumber: 1 },
  { firstName: 'Giuseppe', lastName: 'Di Ciaula', age: 38, role: FutsalRole.POR, nationality: 'Italia', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 17, overall: 74, shirtNumber: 12 },
  { firstName: 'Eduardo', lastName: 'Dudu Taborda', age: 27, role: FutsalRole.ULT, nationality: 'Brasile', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 23, overall: 79, shirtNumber: 4 },
  { firstName: 'Pedrinho', lastName: 'Guedes', age: 30, role: FutsalRole.LAT, nationality: 'Brasile', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 24, overall: 80, shirtNumber: 10 },
  { firstName: 'Nico', lastName: 'Lachaga', age: 31, role: FutsalRole.LAT, nationality: 'Argentina', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 22, overall: 78, shirtNumber: 7 },
  { firstName: 'Guido', lastName: 'Grandinetti', age: 32, role: FutsalRole.LAT, nationality: 'Italia', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 20, overall: 77, shirtNumber: 8 },
  { firstName: 'Gabriel', lastName: 'Darici', age: 31, role: FutsalRole.LAT, nationality: 'Argentina', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 21, overall: 78, shirtNumber: 11 },
  { firstName: 'Juan Cruz', lastName: 'Perri', age: 35, role: FutsalRole.UNI, nationality: 'Argentina', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 22, overall: 78, shirtNumber: 6 },
  { firstName: 'Arthur', lastName: 'Limone', age: 28, role: FutsalRole.UNI, nationality: 'Brasile', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 20, overall: 77, shirtNumber: 14 },
  { firstName: 'Lucas', lastName: 'Luiquinhas', age: 23, role: FutsalRole.PIV, nationality: 'Brasile', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 21, overall: 77, shirtNumber: 9 },
  { firstName: 'Youssef', lastName: 'Zeggani', age: 28, role: FutsalRole.PIV, nationality: 'Marocco', clubId: 'global_work_capurso', clubName: 'Global Work Capurso', value: 20, overall: 76, shirtNumber: 19 },
];

function clampAttr(v: number): number {
  return Math.max(40, Math.min(99, Math.round(v)));
}

export function buildAttributesForRole(role: FutsalRole, overall: number): PlayerAttributes {
  switch (role) {
    case FutsalRole.POR:
      return {
        pace: clampAttr(overall - 14),
        shooting: clampAttr(overall - 30),
        passing: clampAttr(overall - 4),
        dribbling: clampAttr(overall - 18),
        defending: clampAttr(overall + 4),
        stamina: clampAttr(overall - 3),
      };
    case FutsalRole.ULT:
      return {
        pace: clampAttr(overall - 3),
        shooting: clampAttr(overall - 7),
        passing: clampAttr(overall + 2),
        dribbling: clampAttr(overall - 5),
        defending: clampAttr(overall + 5),
        stamina: clampAttr(overall + 1),
      };
    case FutsalRole.LAT:
      return {
        pace: clampAttr(overall + 4),
        shooting: clampAttr(overall - 1),
        passing: clampAttr(overall + 1),
        dribbling: clampAttr(overall + 3),
        defending: clampAttr(overall - 10),
        stamina: clampAttr(overall + 2),
      };
    case FutsalRole.PIV:
      return {
        pace: clampAttr(overall - 4),
        shooting: clampAttr(overall + 5),
        passing: clampAttr(overall - 6),
        dribbling: clampAttr(overall - 1),
        defending: clampAttr(overall - 16),
        stamina: clampAttr(overall - 2),
      };
    case FutsalRole.UNI:
    default:
      return {
        pace: clampAttr(overall + 1),
        shooting: clampAttr(overall),
        passing: clampAttr(overall + 2),
        dribbling: clampAttr(overall + 1),
        defending: clampAttr(overall - 2),
        stamina: clampAttr(overall + 3),
      };
  }
}
