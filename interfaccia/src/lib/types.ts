// Hand-written mirrors of backend/models/game.py — keep in sync with the Pydantic models.
export type Role = "GOVERNMENT" | "DEPUTY" | "SENATOR";
export type Status = "GREEN" | "BLUE" | "RED" | "GOLD" | "GREY";
export type RoleSlot = Role;
export type SlotType = "STARTER" | "BENCH";

export interface JobInfo {
  running: boolean;
  name: string | null;
  message: string | null;
  error: boolean;
  started_at: string | null;
  finished_at: string | null;
}

export interface GameState {
  bootstrapped: boolean;
  season_name: string;
  is_preseason: boolean;
  gw: string | null;
  gw_label: string | null;
  virtual_date: string | null;
  real_today: string;
  phase: "OPEN" | "LOCKED"; // always OPEN since the daily lock
  market_open: boolean;
  lock_at: string; // today 23:59 Europe/Rome (ISO, server-anchored)
  activation_at: string; // next 00:00 Europe/Rome (ISO)
  last_sync_date: string | null;
  last_consolidated_gw: string | null;
  job: JobInfo | null;
}

export interface Politician {
  id: string;
  full_name: string;
  first_name: string;
  last_name: string;
  role: Role;
  seat: string | null;
  gov_title: string | null;
  party_group: string;
  constituency: string | null;
  photo_url: string | null;
  official_url: string | null;
  price: number;
  price_change: number;
  avg4: number;
  week_points: number;
  attendance_pct: number | null;
  valid: number;
  attended: number;
  mission: number;
  attendance_points: number;
  daily_delta: number;
  status: Status;
  owners_pct: number;
  portrait: Portrait | null;
}

export interface WeekPoint {
  gw: string;
  label: string;
  points: number;
  attendance_pct: number | null;
  consolidated: boolean;
}

export interface ActionOut {
  date: string;
  label: string;
  points: number;
  rule: string;
  url: string | null;
}

export interface PublicCorrection {
  id: string;
  kind: "exclude" | "adjust" | "add";
  date: string;
  gw_label: string;
  label: string;
  old_points: number | null;
  points: number;
  reason: string;
  source_url: string | null;
  created_at: string;
  active: boolean;
  revoked_at: string | null;
  from_report: boolean;
}

export interface PoliticianDetail extends Politician {
  history: WeekPoint[];
  recent_actions: ActionOut[];
  key_actions: ActionOut[];
  price_history: { gw: string; price: number }[];
  corrections: PublicCorrection[];
}

export interface PoliticianList {
  items: Politician[];
  total: number;
}

export interface SquadMember {
  politician: Politician;
  slot_type: SlotType;
  role_slot: RoleSlot;
  bench_order: number | null;
  is_captain: boolean;
  purchase_price: number;
  live_points: number;
  sub_ready: boolean;
}

export interface DiaryItem {
  date: string;
  politician_id: string;
  politician_name: string;
  text: string;
  points: number;
  url: string | null;
}

export interface SquadWeek {
  gw: string;
  label: string;
  points: number;
}

export interface Squad {
  id: string;
  name: string;
  color1: string;
  color2: string;
  icon_id: string;
  credits: number;
  members: SquadMember[];
  complete: boolean;
  total_points: number;
  week_points: number;
  day_delta: number;
  national_rank: number | null;
  can_edit: boolean; // always true: changes after the first activation are pending until 00:00
  activated: boolean; // false until the first complete coalition (then every change is "in attesa")
  active_date: string | null;
  active_members: SquadMember[]; // lineup ACTIVE TODAY (arc); `members` = roster from 00:00 tomorrow
  pending: PendingChange[];
  lock_at: string;
  activation_at: string;
  diary: DiaryItem[];
  history: SquadWeek[];
}

export type PendingKind = "IN" | "OUT" | "CAPTAIN" | "TO_STARTER" | "TO_BENCH" | "ORDER";
/** A change saved today, active from 00:00 (mirror of backend PendingChange). */
export interface PendingChange {
  kind: PendingKind;
  politician: Politician;
  counterpart: Politician | null; // IN: who leaves · OUT: who arrives · CAPTAIN: today's captain
}

