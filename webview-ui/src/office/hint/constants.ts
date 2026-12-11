/** What each piece that opens something says when the mouse is over it (office/hint). Short, no final period. */
export const HINT_LABELS = {
  agenda: 'Agenda: hoy y esta semana',
  directorio: 'Directorio',
  freelance: 'Freelance: buscar trabajo',
  pomodoro: 'Pomodoro',
  frasco: 'Frasco de citas',
  frascoCorcho: 'Corcho de recuerdos',
  frascoCuenta: 'Cuenta para la próxima cita',
  farmacia: 'Farmacia: botiquín',
  farmaciaTomas: 'Farmacia: tomas de hoy',
  farmaciaCompras: 'Farmacia: compras',
  jardinToday: 'Jardín: lo de hoy',
  jardinSupplies: 'Jardín: inventario',
  /** Followed by the plant's name. */
  jardinPlantPrefix: 'Jardín: ',
  musicPlayer: 'Música',
  playlist: 'Playlist del día',
  playlistBin: 'Playlist: esta no',
  ofertas: 'Ofertas',
  decks: 'Decks',
  coleccion: 'Colección de juegos',
  coleccionValuable: 'Tus juegos más valiosos',
  libros: 'Librero',
  comics: 'Cómics y manga',
  bodega: 'Bodega',
  concerts: 'Boletos de conciertos',
  perfil: 'Perfil',
  connections: 'Conexiones',
  usage: 'Uso de Claude',
  board: 'Pizarrón de actividad',
} as const;

/** Where the sign sits from the cursor, CSS px (right of it and a little above, like the GitHub one was). */
export const HINT_OFFSET_X = 14;
export const HINT_OFFSET_Y = -30;
/** Closest the sign gets to the window's edges, CSS px. */
export const HINT_EDGE_MARGIN = 4;
