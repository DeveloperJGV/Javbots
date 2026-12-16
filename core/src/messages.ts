/**
 * AUTO-GENERATED FROM core/asyncapi.yaml. DO NOT EDIT MANUALLY.
 *
 * Run `npm run asyncapi:generate` to regenerate.
 *
 * Source of truth: the yaml at core/asyncapi.yaml.
 * Editors and clients in any language can consume the spec directly.
 */

export type ServerMessage =
  | ProviderCapabilities
  | AgentCreated
  | AgentClosed
  | AgentSelected
  | ExistingAgents
  | AgentStatus
  | AgentToolStart
  | AgentToolDone
  | AgentToolsClear
  | AgentToolPermission
  | AgentToolPermissionClear
  | AgentAttention
  | SubagentToolStart
  | SubagentToolDone
  | SubagentClear
  | SubagentToolPermission
  | AgentTeamInfo
  | AgentContextUsage
  | LayoutLoaded
  | OfficesLoaded
  | OfficeAccess
  | FurnitureAssetsLoaded
  | CharacterSpritesLoaded
  | PetSpritesLoaded
  | FloorTilesLoaded
  | WallTilesLoaded
  | CarpetTilesLoaded
  | SettingsLoaded
  | HooksStatus
  | HooksConsentRequest
  | ExternalAssetDirectoriesUpdated
  | AreaMappingsLoaded
  | WorkspaceFolders
  | AgentDiagnostics
  | MusicNowPlaying
  | MusicStatus
  | MusicLyrics
  | PlaylistStatus
  | RuedaStatus
  | UsageStatus
  | HerdrTabLabels
  | GithubStatus
  | GithubNotice
  | ConcertsStatus
  | AgendaStatus
  | JardinStatus
  | HumoStatus
  | PomodoroStatus
  | FrascoStatus
  | FarmaciaStatus
  | PerfilStatus
  | MandoStatus
  | EstudioStatus
  | SearchRoomStatus
  | FreelanceStatus
  | ConnectionsStatus
  | OfertasStatus
  | OfertasResults
  | OfertasAsistenteEstado
  | OfertasAsistenteResultado
  | DecksStatus
  | DecksSearchResults
  | DecksCardInfo
  | DecksImportResult
  | ColeccionStatus
  | ColeccionResult
  | LibrosStatus
  | LibrosResult
  | LibrosLookupResult
  | ComicsStatus
  | ComicsResult
  | ComicsLookupResult
  | AccesosStatus;

export type ClientMessage =
  | WebviewReady
  | LaunchAgent
  | FocusAgent
  | CloseAgent
  | SaveAgentSeats
  | SaveLayout
  | SetSoundEnabled
  | SetLastSeenVersion
  | SetAlwaysShowLabels
  | SetGhostHeadlessAgents
  | SetShadowsEnabled
  | SetOwnerEnabled
  | SetParticlesEnabled
  | SetDayNightMode
  | SetHooksEnabled
  | HooksConsentResponse
  | SetHooksInfoShown
  | SetWatchAllSessions
  | ExportLayout
  | ImportLayout
  | OpenSessionsFolder
  | AddExternalAssetDirectory
  | RemoveExternalAssetDirectory
  | SaveAreaMappings
  | SetShowAreas
  | RequestDiagnostics
  | SetMusicEnabled
  | InstallMusicExtension
  | MusicControl
  | DisconnectSpotify
  | PlaylistCommand
  | RuedaCommand
  | RefreshConcerts
  | SearchConcerts
  | AddConcert
  | DisconnectGoogle
  | RefreshAgenda
  | AddAgendaItem
  | CompleteAgendaTask
  | AgendaPlanAction
  | SetAgendaPlanPrefs
  | RefreshJardin
  | SaveJardinPlant
  | DeleteJardinPlant
  | MarkJardinCare
  | SaveJardinSupply
  | DeleteJardinSupply
  | ResolveJardinInbox
  | RemoveJardinPhoto
  | RefreshHumo
  | StartPomodoro
  | PausePomodoro
  | ResumePomodoro
  | StopPomodoro
  | RefreshMando
  | RefreshMandoQueViene
  | CrearMandoTarea
  | EditarMandoTarea
  | PalomearMandoTarea
  | BorrarMandoTarea
  | RefreshMandoProyectos
  | SubirMandoPendiente
  | RefreshMandoTaller
  | GuardarMandoAparato
  | BorrarMandoAparato
  | GuardarMandoIdea
  | BorrarMandoIdea
  | QuitarMandoFoto
  | SubirMandoIdea
  | PonerClaveMando
  | AbrirCandadoMando
  | CerrarCandadoMando
  | SeguirMandoAvisoGoogle
  | OcultarMandoCanal
  | RefreshEstudio
  | SubirEstudioPendiente
  | RevisarConexiones
  | RefreshFrasco
  | SaveFrascoIdea
  | DrawFrascoPapelito
  | SaveFrascoCita
  | PreviewFrascoSalida
  | CreateFrascoSalida
  | SaveFrascoFecha
  | DeleteFrascoFecha
  | SaveFrascoRecuerdo
  | DeleteFrascoRecuerdo
  | SeenFrascoAviso
  | SaveFrascoAjustes
  | RefreshFarmacia
  | SubirFarmaciaCompras
  | CreateSearchRequest
  | LaunchSearchAgent
  | MarkSearchResult
  | DeleteSearchRequest
  | SaveSearchCriteria
  | ScheduleSearchResult
  | SaveFreelanceOffer
  | SearchOfertas
  | SaveOfertasWatch
  | SetOfertasWatchGroup
  | DeleteOfertasWatch
  | CheckOfertas
  | SetOfertasSettings
  | MarkOfertasAlertsSeen
  | OfertasAsistenteInvestigar
  | OfertasAsistenteSimilares
  | OfertasAsistenteCancelar
  | SetOfertasAsistente
  | DecksOpen
  | DecksSearch
  | DecksCards
  | DecksSave
  | DecksDelete
  | DecksImport
  | ColeccionOpen
  | ColeccionSave
  | ColeccionDelete
  | ColeccionCoverFind
  | ColeccionCoverRun
  | ColeccionCoverPick
  | ColeccionCoverRemove
  | ColeccionIgdbKey
  | ColeccionIgdbKeyRemove
  | ColeccionSetCondition
  | ColeccionCoverDismiss
  | LibrosOpen
  | LibrosSave
  | LibrosDelete
  | LibrosLookup
  | LibrosCoverFind
  | LibrosCoverRun
  | LibrosCoverPick
  | LibrosCoverDismiss
  | LibrosCoverRemove
  | ComicsOpen
  | ComicsSave
  | ComicsDelete
  | ComicsLookup
  | ComicsCoverFind
  | ComicsCoverRun
  | ComicsCoverPick
  | ComicsCoverDismiss
  | ComicsCoverRemove
  | AccesosOpen
  | AccesosStart;

export interface ProviderCapabilities {
  type: 'providerCapabilities';
  readingTools: string[];
  subagentToolNames: string[];
}

export interface AgentCreated {
  type: 'agentCreated';
  id: number;
  folderName?: string;
  profile?: string;
  isExternal?: boolean;
  palette?: number;
  hueShift?: number;
}

export interface AgentClosed {
  type: 'agentClosed';
  id: number;
}

export interface AgentSelected {
  type: 'agentSelected';
  id: number;
}

export interface ExistingAgents {
  type: 'existingAgents';
  agents: number[];
  agentMeta: Record<string, AgentSeatMeta>;
  folderNames: Record<string, string>;
  profiles?: Record<string, string>;
  externalAgents: Record<string, boolean>;
}

export interface AgentSeatMeta {
  palette?: number;
  hueShift?: number;
  seatId?: string;
}

export interface AgentStatus {
  type: 'agentStatus';
  id: number;
  status: AgentActivityStatus;
  awaitingInput?: boolean;
}

export type AgentActivityStatus = 'active' | 'thinking' | 'waiting';

export interface AgentToolStart {
  type: 'agentToolStart';
  id: number;
  toolId: string;
  status: string;
  toolName?: string;
  permissionActive?: boolean;
  runInBackground?: boolean;
  isTeammateSpawn?: boolean;
}

export interface AgentToolDone {
  type: 'agentToolDone';
  id: number;
  toolId: string;
  failed?: boolean;
}

export interface AgentToolsClear {
  type: 'agentToolsClear';
  id: number;
}

export interface AgentToolPermission {
  type: 'agentToolPermission';
  id: number;
}

export interface AgentToolPermissionClear {
  type: 'agentToolPermissionClear';
  id: number;
}

export interface AgentAttention {
  type: 'agentAttention';
  id: number;
  estado: AgentAttentionState;
  motivo: string;
  desde: number;
  detalle?: string;
}

export type AgentAttentionState = 'trabajando' | 'esperandote' | 'atorado' | 'fallo' | 'termino';

export interface SubagentToolStart {
  type: 'subagentToolStart';
  id: number;
  parentToolId: string;
  toolId: string;
  status: string;
}

export interface SubagentToolDone {
  type: 'subagentToolDone';
  id: number;
  parentToolId: string;
  toolId: string;
}

export interface SubagentClear {
  type: 'subagentClear';
  id: number;
  parentToolId: string;
}

export interface SubagentToolPermission {
  type: 'subagentToolPermission';
  id: number;
  parentToolId: string;
}

export interface AgentTeamInfo {
  type: 'agentTeamInfo';
  id: number;
  teamName?: string;
  agentName?: string;
  isTeamLead?: boolean;
  leadAgentId?: number;
  teamUsesTmux?: boolean;
}