export interface Me {
  user_id: string;
  role: string;
  has_squad: boolean;
}

export interface StandingRow {
  rank: number;
  squad_id: string;
  squad_name: string;
  color1: string;
  color2: string;
  icon_id: string;
  points: number;
  week_points: number;
  is_me: boolean;
}

export interface League {
  id: string;
  name: string;
  league_type: "GLOBAL" | "PRIVATE";
  market_mode: string;
  duration: string;
  duration_label: string;
  start_gw: string;
  end_gw: string;
  invite_code: string | null;
  auction_deadline: string | null;
  members_count: number;
  my_rank: number | null;
  is_owner: boolean;
}

export interface LeagueDetail extends League {
  standings: StandingRow[];
}

export interface LeaguePreview {
  id: string;
  name: string;
  duration_label: string;
  members_count: number;
  already_member: boolean;
}

export interface BulletinRow {
  politician: Politician;
  value: number;
}

export interface Bulletin {
  gw: string | null;
  gw_label: string | null;
  stakanovisti: BulletinRow[];
  assenteisti: BulletinRow[];
  top_scorers: BulletinRow[];
  most_bought: BulletinRow[];
  politicians_count: number;
  squads_count: number;
}

export interface AuctionBid {
  politician: Politician;
  amount: number;
}

export interface AuctionResult {
  round: number;
  politician_name: string;
  squad_name: string;
  amount: number;
}

export type RevealedBidStatus = "won" | "outbid" | "invalid" | "taken";

export interface RevealedBid {
  squad_name: string;
  amount: number;
  status: RevealedBidStatus;
  is_mine: boolean;
}

export interface AuctionLot {
  politician: Politician;
  winner_squad_name: string | null;
  amount: number | null;
  bids: RevealedBid[];
}

export interface AuctionRound {
  round: number;
  resolved_at: string;
  lots: AuctionLot[];
}

export interface AuctionSquadMember {
  politician: Politician;
  slot_type: SlotType;
  role_slot: RoleSlot;
  is_captain: boolean;
  purchase_price: number;
}

export interface AuctionState {
  round: number;
  deadline: string;
  round_hours: number;
  credits: number;
  committed: number;
  members: AuctionSquadMember[];
  my_bids: AuctionBid[];
  taken_ids: string[];
  results: AuctionResult[];
  complete: boolean;
}

export interface SourceDay {
  date: string;
  camera: number;
  senato: number;
  cdm: number;
  errors: string[]; // sources unreachable at the last check (re-checked automatically)
  incomplete: boolean; // votes listed but each MP's vote not yet published
  at: string | null;
}

/** Open Data freshness for the Regia (mirror of backend SourcesOut). */
export interface SourcesOut {
  camera_latest: string | null;
  senato_latest: string | null;
  checked_at: string | null;
  last_sync_date: string | null;
  autopilot_at: string | null;
  days: SourceDay[];
}

export interface AdminLogRow {
  id: string;
  at: string;
  action: string;
  detail: string;
}

export interface JobAccepted {
  accepted: boolean;
  message: string;
}

export interface ScoringRule {
  key: string;
  label: string;
  CAMERA: number | null;
  SENATO: number | null;
  GOVERNO: number | null;
  automated: boolean;
  gov_note?: string;
  cap_note?: string;
}

export interface RulesOut {
  season: { name: string; legislature: number; season_start: string; is_preseason: boolean };
  budget: number;
  starter_slots: Record<RoleSlot, number>;
  bench_slots: Record<Role, number>;
  captain_multiplier: number;
  lineup_lock: string;
  scoring: ScoringRule[];
  durations: Record<string, string>;
  market_modes: Record<string, string>;
}

export type ReportCategory = "attendance" | "vote" | "cdm" | "role_party" | "identity" | "other";
export type ReportStatus = "open" | "confirmed" | "rejected";

export interface ReportAck {
  ok: boolean;
  id: string;
  message: string;
}