export interface AgentContextUsage {
  type: 'agentContextUsage';
  id: number;
  contextTokens: number;
  maxContextTokens: number;
}

export interface LayoutLoaded {
  type: 'layoutLoaded';
  layout: Record<string, any> | null;
  wasReset?: boolean;
  visitingPets?: VisitingPet[];
}

export interface VisitingPet {
  id: string;
  petType: number;
}

export interface OfficesLoaded {
  type: 'officesLoaded';
  current: string;
  floor?: string;
  mainFloors?: FloorInfo[];
  mainLabel?: string;
  mainTitle?: string;
  offices: OfficeInfo[];
}

export interface FloorInfo {
  id: string;
  level: number;
  button?: string;
  label: string;
  roof?: boolean;
}

export interface OfficeInfo {
  id: string;
  label: string;
  title?: string;
  profiles: string[];
  alsoInMain?: string[];
  mainProfile?: string;
  floors?: FloorInfo[];
}

export interface OfficeAccess {
  type: 'officeAccess';
  privileged: boolean;
}

export interface FurnitureAssetsLoaded {
  type: 'furnitureAssetsLoaded';
  catalog: FurnitureAssetMessage[];
  sprites: Record<string, string[][]>;
}

export interface FurnitureAssetMessage {
  id: string;
  name: string;
  label: string;
  category: string;
  file: string;
  width: number;
  height: number;
  footprintW: number;
  footprintH: number;
  isDesk: boolean;
  canPlaceOnWalls: boolean;
  groupId?: string;
  canPlaceOnSurfaces?: boolean;
  backgroundTiles?: number;
  orientation?: string;
  state?: string;
  mirrorSide?: boolean;
  rotationScheme?: string;
  animationGroup?: string;
  frame?: number;
}

export interface CharacterSpritesLoaded {
  type: 'characterSpritesLoaded';
  characters: CharacterSpriteSet[];
  names?: Record<string, number>;
  owner?: OwnerSheet;
}

export interface CharacterSpriteSet {
  down: string[][][];
  up: string[][][];
  right: string[][][];
}

export interface OwnerSheet {
  sheet: number;
  name?: string;
  emotes?: OwnerEmote[];
}

export interface OwnerEmote {
  id: string;
  frames: string[][][];
  fps: number;
  loops: number;
  idle?: boolean;
}

export interface PetSpritesLoaded {
  type: 'petSpritesLoaded';
  pets: PetSpriteFrameSet[];
  petNames: string[];
  petLightColors?: string[];
}

export interface PetSpriteFrameSet {
  walkDown: string[][][];
  idleDown: string[][][];
  walkUp: string[][][];
  idleUp: string[][][];
  walkRight: string[][][];
}

export interface FloorTilesLoaded {
  type: 'floorTilesLoaded';
  sprites: string[][][];
}

export interface WallTilesLoaded {
  type: 'wallTilesLoaded';
  sets: string[][][][];
}

export interface CarpetTilesLoaded {
  type: 'carpetTilesLoaded';
  sets: string[][][][];
}

export interface SettingsLoaded {
  type: 'settingsLoaded';
  soundEnabled: boolean;
  lastSeenVersion: string;
  extensionVersion: string;
  watchAllSessions: boolean;
  alwaysShowLabels: boolean;
  ghostHeadlessAgents: boolean;
  hooksEnabled: boolean;
  hooksInfoShown: boolean;
  externalAssetDirectories: string[];
  showAreas: boolean;
  shadowsEnabled: boolean;
  particlesEnabled: boolean;
  dayNightMode: DayNightMode;
  ownerEnabled?: boolean;
}

export type DayNightMode = 'auto' | 'day' | 'night';

export interface HooksStatus {
  type: 'hooksStatus';
  providerId: string;
  installed: boolean;
}

export interface HooksConsentRequest {
  type: 'hooksConsentRequest';
  providerId: string;
  headline: string;
  disclosure: string;
}

export interface ExternalAssetDirectoriesUpdated {
  type: 'externalAssetDirectoriesUpdated';
  dirs: string[];
}

export interface AreaMappingsLoaded {
  type: 'areaMappingsLoaded';
  mappings: Record<string, string[]>;
}

export interface WorkspaceFolders {
  type: 'workspaceFolders';
  folders: WorkspaceFolder[];
}

export interface WorkspaceFolder {
  name: string;
  path: string;
}

export interface AgentDiagnostics {
  type: 'agentDiagnostics';
  agents: Record<string, any>[];
}

export interface MusicNowPlaying {
  type: 'musicNowPlaying';
  track?: MusicTrack;
}

export interface MusicTrack {
  title: string;
  artist: string;
  album?: string;
  cover?: string;
  isPaused: boolean;
  positionMs: number;
  durationMs: number;
  device?: string;
  tempo?: number;
}

export interface MusicStatus {
  type: 'musicStatus';
  enabled: boolean;
  spicetifyFound: boolean;
  extensionInstalled: boolean;
  controls?: boolean;
  token?: string;
  message?: string;
  spotifyConfigured?: boolean;
  spotifyConnected?: boolean;
  source?: AnonymousSchema_264;
  spotifyGuestConnected?: boolean;
  spotifyGuestLabel?: string;
  spotifyAccount?: string;
  reason?: string;
}

export type AnonymousSchema_264 = 'extension' | 'spotify';

export interface MusicLyrics {
  type: 'musicLyrics';
  title?: string;
  artist?: string;
  loading?: boolean;
  synced?: boolean;
  instrumental?: boolean;
  source?: AnonymousSchema_275;
  lines?: MusicLyricLine[];
}

export type AnonymousSchema_275 = 'spotify' | 'lrclib';

export interface MusicLyricLine {
  text: string;
  timeMs?: number;
}

export interface PlaylistStatus {
  type: 'playlistStatus';
  configured: boolean;
  connected: boolean;
  needsReconnect: boolean;
  busy?: PlaylistBusy;
  error?: string;
  note?: string;
  playlists: PlaylistSource[];
  artists: PlaylistArtist[];
  recipes: PlaylistRecipe[];
  preview?: PlaylistPreview;
  lists: PlaylistDay[];
  rejected: PlaylistSong[];
  autoPlay: boolean;
  editing?: PlaylistEditing;
  found?: PlaylistSong[];
  proposal?: PlaylistProposal;
  chat?: PlaylistChat;
  tastes?: PlaylistTaste[];
}

export type PlaylistBusy =
  | 'sources'
  | 'preview'
  | 'creating'
  | 'deleting'
  | 'loading'
  | 'searching'
  | 'saving'
  | 'improving'
  | 'thinking';

export interface PlaylistSource {
  id: string;
  name: string;
  count?: number;
}

export interface PlaylistArtist {
  id: string;
  name: string;
}

export interface PlaylistRecipe {
  id: string;
  name: string;
  top: boolean;
  liked: boolean;
  surprise: boolean;
  playlists: string[];
  artists: PlaylistArtist[];
  decades: number[];
  minutes: number;
  discover: boolean;
  avoidRecent: boolean;
}

export interface PlaylistPreview {
  recipeName: string;
  request?: string;
  origin?: string;
  targetMs: number;
  totalMs: number;
  songs: PlaylistSong[];
}

export interface PlaylistSong {
  uri: string;
  title: string;
  artist: string;
  album?: string;
  year?: number;
  durationMs: number;
  discover?: boolean;
}

export interface PlaylistDay {
  id: string;
  name: string;
  day: string;
  kept: boolean;
  count: number;
  totalMs: number;
  url?: string;
  madeWith?: string;
  missing?: boolean;
}

export interface PlaylistEditing {
  id: string;
  name: string;
  songs: PlaylistSong[];
}

export interface PlaylistProposal {
  id: string;
  label: string;
  remove: PlaylistSong[];
  add: PlaylistSong[];
  totalMs: number;
  note?: string;
}

export interface PlaylistChat {
  engine: PlaylistChatEngine;
  model: string;
  models: string[];
  turns: PlaylistChatTurn[];
  textMax: number;
  fallback?: string;
}

export type PlaylistChatEngine = 'claude' | 'rules';

export interface PlaylistChatTurn {
  from: PlaylistChatFrom;
  text: string;
}

export type PlaylistChatFrom = 'me' | 'claude' | 'office';

export interface PlaylistTaste {
  id: string;
  kind: PlaylistTasteKind;
  what: PlaylistTasteWhat;
  text: string;
}

export type PlaylistTasteKind = 'more' | 'less';

export type PlaylistTasteWhat = 'artist' | 'genre' | 'song' | 'other';

export interface RuedaStatus {
  type: 'ruedaStatus';
  installed: boolean;
  running: boolean;
  session?: boolean;
  signingIn?: boolean;
  mode?: RuedaTarget;
  reason?: string;
  device?: RuedaDevice;
  lastKey?: RuedaLastKey;
  settings: RuedaSettings;
  busy?: boolean;
  message?: string;
  updatedAt?: string;
}

export type RuedaTarget = 'spotify' | 'windows';

export interface RuedaDevice {
  name: string;
  kind?: string;
  volume?: number;
  playing: boolean;
  thisComputer: boolean;
  volumeControl: boolean;
}

export interface RuedaLastKey {
  to: RuedaTarget;
  reason: string;
  at?: string;
}

export interface RuedaSettings {
  paused: boolean;
  step: number;
  toast: boolean;
  startWithWindows: boolean;
  computerName: string;
}

export interface UsageStatus {
  type: 'usageStatus';
  profiles: UsageProfile[];
}

export interface UsageProfile {
  profile: string;
  updatedAt?: string;
  fiveHour?: UsageLimit;
  sevenDay?: UsageLimit;
  otherLimits?: UsageNamedLimit[];
  sessions: UsageSession[];
}

export interface UsageLimit {
  pct: number;
  resetsAt?: string;
}

export interface UsageNamedLimit {
  key: string;
  pct: number;
  resetsAt?: string;
}

export interface UsageSession {
  id: string;
  folder?: string;
  model?: string;
  costUsd?: number;
  tokens?: number;
  contextPct?: number;
  updatedAt?: string;
}

export interface HerdrTabLabels {
  type: 'herdrTabLabels';
  labels: Record<string, string>;
}

export interface GithubStatus {
  type: 'githubStatus';
  login: string;
  totalRepos: number;
  repos: GithubRepo[];
  pullRequests: GithubPullRequest[];
  weeks: number[][];
  updatedAt: string;
}

export interface GithubRepo {
  name: string;
  url: string;
  private: boolean;
  pushedAt?: string;
  stars: number;
  commits: number;
  openPullRequests: number;
}

export interface GithubPullRequest {
  repo: string;
  number: number;
  title: string;
  url: string;
  author?: string;
}

export interface GithubNotice {
  type: 'githubNotice';
  text?: string;
  command?: string;
}

export interface ConcertsStatus {
  type: 'concertsStatus';
  googleConfigured: boolean;
  googleConnected: boolean;
  reconnectInDays?: number;
  ticketmasterConfigured: boolean;
  concerts: CalendarConcert[];
  found: FoundConcert[];
  searching: boolean;
  error?: string;
}

export interface CalendarConcert {
  id: string;
  title: string;
  artist: string;
  start: string;
  allDay: boolean;
  location?: string;
  link?: string;
}

export interface FoundConcert {
  id: string;
  artist: string;
  name: string;
  start: string;
  allDay: boolean;
  venue?: string;
  city?: string;
  url?: string;
}

export interface AgendaStatus {
  type: 'agendaStatus';
  connected: boolean;
  from: string;
  days: number;
  items: AgendaItem[];
  saving: boolean;
  error?: string;
  calendars?: AgendaCalendar[];
  sharedCalendar?: string;
  homeCalendar?: string;
  plan?: AgendaPlan;
}

export interface AgendaItem {
  id: string;
  kind: AgendaItemKind;
  title: string;
  start?: string;
  end?: string;
  allDay: boolean;
  location?: string;
  link?: string;
  calendar?: string;
  busy?: boolean;
  list?: string;
  listName?: string;
}

export type AgendaItemKind = 'event' | 'task';

export interface AgendaCalendar {
  id: string;
  name: string;
  color?: string;
  writable: boolean;
  busyOnly: boolean;
}

export interface AgendaPlan {
  days: AgendaPlanDay[];
  leftover: AgendaPlanLeftover[];
  prefs: AgendaPlanPrefs;
}

export interface AgendaPlanDay {
  day: string;
  blocks: AgendaPlanBlock[];
  minutes: number;
}

export interface AgendaPlanBlock {
  id: string;
  start: string;
  end: string;
  startsAt: string;
  minutes: number;
  title: string;
  why: string;
  tasks: AgendaPlanTask[];
  round?: boolean;
  quick?: boolean;
  part?: number;
  parts?: number;
}

export interface AgendaPlanTask {
  id: string;
  title: string;
  minutes: number;
  source: AgendaPlanMinutesSource;
  listName?: string;
}

export type AgendaPlanMinutesSource = 'manual' | 'mark' | 'rule' | 'default';

export interface AgendaPlanLeftover {
  title: string;
  minutes: number;
  why: string;
  tasks: AgendaPlanTask[];
}

export interface AgendaPlanPrefs {
  blockMinutes: number;
  dailyBlocks: number;
  smallMinutes: number;
  marginMinutes: number;
  soonDays: number;
  workDays: number[];
  morning: AgendaPlanRange;
  work: AgendaPlanRange;
  evening: AgendaPlanRange;
  weekend: AgendaPlanRange;
  rest: AgendaPlanRange[];
  rules: AgendaPlanRule[];
  gardenList: string;
  gardenMinutes: number;
  gardenRules: AgendaPlanRule[];
  gardenSetupMinutes: number;
  morningNotice: boolean;
  morningAt: string;
  remindMinutes: number;
}

export interface AgendaPlanRange {
  from: string;
  to: string;
}

export interface AgendaPlanRule {
  word: string;
  minutes: number;
}

export interface JardinStatus {
  type: 'jardinStatus';
  connected: boolean;
  today: string;
  plants: JardinPlant[];
  supplies: JardinSupply[];
  inbox: JardinInboxItem[];
  recent: JardinRecent[];
  checks: JardinCheck[];
  saving: boolean;
  syncedAt?: string;
  defaultTime: string;
  calendarName: string;
  taskListName: string;
  folderName: string;
  eventPrefix: string;
  error?: string;
}

export interface JardinPlant {
  id: string;
  name: string;
  species?: string;
  place?: string;
  notes?: string;
  photos: string[];
  furniture?: string;
  cares: JardinCare[];
}

export interface JardinCare {
  kind: JardinCareKind;
  everyDays: number;
  time: string;
  last?: string;
  due: string;
  synced: boolean;
}

export type JardinCareKind = 'regar' | 'abonar' | 'limpiar' | 'podar';

export interface JardinSupply {
  id: string;
  name: string;
  category: JardinSupplyCategory;
  quantity: number;
  unit: string;
  min: number;
  buying: boolean;
}

export type JardinSupplyCategory =
  'planta' | 'herramienta' | 'tierra' | 'abono' | 'maceta' | 'otro';

export interface JardinInboxItem {
  id: string;
  kind: JardinInboxKind;
  source: JardinInboxSource;
  name: string;
  text?: string;
  photo?: string;
  receivedAt: string;
  why: string;
  newPlant?: JardinPlantInput;
}

export type JardinInboxKind = 'note' | 'photo';

export type JardinInboxSource = 'drive' | 'local';

export interface JardinPlantInput {
  id?: string;
  name: string;
  species?: string;
  place?: string;
  notes?: string;
  furniture?: string;
  cares: JardinCareInput[];
}

export interface JardinCareInput {
  kind: JardinCareKind;
  everyDays: number;
  time?: string;
  last?: string;
  first?: string;
}

export interface JardinRecent {
  at: string;
  text: string;
}

export interface JardinCheck {
  id: string;
  label: string;
  state: ConnectionState;
  detail: string;
  help?: string;
}

export type ConnectionState = 'ok' | 'warn' | 'off' | 'idea';

export interface HumoStatus {
  type: 'humoStatus';
  state: HumoState;
  error?: string;
  records: HumoRecord[];
  categories: HumoCategory[];
  skipped: number;
}

export type HumoState = 'vacio' | 'error' | 'listo';

export interface HumoRecord {
  id: string;
  name: string;
  category: string;
  at: number;
  jar: boolean;
  brand?: string;
  priceCents?: number;
  pricePerGramCents?: number;
  stars?: number;
  review?: string;
  photo?: string;
  place?: string;
  details: HumoDetail[];
}

export interface HumoDetail {
  label: string;
  value: string;
}

export interface HumoCategory {
  id: string;
  name: string;
  icon: HumoIcon;
}

export type HumoIcon = 'hoja' | 'nube' | 'flama' | 'gota' | 'taco' | 'generico';

export interface PomodoroStatus {
  type: 'pomodoroStatus';
  phase: PomodoroPhase;
  running: boolean;
  endsAt?: string;
  remainingMs?: number;
  totalMs: number;
  doneToday: number;
  untilLong: number;
  suggested: PomodoroPhase;
}

export type PomodoroPhase = 'idle' | 'focus' | 'short' | 'long';

export interface FrascoStatus {
  type: 'frascoStatus';
  data: FrascoData;
  hoy: string;
  frasco: AnonymousSchema_677;
  brilla: boolean;
  proximaCita?: FrascoCuenta;
  proximaFecha?: FrascoCuenta;
  papelito?: string;
  salidaPreview?: FrascoSalidaPreview;
  google: FrascoGoogle;
  error?: string;
}

export interface FrascoData {
  ajustes: FrascoAjustes;
  ideas: FrascoIdea[];
  citas: FrascoCita[];
  fechas: FrascoFecha[];
  recuerdos: FrascoRecuerdo[];
  avisos: FrascoAviso[];
  pasadas: FrascoPasada[];
}

export interface FrascoAjustes {
  contacto?: string | null;
  calendarioCitas: string;
  calendariosFechas: string[];
  prefijoCita: string;
  horaAvisos: string;
  zonaHoraria: string;
  diasEntreCitas: number;
  diaCita: number;
  diasAntesFecha: number[];
}

export interface FrascoIdea {
  id: string;
  link?: string | null;
  titulo: string;
  autor?: string | null;
  origen: AnonymousSchema_618;
  llego: string;
  esCita: AnonymousSchema_620;
  lugar?: string | null;
  tipo?: string | null;
  precio?: string | null;
  porQue?: string | null;
  estado: AnonymousSchema_625;
  nota?: string | null;
  actualizado?: string;
}

export type AnonymousSchema_618 = 'pasada' | 'compartido' | 'manual';

export type AnonymousSchema_620 = 'si' | 'no' | 'revisar';

export type AnonymousSchema_625 = 'vigente' | 'archivada' | 'usada';