export interface AdminReport {
  id: string;
  politician_id: string;
  politician_name: string;
  politician_role: string;
  official_url: string | null;
  category: ReportCategory;
  message: string;
  source_url: string | null;
  action: { date: string; label: string; points: number; url: string | null } | null;
  reporter_type: "player" | "public";
  contact_name: string | null;
  contact_email: string | null;
  contact_role: string | null;
  status: ReportStatus;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface AdminActionRow {
  id: string;
  date: string;
  gw: string;
  rule: string;
  points: number;
  label: string;
  url: string | null;
  excluded: boolean;
  manual: boolean;
  original_points: number | null;
}

export interface RuleOption {
  rule: string;
  label: string;
  points: number;
}

export interface Correction {
  id: string;
  kind: "exclude" | "adjust" | "add";
  politician_id: string;
  politician_name: string;
  date: string;
  gw: string;
  gw_label: string;
  rule: string;
  label: string;
  old_points: number | null;
  points: number;
  reason: string;
  active: boolean;
  created_at: string;
  revoked_at: string | null;
}

export interface DeleteOut {
  ok: boolean;
  message: string;
}

export interface NotifySettings {
  vapid_public_key: string;
  push_auction: boolean;
  push_lock: boolean;
  push_watch: boolean;
  email_digest: boolean;
  devices: number;
}

export type NotifyPref = "push_auction" | "push_lock" | "push_watch" | "email_digest";

export interface OkOut {
  ok: boolean;
  message: string;
}

export interface BackupRow {
  id: string;
  kind: "weekly" | "manual";
  gw: string | null;
  gw_label: string | null;
  created_at: string;
  created_by: string;
  size: number;
  counts: Record<string, number>;
  expired: boolean;
  filename: string;
}

export interface WatchItem {
  politician: Politician;
  added_at: string;
  price_at_add: number;
  since_add: number;
}

export interface WatchlistOut {
  items: WatchItem[];
  ids: string[];
  max: number;
}

export interface CompareMember {
  politician_id: string;
  full_name: string;
  last_name: string;
  role: Role;
  points: number;
  captain: boolean;
  common: boolean;
}

export interface CompareSide {
  squad_id: string;
  name: string;
  color1: string;
  color2: string;
  icon_id: string;
  is_me: boolean;
  total: number;
  weeks_won: number;
}

export interface CompareWeek {
  gw: string;
  label: string;
  me: number | null;
  other: number | null;
  live: boolean;
}

export interface CoalitionCompare {
  league_id: string;
  league_name: string;
  me: CompareSide;
  other: CompareSide;
  weeks: CompareWeek[];
  lineup_gw: string | null;
  lineup_label: string | null;
  me_lineup: CompareMember[];
  other_lineup: CompareMember[];
}

export interface Portrait {
  url: string;
  author: string;
  license: string;
  license_url: string | null;
  source_url: string;
}

export interface PortraitRow {
  politician_id: string;
  full_name: string;
  role: Role;
  url: string;
  author: string;
  license: string;
  source_url: string;
  hidden: boolean;
  hidden_reason: string | null;
}

export interface PortraitsOut {
  politicians: number;
  with_portrait: number;
  hidden: number;
  auto_generated: number;
  last_auto_run: string | null;
  items: PortraitRow[];
}

export interface RunOut {
  message: string;
}

export interface DayEvent {
  id: string;
  source_system: "CAMERA" | "SENATO" | "GOVERNO";
  event_type: string;
  title: string;
  outcome: "APPROVED" | "REJECTED" | "HELD";
  url: string | null;
  scored: number;
  points: number;
}

export interface DayTop {
  politician: Politician;
  points: number;
}

export interface AgendaItem {
  chamber: "CAMERA" | "SENATO" | "GOVERNO";
  title: string;
  roles: string[];
  url: string;
}

export interface Bollettino {
  day: string | null;
  events: DayEvent[];
  day_top: DayTop[];
  day_flop: DayTop[];
  tomorrow: string;
  agenda: AgendaItem[];
  agenda_note: string;
}

export interface BenchOrderIn {
  order: string[];
}

export interface RivalSquad {
  squad_id: string;
  name: string;
  color1: string;
  color2: string;
  icon_id: string;
  is_me: boolean;
  activated: boolean;
  active_date: string | null;
  credits_spent: number;
  week_points: number;
  members: SquadMember[];
}

export interface PlayerHit {
  user_id: string;
  name: string;
  email: string;
  squad_id: string | null;
  squad_name: string | null;
  created_at: string | null;
  total_points: number;
}