export interface FrascoCita {
  id: string;
  ideaId?: string | null;
  titulo: string;
  estado: AnonymousSchema_632;
  fecha?: string | null;
  hora?: string | null;
  lugar?: string | null;
  eventoId?: string | null;
  estrellas?: number | null;
  nota?: string | null;
  foto?: string | null;
  pasos: FrascoPasos;
  actualizado?: string;
}

export type AnonymousSchema_632 = 'propuesta' | 'aprobada' | 'hecha' | 'calificada' | 'cancelada';

export interface FrascoPasos {
  propuesta?: string;
  aprobada?: string;
  hecha?: string;
  calificada?: string;
  cancelada?: string;
}

export interface FrascoFecha {
  id: string;
  que: string;
  fecha: string;
  repite: AnonymousSchema_650;
  confirmada: boolean;
  origen: AnonymousSchema_652;
  eventoId?: string | null;
  nota?: string | null;
  actualizado?: string;
}

export type AnonymousSchema_650 = 'anual' | 'mensual' | 'no';

export type AnonymousSchema_652 = 'calendario' | 'manual';

export interface FrascoRecuerdo {
  id: string;
  citaId?: string | null;
  fecha: string;
  pie: string;
  foto?: string | null;
  actualizado?: string;
}

export interface FrascoAviso {
  id: string;
  tipo: AnonymousSchema_665;
  cuando: string;
  texto: string;
  ideaId?: string | null;
  fechaId?: string | null;
  visto?: string | null;
}

export type AnonymousSchema_665 = 'cita' | 'detallito' | 'fecha' | 'resumen';

export interface FrascoPasada {
  cuando: string;
  resultado: AnonymousSchema_673;
  nuevas: number;
  motivo?: string | null;
}

export type AnonymousSchema_673 = 'ok' | 'no-corrio';

export type AnonymousSchema_677 = 'lleno' | 'medio' | 'vacio';

export interface FrascoCuenta {
  titulo: string;
  fecha: string;
  dias: number;
}

export interface FrascoSalidaPreview {
  citaId: string;
  calendario: string;
  texto: string;
  fecha: string;
  hora?: string;
}

export interface FrascoGoogle {
  conectado: boolean;
  problema?: string;
}

export interface FarmaciaStatus {
  type: 'farmaciaStatus';
  estado: FarmaciaEstado;
  fuente?: AnonymousSchema_692;
  detalle?: string;
  leida?: string;
  ultimoCambio?: string;
  hoy: string;
  dueno?: string;
  meds: FarmaciaMed[];
  tomas: FarmaciaToma[];
  compras: FarmaciaCompra[];
  avisos: FarmaciaAviso[];
  cuarto: FarmaciaCuarto;
  lista?: boolean;
  aviso?: string;
}

export type FarmaciaEstado = 'sinConectar' | 'cargando' | 'ok' | 'error';

export type AnonymousSchema_692 = 'sembrada' | 'emulador';

export interface FarmaciaMed {
  id: string;
  nombre: string;
  dosis?: string;
  paciente: string;
  estante: FarmaciaEstante;
  mascota: boolean;
  personal: boolean;
  caja: boolean;
  caduca: string;
  caducidad: AnonymousSchema_707;
  cantidad?: number;
  tamanoCaja?: number;
  unidad?: string;
  umbral?: number;
  porToma?: number;
  nivel?: number;
  bajo: boolean;
  horarios: string[];
  enTratamiento?: boolean;
  repeticion?: string;
  tocaHoy: boolean;
  proxima?: string;
  alcanzaDias?: number;
  alcanzaHasta?: string;
  miniatura?: string;
}

export type FarmaciaEstante = 'dueno' | 'mascotas' | 'casa';

export type AnonymousSchema_707 = 'vigente' | 'pronto' | 'caducado';

export interface FarmaciaToma {
  clave: string;
  medId: string;
  nombre: string;
  dosis?: string;
  paciente: string;
  porToma?: string;
  hora?: string;
  estado: AnonymousSchema_732;
  tomadaA?: string;
  quien?: string;
}

export type AnonymousSchema_732 = 'hecha' | 'atrasada' | 'pendiente';

export interface FarmaciaCompra {
  id: string;
  nombre: string;
  motivo: AnonymousSchema_738;
  paciente?: string;
  personal?: boolean;
  detalle?: string;
  nota?: string;
  comprado: boolean;
  enLista: boolean;
}

export type AnonymousSchema_738 = 'seAcaba' | 'caduca' | 'caducado' | 'aMano';

export interface FarmaciaAviso {
  clave: string;
  tipo: AnonymousSchema_747;
  dia: string;
  hora?: string;
  titulo: string;
  detalle?: string;
}

export type AnonymousSchema_747 = 'toma' | 'sinMarcar' | 'seAcaba' | 'caduca' | 'caducado';

export interface FarmaciaCuarto {
  anaqueles: AnonymousSchema_752;
  alerta: boolean;
  semana: AnonymousSchema_755[];
  porComprar: number;
  tomaPendiente: boolean;
  mascotaPendiente: boolean;
}

export interface AnonymousSchema_752 {
  dueno: FarmaciaNivel;
  mascotas: FarmaciaNivel;
  casa: FarmaciaNivel;
}

export type FarmaciaNivel = 'lleno' | 'medio' | 'vacio';

export type AnonymousSchema_755 = 'completo' | 'incompleto' | 'nada' | 'hoy';

export interface PerfilStatus {
  type: 'perfilStatus';
  profile?: PerfilProfile;
}

export interface PerfilProfile {
  code: string;
  name: string;
  role?: string;
  strategy?: string;
  traits: PerfilTrait[];
  facts?: string[];
  source?: string;
  date?: string;
}

export interface PerfilTrait {
  letter: string;
  name: string;
  percent: number;
}

export interface MandoStatus {
  type: 'mandoStatus';
  guia: string;
  lista?: MandoLista;
  queViene?: MandoQueViene;
  proyectos?: MandoProyectos;
  ayudantes?: MandoAyudantes;
  taller?: MandoTaller;
  candado?: MandoCandado;
  avisoGoogle?: MandoAvisoGoogle;
  canal?: MandoCanal;
  revelados?: MandoRevelado[];
}

export interface MandoLista {
  estado: MandoListaEstado;
  simulado: boolean;
  hoy: string;
  tareas: MandoTarea[];
  sincronizada?: string;
  detalle?: string;
  aviso?: string;
  archivo?: string;
}

export type MandoListaEstado =
  'ok' | 'cargando' | 'sinLlaves' | 'sinSesion' | 'sinPermiso' | 'error';

export interface MandoTarea {
  taskId: string;
  titulo: string;
  notas: string;
  due?: string;
  h?: string;
  r?: string;
  n?: number;
  origen?: string;
  hecha: boolean;
  completada?: string;
  updated: string;
  ajena?: boolean;
}

export interface MandoQueViene {
  estado: MandoListaEstado;
  simulado: boolean;
  hoy: string;
  dias: number;
  origenes: MandoOrigen[];
  renglones: MandoRenglon[];
  sinAjustes?: boolean;
  leida?: string;
  detalle?: string;
}

export interface MandoOrigen {
  tipo: MandoOrigenTipo;
  nombre: string;
  falta?: boolean;
}

export type MandoOrigenTipo = 'calendario' | 'lista' | 'mando' | 'frasco' | 'farmacia';

export interface MandoRenglon {
  clave: string;
  dia: string;
  hora?: string;
  horaFin?: string;
  titulo: string;
  origen: number;
  discreto?: boolean;
}

export interface MandoProyectos {
  estado: MandoProyectosEstado;
  sinAjustes: boolean;
  raices: MandoRaiz[];
  proyectos: MandoProyecto[];
  notas: MandoNota[];
  notasRuta?: string;
  notasFalta?: boolean;
  notasRecortadas?: boolean;
  leida?: string;
  aviso?: string;
}

export type MandoProyectosEstado = 'cargando' | 'ok';

export interface MandoRaiz {
  ruta: string;
  falta?: boolean;
  recortada?: boolean;
}

export interface MandoProyecto {
  clave: string;
  carpeta: string;
  plan: string;
  modificado: string;
  total: number;
  pendientes: MandoPendiente[];
  recortado?: boolean;
}

export interface MandoPendiente {
  clave: string;
  texto: string;
  subido?: boolean;
}

export interface MandoNota {
  clave: string;
  nombre: string;
  descripcion?: string;
  modificado: string;
  subido?: boolean;
}

export interface MandoAyudantes {
  a: string;
  b: string;
  local: MandoAyudanteId;
}

export type MandoAyudanteId = 'a' | 'b';

export interface MandoTaller {
  estado: MandoTallerEstado;
  soloLectura: boolean;
  aparatos: MandoTallerAparato[];
  aviso?: string;
}

export type MandoTallerEstado = 'nuevo' | 'ok' | 'roto' | 'versionMayor';

export interface MandoTallerAparato {
  id: string;
  nombre: string;
  tipo: string;
  estado: string;
  donde: string;
  notas: string;
  foto?: string;
  ideas: MandoTallerIdea[];
}

export interface MandoTallerIdea {
  id: string;
  texto: string;
  subida?: boolean;
}

export interface MandoCandado {
  configurado: boolean;
  abierto: boolean;
  restante?: number;
  espera?: number;
  aviso?: string;
}

export interface MandoAvisoGoogle {
  desde: string;
}

export interface MandoCanal {
  hay: boolean;
  ocultarTextos: boolean;
  mensajes: MandoCanalMensaje[];
}

export interface MandoCanalMensaje {
  de: MandoAyudanteId;
  ts: number;
  texto?: string;
  cortado?: boolean;
}

export interface MandoRevelado {
  clave: string;
  titulo: string;
}

export interface EstudioStatus {
  type: 'estudioStatus';
  estado: EstudioEstado;
  carpeta?: string;
  rotulo: string;
  canal?: string;
  trabajos: EstudioTrabajo[];
  salidas: EstudioSalida[];
  videos: number;
  enCurso?: string;
  grabaciones?: EstudioGrabaciones;
  plan?: EstudioPlan;
  recortado?: boolean;
  leida?: string;
  aviso?: string;
}

export type EstudioEstado = 'sinAjustes' | 'falta' | 'cargando' | 'ok';

export interface EstudioTrabajo {
  clave: string;
  carpeta: string;
  etapa: EstudioEtapa;
  modificado: string;
  videos?: number;
  totalPreguntas: number;
  preguntas: EstudioPendiente[];
}

export type EstudioEtapa = 'pedido' | 'enCurso' | 'listo';

export interface EstudioPendiente {
  clave: string;
  texto: string;
  subido?: boolean;
}

export interface EstudioSalida {
  carpeta: string;
  videos: number;
}

export interface EstudioGrabaciones {
  estado: EstudioGrabacionesEstado;
  total?: number;
  pendientes?: number;
  recortada?: boolean;
}

export type EstudioGrabacionesEstado = 'sinAjustes' | 'falta' | 'ok';

export interface EstudioPlan {
  archivo: string;
  total: number;
  pendientes: EstudioPendiente[];
}

export interface SearchRoomStatus {
  type: 'searchRoomStatus';
  room: string;
  requests: SearchRequest[];
  criteria: SearchCriteriaSet[];
  launcher: SearchLauncher;
  calendar?: string;
  saving: boolean;
  error?: string;
}

export interface SearchRequest {
  id: string;
  text: string;
  place?: string;
  when?: string;
  criteriaId: string;
  createdAt: string;
  state: SearchRequestState;
  note?: string;
  brief: string;
  resultsNote?: string;
  results: SearchResult[];
}

export type SearchRequestState = 'nuevo' | 'buscando' | 'esperando' | 'listo' | 'error';

export interface SearchResult {
  id: string;
  name: string;
  kind: string;
  rating?: number;
  reviews?: number;
  phone?: string;
  address?: string;
  link?: string;
  source?: string;
  why: string;
  score: number;
  verdict: SearchResultVerdict;
  mark?: SearchResultMark;
  note?: string;
  details?: SearchResultDetail[];
}

export type SearchResultVerdict = 'recomendado' | 'dudoso' | 'descartado';

export type SearchResultMark = 'contactado' | 'descartado' | 'agendado';

export interface SearchResultDetail {
  label: string;
  value: string;
}

export interface SearchCriteriaSet {
  id: string;
  label: string;
  rules: string[];
}

export interface SearchLauncher {
  available: boolean;
  detail?: string;
}

export interface FreelanceStatus {
  type: 'freelanceStatus';
  offer: FreelanceOfferSpec;
  offerIsExample: boolean;
  model: string;
}

export interface FreelanceOfferSpec {
  title: string;
  services: string[];
  technologies: string[];
  rate: string;
  availability: string;
  basedIn?: string;
  languages: string[];
  notWanted: string[];
}

export interface ConnectionsStatus {
  type: 'connectionsStatus';
  connections: ConnectionInfo[];
  tablero?: TableroConexiones;
}

export interface ConnectionInfo {
  id: string;
  name: string;
  feature: string;
  purpose: string;
  auth: string;
  state: ConnectionState;
  detail?: string;
  lastUsedAt?: string;
  usage?: ConnectionUsage;
}

export interface ConnectionUsage {
  parts: ConnectionUsagePart[];
  limit: number;
}

export interface ConnectionUsagePart {
  label: string;
  count: number;
}

export interface TableroConexiones {
  piezas: PiezaConexion[];
  estaOficina: EstaOficina;
  otraOficina: OtraOficina;
}

export interface PiezaConexion {
  id: string;
  grupo: GrupoConexion;
  nombre: string;
  cuarto?: string;
  estado: ConnectionState;
  detalle: string;
  revisada: string;
  paso?: number;
  falla?: LadoMaquina;
  arreglo?: string[];
  guia?: string;
  orden: number;
  necesita?: string[];
  uso?: ConnectionUsage;
}

export type GrupoConexion = 'oficina' | 'otra' | 'cuentas' | 'cuartos';

export type LadoMaquina = 'esta' | 'otra';

export interface EstaOficina {
  nombre: string;
}

export interface OtraOficina {
  nombre: string;
  configurada: boolean;
  estado: ConnectionState;
  url?: string;
}

export interface OfertasStatus {
  type: 'ofertasStatus';
  watches: OfertasWatch[];
  alerts: OfertasAlert[];
  sources: OfertasSource[];
  settings: OfertasSettings;
  checking: boolean;
}

export interface OfertasWatch {
  id: string;
  query: string;
  target?: number;
  mustHave: string[];
  exclude: string[];
  best?: OfertasOffer;
  others?: OfertasOffer[];
  lowest?: number;
  lowestAt?: string;
  history: OfertasPoint[];
  checkedAt?: string;
  nextCheckAt?: string;
  note?: string;
  reached: boolean;
  error?: string;
  reference?: OfertasReference;
  pick?: OfertasPick;
  verdict?: OfertasVerdict;
  asistente?: OfertasWatchAsistente;
  group?: string;
  stores?: OfertasStoreCheck[];
}

export interface OfertasOffer {
  sourceId: string;
  store: string;
  title: string;
  price: number;
  listPrice?: number;
  seller?: string;
  official: boolean;
  sellerUnknown?: boolean;
  freeShipping?: boolean;
  url: string;
  image?: string;
  installments?: OfertasInstallments;
}

export interface OfertasInstallments {
  months?: number;
  bank?: string;
}

export interface OfertasPoint {
  at: string;
  price: number;
}

export interface OfertasReference {
  price: number;
  at: string;
}

export interface OfertasPick {
  offer: OfertasOffer;
  reason: string;
}

export interface OfertasVerdict {
  kind: OfertasVerdictKind;
  reason: string;
}

export type OfertasVerdictKind = 'good' | 'normal' | 'expensive' | 'unknown';

export interface OfertasWatchAsistente {
  precio?: OfertasAsistenteInvestigacion;
  similares?: OfertasAsistenteBusquedaSimilares;
}

export interface OfertasAsistenteInvestigacion {
  precioTipico?: number;
  minimoVisto?: number;
  maximoVisto?: number;
  nota: string;
  confianza: OfertasAsistenteConfianza;
  fuentes: OfertasAsistenteFuente[];
  revisado: string;
}

export type OfertasAsistenteConfianza = 'alta' | 'media' | 'baja';

export interface OfertasAsistenteFuente {
  titulo: string;
  url: string;
  fecha?: string;
  precio?: number;
}

export interface OfertasAsistenteBusquedaSimilares {
  similares: OfertasAsistenteSimilar[];
  revisado: string;
}

export interface OfertasAsistenteSimilar {
  tipo: OfertasAsistenteTipoSimilar;
  nombre: string;
  porque: string;
  precioAprox?: number;
  consulta: string;
  fuentes: OfertasAsistenteFuente[];
}

export type OfertasAsistenteTipoSimilar = 'compa' | 'alternativa';

export interface OfertasStoreCheck {
  id: string;
  name: string;
  result: OfertasStoreResult;
  at?: string;
  reused?: boolean;
  price?: number;
  returned?: number;
  discarded?: number;
  closest?: string;
  detail?: string;
  url?: string;
  viaBrowser?: boolean;
}

export type OfertasStoreResult = 'found' | 'none' | 'error' | 'blocked' | 'off' | 'nokey' | 'link';

export interface OfertasAlert {
  id: string;
  watchId: string;
  at: string;
  kind: OfertasAlertKind;
  text: string;
  price?: number;
  store?: string;
  url?: string;
  seen: boolean;
}

export type OfertasAlertKind = 'target' | 'drop' | 'lowest' | 'community';

export interface OfertasSource {
  id: string;
  name: string;
  state: OfertasSourceState;
  fragile: boolean;
  enabled: boolean;
  linkOnly?: boolean;
  browser?: boolean;
  viaBrowser?: boolean;
  detail?: string;
  count?: number;
  lastOkAt?: string;
}

export type OfertasSourceState = 'ok' | 'error' | 'blocked' | 'nokey' | 'off' | 'idle';

export interface OfertasSettings {
  everyMinutes: number;
  buenFin: boolean;
  dropPercent: number;
  disabledSources: string[];
  groupOrder?: string[];
  navegador?: OfertasBrowserSettings;
}

export interface OfertasBrowserSettings {
  on: boolean;
  sources: string[];
}

export interface OfertasResults {
  type: 'ofertasResults';
  requestId: string;
  query: string;
  searching: boolean;
  groups: OfertasGroup[];
  deals: OfertasDeal[];
  sources: OfertasSource[];
  links: OfertasLink[];
}

export interface OfertasGroup {
  key: string;
  title: string;
  offers: OfertasOffer[];
  pick?: OfertasPick;
  verdict?: OfertasVerdict;
}

export interface OfertasDeal {
  id: string;
  title: string;
  price?: number;
  merchant?: string;
  temperature: number;
  url: string;
  publishedAt?: string;
  expired: boolean;
  installments?: OfertasInstallments;
}

export interface OfertasLink {
  name: string;
  url: string;
}

export interface OfertasAsistenteEstado {
  type: 'ofertasAsistenteEstado';
  installed: boolean;
  enabled: boolean;
  available: boolean;
  model: string;
  busy: boolean;
  job?: OfertasAsistenteJob;
  product?: string;
  startedAt?: string;
  watchId?: string;
  requestId?: string;
  groupKey?: string;
}

export type OfertasAsistenteJob = 'precio' | 'similares';

export interface OfertasAsistenteResultado {
  type: 'ofertasAsistenteResultado';
  job: OfertasAsistenteJob;
  product: string;
  ok: boolean;
  reason?: OfertasAsistenteFallo;
  detail?: string;
  watchId?: string;
  requestId?: string;
  groupKey?: string;
  precio?: OfertasAsistenteInvestigacion;
  similares?: OfertasAsistenteBusquedaSimilares;
}

export type OfertasAsistenteFallo =
  'no-cli' | 'off' | 'busy' | 'no-subscription' | 'timeout' | 'cancelled' | 'bad-output' | 'failed';

export interface DecksStatus {
  type: 'decksStatus';
  decks: DecksDeck[];
  folder: string;
  db: DecksDb;
  problems: string[];
}

export interface DecksDeck {
  id: string;
  name: string;
  owner: string;
  createdAt: string;
  updatedAt: string;
  cover: number;
  box: DecksBox;
  notes: string;
  format?: AnonymousSchema_1128;
  main: number[];
  extra: number[];
  side: number[];
}

export interface DecksBox {
  color: string;
}

export type AnonymousSchema_1128 = 'advanced' | 'speed';

export interface DecksDb {
  state: DecksDbState;
  count?: number;
  updatedAt?: string;
  detail?: string;
}

export type DecksDbState = 'missing' | 'loading' | 'ready' | 'error';

export interface DecksSearchResults {
  type: 'decksSearchResults';
  requestId: string;
  query: string;
  cards: DecksCard[];
}

export interface DecksCard {
  id: number;
  name: string;
  kind: DecksCardKind;
  extraDeck: boolean;
  type: string;
  frameType: string;
  desc: string;
  race?: string;
  attribute?: string;
  level?: number;
  atk?: number;
  def?: number;
  archetype?: string;
  banTcg?: DecksBan;
  banOcg?: DecksBan;
}

export type DecksCardKind = 'monster' | 'spell' | 'trap';

export type DecksBan = 'Banned' | 'Limited' | 'Semi-Limited';

export interface DecksCardInfo {
  type: 'decksCardInfo';
  cards: DecksCard[];
  missing: number[];
}

export interface DecksImportResult {
  type: 'decksImportResult';
  requestId: string;
  ok: boolean;
  deck?: DecksDeck;
  problems: string[];
}

export interface ColeccionStatus {
  type: 'coleccionStatus';
  games: ColeccionGame[];
  file: string;
  problems: string[];
  igdbKey: boolean;
  covers: ColeccionCoverState[];
  coverRun: ColeccionCoverProgress;
}

export interface ColeccionGame {
  id: string;
  title: string;
  platform: string;
  wanted: boolean;
  region: string;
  condition: string;
  progress: string;
  players: number;
  coop: boolean;
  length: string;
  series: string;
  owner: string;
  notes: string;
  price: string;
  seenAt: string;
  addedAt: string;
  lastPlayed: string;
  updatedAt: string;
  externalId?: string;
  barcode?: string;
  cover?: string;
  coverArt?: ColeccionCoverArt;
  coverNone?: string;
  kind?: string;
  count?: number;
  model?: string;
  works?: string;
  collector?: ColeccionCollector;
}

export interface ColeccionCoverArt {
  source: ColeccionCoverSource;
  key: string;
  at: string;
  type: ColeccionCoverType;
  license?: string;
  author?: string;
}

export type ColeccionCoverSource =
  'libretro' | 'igdb' | 'subida' | 'launchbox' | 'wikipedia' | 'commons';

export type ColeccionCoverType = 'png' | 'jpg' | 'webp';

export interface ColeccionCollector {
  edition: string;
  paid: number;
  paidCurrency: string;
  worth: number;
  worthUsd: number;
  worthKind: string;
  worthAt: string;
}

export interface ColeccionCoverState {
  id: string;
  state: ColeccionCoverStateKind;
  stamp: string;
  at: string;
  source?: string;
  label?: string;
  candidates?: ColeccionCoverCandidate[];
  reason?: ColeccionCoverReason;
  needsKey?: boolean;
}

export type ColeccionCoverStateKind = 'buscando' | 'encontrada' | 'elige' | 'nada';

export interface ColeccionCoverCandidate {
  source: string;
  label: string;
  region: string;
  current?: boolean;
}

export type ColeccionCoverReason =
  'sin-cobertura' | 'pocas' | 'sin-llave' | 'sin-respuesta' | 'sin-coincidencia' | 'cambio';

export interface ColeccionCoverProgress {
  running: boolean;
  stopped: boolean;
  total: number;
  done: number;
  found: number;
  choose: number;
  notFound: number;
  failed: number;
  skipped: number;
  reasons: ColeccionCoverReasonCount[];
  startedAt?: string;
  finishedAt?: string;
}

export interface ColeccionCoverReasonCount {
  reason: string;
  count: number;
}

export interface ColeccionResult {
  type: 'coleccionResult';
  requestId: string;
  ok: boolean;
  id?: string;
  error?: string;
}

export interface LibrosStatus {
  type: 'librosStatus';
  books: LibrosBook[];
  file: string;
  problems: string[];
  covers: LibrosCoverState[];
  coverRun?: LibrosCoverProgress;
}

export interface LibrosBook {
  id: string;
  title: string;
  authors: string[];
  publisher: string;
  genre: string;
  year: number;
  isbn: string;
  language: string;
  format: string;
  pages: number;
  series: string;
  seriesNumber: number;
  reading: string;
  owner: string;
  lentTo: string;
  lentAt: string;
  notes: string;
  wanted: boolean;
  price: string;
  seenAt: string;
  addedAt: string;
  finishedAt: string;
  updatedAt: string;
  coverArt?: LibrosCoverArt;
  coverNone?: string;
}

export interface LibrosCoverArt {
  source: LibrosCoverSource;
  key: string;
  at: string;
  type: LibrosCoverType;
}

export type LibrosCoverSource = 'openlibrary' | 'subida';

export type LibrosCoverType = 'png' | 'jpg' | 'webp';

export interface LibrosCoverState {
  id: string;
  state: LibrosCoverStateKind;
  stamp: string;
  at: string;
  label?: string;
  candidates?: LibrosCoverCandidate[];
  reason?: LibrosCoverReason;
}

export type LibrosCoverStateKind = 'buscando' | 'encontrada' | 'elige' | 'nada';

export interface LibrosCoverCandidate {
  label: string;
  year: number;
  byIsbn?: boolean;
  current?: boolean;
}

export type LibrosCoverReason = 'sin-respuesta' | 'sin-coincidencia' | 'cambio';

export interface LibrosCoverProgress {
  running: boolean;
  stopped: boolean;
  total: number;
  done: number;
  found: number;
  choose: number;
  notFound: number;
  failed: number;
  startedAt?: string;
  finishedAt?: string;
}

export interface LibrosResult {
  type: 'librosResult';
  requestId: string;
  ok: boolean;
  id?: string;
  error?: string;
}

export interface LibrosLookupResult {
  type: 'librosLookupResult';
  requestId: string;
  ok: boolean;
  isbn: string;
  found?: LibrosLookupFound;
  reason?: LibrosLookupReason;
}

export interface LibrosLookupFound {
  title: string;
  authors: string[];
  publisher: string;
  year: number;
  pages: number;
  hasCover: boolean;
}

export type LibrosLookupReason = 'invalido' | 'desconocido' | 'sin-respuesta';

export interface ComicsStatus {
  type: 'comicsStatus';
  series: ComicsSeries[];
  file: string;
  problems: string[];
  covers: LibrosCoverState[];
  coverRun?: LibrosCoverProgress;
}

export interface ComicsSeries {
  id: string;
  title: string;
  writers: string[];
  artists: string[];
  publisher: string;
  localPublisher: string;
  kind: string;
  genre: string;
  year: number;
  language: string;
  format: string;
  totalVolumes: number;
  finished: boolean;
  readUpTo: number;
  owner: string;
  notes: string;
  volumes: ComicsVolume[];
  addedAt: string;
  updatedAt: string;
  coverArt?: ComicsCoverArt;
  coverNone?: string;
}

export interface ComicsVolume {
  number: number;
  owned: boolean;
  isbn: string;
  addedAt: string;
  price: string;
}

export interface ComicsCoverArt {
  source: ComicsCoverSource;
  key: string;
  at: string;
  type: LibrosCoverType;
}

export type ComicsCoverSource = 'anilist' | 'openlibrary' | 'subida';

export interface ComicsResult {
  type: 'comicsResult';
  requestId: string;
  ok: boolean;
  id?: string;
  error?: string;
}

export interface ComicsLookupResult {
  type: 'comicsLookupResult';
  requestId: string;
  ok: boolean;
  found?: ComicsLookupFound[];
  reason?: ComicsLookupReason;
}

export interface ComicsLookupFound {
  source: ComicsCoverSource;
  title: string;
  altTitle: string;
  writers: string[];
  artists: string[];
  volumes: number;
  finished: boolean;
  year: number;
  genres: string[];
}

export type ComicsLookupReason = 'nada' | 'sin-respuesta';

export interface AccesosStatus {
  type: 'accesosStatus';
  accesos: AccesoView[];
  file: string;
  problems: string[];
}

export interface AccesoView {
  id: string;
  name: string;
  description: string;
  url: string;
  canStart: boolean;
  state: AccesoState;
  error?: string;
}

export type AccesoState = 'on' | 'off' | 'starting' | 'unknown';

export interface WebviewReady {
  type: 'webviewReady';
  office?: string;
  floor?: string;
}

export interface LaunchAgent {
  type: 'launchAgent';
  folderPath?: string;
  bypassPermissions?: boolean;
}

export interface FocusAgent {
  type: 'focusAgent';
  id: number;
}

export interface CloseAgent {
  type: 'closeAgent';
  id: number;
}

export interface SaveAgentSeats {
  type: 'saveAgentSeats';
  seats: Record<string, SeatAssignment>;
}

export interface SeatAssignment {
  palette: number;
  hueShift: number;
  seatId: string | null;
}

export interface SaveLayout {
  type: 'saveLayout';
  layout: Record<string, any>;
}

export interface SetSoundEnabled {
  type: 'setSoundEnabled';
  enabled: boolean;
}

export interface SetLastSeenVersion {
  type: 'setLastSeenVersion';
  version: string;
}

export interface SetAlwaysShowLabels {
  type: 'setAlwaysShowLabels';
  enabled: boolean;
}

export interface SetGhostHeadlessAgents {
  type: 'setGhostHeadlessAgents';
  enabled: boolean;
}

export interface SetShadowsEnabled {
  type: 'setShadowsEnabled';
  enabled: boolean;
}

export interface SetOwnerEnabled {
  type: 'setOwnerEnabled';
  enabled: boolean;
}

export interface SetParticlesEnabled {
  type: 'setParticlesEnabled';
  enabled: boolean;
}

export interface SetDayNightMode {
  type: 'setDayNightMode';
  mode: DayNightMode;
}

export interface SetHooksEnabled {
  type: 'setHooksEnabled';
  providerId: string;
  enabled: boolean;
}

export interface HooksConsentResponse {
  type: 'hooksConsentResponse';
  providerId: string;
  choice: HooksConsentChoice;
}

export type HooksConsentChoice = 'install' | 'notNow' | 'never';

export interface SetHooksInfoShown {
  type: 'setHooksInfoShown';
}

export interface SetWatchAllSessions {
  type: 'setWatchAllSessions';
  enabled: boolean;
}

export interface ExportLayout {
  type: 'exportLayout';
}

export interface ImportLayout {
  type: 'importLayout';
}

export interface OpenSessionsFolder {
  type: 'openSessionsFolder';
}

export interface AddExternalAssetDirectory {
  type: 'addExternalAssetDirectory';
  path?: string;
}

export interface RemoveExternalAssetDirectory {
  type: 'removeExternalAssetDirectory';
  path: string;
}

export interface SaveAreaMappings {
  type: 'saveAreaMappings';
  mappings: Record<string, string[]>;
}

export interface SetShowAreas {
  type: 'setShowAreas';
  enabled: boolean;
}

export interface RequestDiagnostics {
  type: 'requestDiagnostics';
}

export interface SetMusicEnabled {
  type: 'setMusicEnabled';
  enabled: boolean;
}

export interface InstallMusicExtension {
  type: 'installMusicExtension';
}

export interface MusicControl {
  type: 'musicControl';
  action: AnonymousSchema_1432;
}

export type AnonymousSchema_1432 = 'previous' | 'togglePlay' | 'next';

export interface DisconnectSpotify {
  type: 'disconnectSpotify';
  account?: string;
}

export interface PlaylistCommand {
  type: 'playlistCommand';
  action: PlaylistAction;
  recipe?: PlaylistRecipe;
  uri?: string;
  id?: string;
  play?: boolean;
  text?: string;
  minutes?: number;
  name?: string;
  uris?: string[];
  mode?: PlaylistImproveMode;
  avoidRecent?: boolean;
  model?: string;
}

export type PlaylistAction =
  | 'open'
  | 'preview'
  | 'reroll'
  | 'reject'
  | 'unreject'
  | 'create'
  | 'cancel'
  | 'keep'
  | 'delete'
  | 'saveRecipe'
  | 'deleteRecipe'
  | 'setAutoPlay'
  | 'describe'
  | 'play'
  | 'openList'
  | 'closeList'
  | 'searchSongs'
  | 'saveList'
  | 'improve'
  | 'applyImprove'
  | 'dropImprove'
  | 'checkLists'
  | 'forget'
  | 'chat'
  | 'stopChat'
  | 'remove'
  | 'swap'
  | 'moreLike'
  | 'redo'
  | 'forgetTaste'
  | 'setChatModel';

export type PlaylistImproveMode = 'more' | 'bin' | 'reroll' | 'discover' | 'text';

export interface RuedaCommand {
  type: 'ruedaCommand';
  action: RuedaAction;
  on?: boolean;
  settings?: RuedaSettingsPatch;
}

export type RuedaAction = 'start' | 'stop' | 'signIn' | 'startup' | 'set';

export interface RuedaSettingsPatch {
  paused?: boolean;
  step?: number;
  toast?: boolean;
  computerName?: string;
}

export interface RefreshConcerts {
  type: 'refreshConcerts';
}

export interface SearchConcerts {
  type: 'searchConcerts';
}

export interface AddConcert {
  type: 'addConcert';
  id: string;
}

export interface DisconnectGoogle {
  type: 'disconnectGoogle';
}

export interface RefreshAgenda {
  type: 'refreshAgenda';
}

export interface AddAgendaItem {
  type: 'addAgendaItem';
  kind: AgendaItemKind;
  title: string;
  date?: string;
  time?: string;
  endTime?: string;
  calendar?: string;
}

export interface CompleteAgendaTask {
  type: 'completeAgendaTask';
  id: string;
}

export interface AgendaPlanAction {
  type: 'agendaPlanAction';
  action: AgendaPlanActionKind;
  ids: string[];
  minutes?: number;
}

export type AgendaPlanActionKind = 'done' | 'skip' | 'minutes';

export interface SetAgendaPlanPrefs {
  type: 'setAgendaPlanPrefs';
  prefs?: AgendaPlanPrefs;
  reset?: boolean;
}

export interface RefreshJardin {
  type: 'refreshJardin';
}

export interface SaveJardinPlant {
  type: 'saveJardinPlant';
  plant: JardinPlantInput;
  fromInbox?: string;
}

export interface DeleteJardinPlant {
  type: 'deleteJardinPlant';
  id: string;
}

export interface MarkJardinCare {
  type: 'markJardinCare';
  plantId: string;
  kind: JardinCareKind;
}

export interface SaveJardinSupply {
  type: 'saveJardinSupply';
  supply: JardinSupplyInput;
}

export interface JardinSupplyInput {
  id?: string;
  name: string;
  category: JardinSupplyCategory;
  quantity: number;
  unit: string;
  min: number;
}

export interface DeleteJardinSupply {
  type: 'deleteJardinSupply';
  id: string;
}

export interface ResolveJardinInbox {
  type: 'resolveJardinInbox';
  id: string;
  action: JardinInboxAction;
  plantId?: string;
  kind?: JardinCareKind;
}

export type JardinInboxAction = 'care' | 'photo' | 'discard';

export interface RemoveJardinPhoto {
  type: 'removeJardinPhoto';
  plantId: string;
  photo: string;
}

export interface RefreshHumo {
  type: 'refreshHumo';
}

export interface StartPomodoro {
  type: 'startPomodoro';
  phase: PomodoroBlock;
}

export type PomodoroBlock = 'focus' | 'short' | 'long';

export interface PausePomodoro {
  type: 'pausePomodoro';
}

export interface ResumePomodoro {
  type: 'resumePomodoro';
}

export interface StopPomodoro {
  type: 'stopPomodoro';
}

export interface RefreshMando {
  type: 'refreshMando';
}

export interface RefreshMandoQueViene {
  type: 'refreshMandoQueViene';
}

export interface CrearMandoTarea {
  type: 'crearMandoTarea';
  tarea: MandoTareaEntrada;
}

export interface MandoTareaEntrada {
  titulo: string;
  notas: string;
  due?: string | null;
  h?: string | null;
  r?: string | null;
}

export interface EditarMandoTarea {
  type: 'editarMandoTarea';
  taskId: string;
  updated: string;
  tarea: MandoTareaEntrada;
}

export interface PalomearMandoTarea {
  type: 'palomearMandoTarea';
  taskId: string;
  updated: string;
  hecha: boolean;
}

export interface BorrarMandoTarea {
  type: 'borrarMandoTarea';
  taskId: string;
  updated: string;
}

export interface RefreshMandoProyectos {
  type: 'refreshMandoProyectos';
}

export interface SubirMandoPendiente {
  type: 'subirMandoPendiente';
  clave: string;
}

export interface RefreshMandoTaller {
  type: 'refreshMandoTaller';
}

export interface GuardarMandoAparato {
  type: 'guardarMandoAparato';
  aparato: MandoTallerEntrada;
}

export interface MandoTallerEntrada {
  id?: string;
  nombre: string;
  tipo?: string;
  estado?: string;
  donde?: string;
  notas?: string;
}

export interface BorrarMandoAparato {
  type: 'borrarMandoAparato';
  id: string;
}

export interface GuardarMandoIdea {
  type: 'guardarMandoIdea';
  aparatoId: string;
  ideaId?: string;
  texto: string;
}

export interface BorrarMandoIdea {
  type: 'borrarMandoIdea';
  aparatoId: string;
  ideaId: string;
}

export interface QuitarMandoFoto {
  type: 'quitarMandoFoto';
  id: string;
}

export interface SubirMandoIdea {
  type: 'subirMandoIdea';
  aparatoId: string;
  ideaId: string;
}

export interface PonerClaveMando {
  type: 'ponerClaveMando';
  clave: string;
  anterior?: string;
}

export interface AbrirCandadoMando {
  type: 'abrirCandadoMando';
  clave: string;
}

export interface CerrarCandadoMando {
  type: 'cerrarCandadoMando';
}

export interface SeguirMandoAvisoGoogle {
  type: 'seguirMandoAvisoGoogle';
}

export interface OcultarMandoCanal {
  type: 'ocultarMandoCanal';
  ocultar: boolean;
}

export interface RefreshEstudio {
  type: 'refreshEstudio';
}

export interface SubirEstudioPendiente {
  type: 'subirEstudioPendiente';
  clave: string;
}

export interface RevisarConexiones {
  type: 'revisarConexiones';
  id?: string;
}

export interface RefreshFrasco {
  type: 'refreshFrasco';
}

export interface SaveFrascoIdea {
  type: 'saveFrascoIdea';
  idea: FrascoIdea;
}

export interface DrawFrascoPapelito {
  type: 'drawFrascoPapelito';
  sinId?: string;
}

export interface SaveFrascoCita {
  type: 'saveFrascoCita';
  cita: FrascoCita;
}

export interface PreviewFrascoSalida {
  type: 'previewFrascoSalida';
  citaId: string;
}

export interface CreateFrascoSalida {
  type: 'createFrascoSalida';
  citaId: string;
  texto: string;
}

export interface SaveFrascoFecha {
  type: 'saveFrascoFecha';
  fecha: FrascoFecha;
}

export interface DeleteFrascoFecha {
  type: 'deleteFrascoFecha';
  id: string;
}

export interface SaveFrascoRecuerdo {
  type: 'saveFrascoRecuerdo';
  recuerdo: FrascoRecuerdo;
}

export interface DeleteFrascoRecuerdo {
  type: 'deleteFrascoRecuerdo';
  id: string;
}

export interface SeenFrascoAviso {
  type: 'seenFrascoAviso';
  id: string;
}

export interface SaveFrascoAjustes {
  type: 'saveFrascoAjustes';
  ajustes: FrascoAjustes;
}

export interface RefreshFarmacia {
  type: 'refreshFarmacia';
}

export interface SubirFarmaciaCompras {
  type: 'subirFarmaciaCompras';
}

export interface CreateSearchRequest {
  type: 'createSearchRequest';
  room: string;
  text: string;
  place?: string;
  when?: string;
  criteriaId: string;
}

export interface LaunchSearchAgent {
  type: 'launchSearchAgent';
  room: string;
  id: string;
}

export interface MarkSearchResult {
  type: 'markSearchResult';
  room: string;
  requestId: string;
  resultId: string;
  mark: SearchResultMarkChoice;
}

export type SearchResultMarkChoice = 'contactado' | 'descartado' | 'ninguno';

export interface DeleteSearchRequest {
  type: 'deleteSearchRequest';
  room: string;
  id: string;
}

export interface SaveSearchCriteria {
  type: 'saveSearchCriteria';
  room: string;
  criteria: SearchCriteriaSet[];
}

export interface ScheduleSearchResult {
  type: 'scheduleSearchResult';
  room: string;
  requestId: string;
  resultId: string;
  title: string;
  date: string;
  time?: string;
}

export interface SaveFreelanceOffer {
  type: 'saveFreelanceOffer';
  offer: FreelanceOfferSpec;
}

export interface SearchOfertas {
  type: 'searchOfertas';
  requestId: string;
  query: string;
}

export interface SaveOfertasWatch {
  type: 'saveOfertasWatch';
  id?: string;
  query: string;
  target?: number;
  mustHave?: string[];
  exclude?: string[];
  reference?: OfertasReference;
  group?: string;
}

export interface SetOfertasWatchGroup {
  type: 'setOfertasWatchGroup';
  id: string;
  group: string;
}

export interface DeleteOfertasWatch {
  type: 'deleteOfertasWatch';
  id: string;
}

export interface CheckOfertas {
  type: 'checkOfertas';
  id?: string;
}

export interface SetOfertasSettings {
  type: 'setOfertasSettings';
  everyMinutes?: number;
  buenFin?: boolean;
  dropPercent?: number;
  disabledSources?: string[];
  groupOrder?: string[];
  navegador?: OfertasBrowserSettings;
}

export interface MarkOfertasAlertsSeen {
  type: 'markOfertasAlertsSeen';
}

export interface OfertasAsistenteInvestigar {
  type: 'ofertasAsistenteInvestigar';
  producto: string;
  precioActual?: number;
  tienda?: string;
  watchId?: string;
  requestId?: string;
  groupKey?: string;
}

export interface OfertasAsistenteSimilares {
  type: 'ofertasAsistenteSimilares';
  producto: string;
  presupuesto?: number;
  watchId?: string;
  requestId?: string;
  groupKey?: string;
}

export interface OfertasAsistenteCancelar {
  type: 'ofertasAsistenteCancelar';
}

export interface SetOfertasAsistente {
  type: 'setOfertasAsistente';
  enabled?: boolean;
  model?: string;
}

export interface DecksOpen {
  type: 'decksOpen';
}

export interface DecksSearch {
  type: 'decksSearch';
  requestId: string;
  query: string;
}

export interface DecksCards {
  type: 'decksCards';
  ids: number[];
}

export interface DecksSave {
  type: 'decksSave';
  deck: DecksDeck;
}

export interface DecksDelete {
  type: 'decksDelete';
  id: string;
}

export interface DecksImport {
  type: 'decksImport';
  requestId: string;
  text: string;
}

export interface ColeccionOpen {
  type: 'coleccionOpen';
}

export interface ColeccionSave {
  type: 'coleccionSave';
  requestId: string;
  game: ColeccionGame;
}

export interface ColeccionDelete {
  type: 'coleccionDelete';
  requestId: string;
  id: string;
}

export interface ColeccionCoverFind {
  type: 'coleccionCoverFind';
  id: string;
}

export interface ColeccionCoverRun {
  type: 'coleccionCoverRun';
  action: ColeccionCoverRunAction;
}

export type ColeccionCoverRunAction = 'start' | 'stop';

export interface ColeccionCoverPick {
  type: 'coleccionCoverPick';
  requestId: string;
  id: string;
  n: number;
  stamp: string;
}

export interface ColeccionCoverRemove {
  type: 'coleccionCoverRemove';
  requestId: string;
  id: string;
}

export interface ColeccionIgdbKey {
  type: 'coleccionIgdbKey';
  requestId: string;
  clientId: string;
  clientSecret: string;
}

export interface ColeccionIgdbKeyRemove {
  type: 'coleccionIgdbKeyRemove';
  requestId: string;
}

export interface ColeccionSetCondition {
  type: 'coleccionSetCondition';
  requestId: string;
  ids: string[];
  condition: string;
}

export interface ColeccionCoverDismiss {
  type: 'coleccionCoverDismiss';
  requestId: string;
  id: string;
  stamp: string;
}

export interface LibrosOpen {
  type: 'librosOpen';
}

export interface LibrosSave {
  type: 'librosSave';
  requestId: string;
  book: LibrosBook;
}

export interface LibrosDelete {
  type: 'librosDelete';
  requestId: string;
  id: string;
}

export interface LibrosLookup {
  type: 'librosLookup';
  requestId: string;
  isbn: string;
}

export interface LibrosCoverFind {
  type: 'librosCoverFind';
  id: string;
}

export interface LibrosCoverRun {
  type: 'librosCoverRun';
  action: LibrosCoverRunAction;
}

export type LibrosCoverRunAction = 'start' | 'stop';

export interface LibrosCoverPick {
  type: 'librosCoverPick';
  requestId: string;
  id: string;
  n: number;
  stamp: string;
}

export interface LibrosCoverDismiss {
  type: 'librosCoverDismiss';
  requestId: string;
  id: string;
  stamp: string;
}

export interface LibrosCoverRemove {
  type: 'librosCoverRemove';
  requestId: string;
  id: string;
}

export interface ComicsOpen {
  type: 'comicsOpen';
}

export interface ComicsSave {
  type: 'comicsSave';
  requestId: string;
  series: ComicsSeries;
}

export interface ComicsDelete {
  type: 'comicsDelete';
  requestId: string;
  id: string;
}

export interface ComicsLookup {
  type: 'comicsLookup';
  requestId: string;
  title: string;
  kind: string;
}

export interface ComicsCoverFind {
  type: 'comicsCoverFind';
  id: string;
}

export interface ComicsCoverRun {
  type: 'comicsCoverRun';
  action: LibrosCoverRunAction;
}

export interface ComicsCoverPick {
  type: 'comicsCoverPick';
  requestId: string;
  id: string;
  n: number;
  stamp: string;
}

export interface ComicsCoverDismiss {
  type: 'comicsCoverDismiss';
  requestId: string;
  id: string;
  stamp: string;
}

export interface ComicsCoverRemove {
  type: 'comicsCoverRemove';
  requestId: string;
  id: string;
}

export interface AccesosOpen {
  type: 'accesosOpen';
}

export interface AccesosStart {
  type: 'accesosStart';
  id: string;
}
