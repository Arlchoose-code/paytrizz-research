export type UserRole = "admin" | "member";

export interface AuthUser {
  id: number;
  role: UserRole;
  name: string;
  email: string;
  is_active: boolean;
  must_change_password: boolean;
  two_factor_enabled?: boolean;
  two_factor_email?: string;
  mail_policy_accepted_at?: string | null;
  member_id?: number | null;
  member_slug?: string;
}

export interface MediaAsset {
  id: number;
  module: string;
  visibility: "public" | "private";
  kind: string;
  path_original: string;
  path_medium?: string | null;
  path_thumb?: string | null;
  mime: string;
  size_bytes: number;
  original_name: string;
  alt_text?: string | null;
  uploaded_by_id?: number | null;
  created_at?: string;
}

export interface Category {
  id: number;
  scope: string;
  name: string;
  slug: string;
  description?: string | null;
  sort_order?: number;
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
  usage_count?: number;
}

export interface MemberExperience {
  id?: number;
  member_id?: number;
  company: string;
  position: string;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_current: boolean;
  description?: string | null;
  sort_order: number;
}

export interface MemberEducation {
  id?: number;
  member_id?: number;
  institution: string;
  degree?: string | null;
  field_of_study?: string | null;
  start_year: number;
  end_year?: number | null;
  description?: string | null;
  sort_order: number;
}

export interface MemberCertificate {
  id?: number;
  member_id?: number;
  title: string;
  issuer: string;
  issued_at?: string | null;
  expires_at?: string | null;
  credential_url?: string | null;
  media_id?: number | null;
  media?: MediaAsset | null;
  sort_order: number;
}

export interface MemberLink {
  id?: number;
  member_id?: number;
  platform: string;
  label?: string | null;
  url: string;
  sort_order: number;
}

export interface TeamMember {
  id: number;
  user_id: number;
  slug: string;
  name: string;
  role_title?: string | null;
  focus_area?: string | null;
  bio?: string | null;
  skills?: string[] | null;
  location?: string | null;
  avatar_media_id?: number | null;
  cv_media_id?: number | null;
  is_cv_public: boolean;
  is_published: boolean;
  is_featured: boolean;
  sort_order: number;
  avatar_media?: MediaAsset | null;
  cv_media?: MediaAsset | null;
  user?: { id: number; email: string; role: string; is_active: boolean; must_change_password: boolean } | null;
  experiences?: MemberExperience[];
  educations?: MemberEducation[];
  certificates?: MemberCertificate[];
  links?: MemberLink[];
}

export interface Contributor {
  member_id: number;
  role_label: string;
  sort_order: number;
  member?: TeamMember;
}

export interface BenchmarkMetric {
  metric?: string;
  benchmark?: string;
  name?: string;
  score: number;
  baseline?: number;
  unit?: string;
}

export interface AIModel {
  id: number;
  slug: string;
  name: string;
  version?: string | null;
  summary?: string | null;
  content?: string | null;
  cover_media_id?: number | null;
  category_id?: number | null;
  params_label?: string | null;
  size_label?: string | null;
  context_label?: string | null;
  license?: string | null;
  release_date?: string | null;
  specs_json?: Record<string, string | number> | string | null;
  benchmarks_json?: BenchmarkMetric[] | string | null;
  install_snippet?: string | null;
  hf_url?: string | null;
  github_url?: string | null;
  demo_url?: string | null;
  paper_url?: string | null;
  bibtex?: string | null;
  is_featured: boolean;
  status: "draft" | "pending" | "published" | "rejected";
  created_by?: number;
  review_note?: string | null;
  scheduled_publish_at?: string | null;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
  cover_media?: MediaAsset | null;
  category?: Category | null;
  contributors?: Contributor[];
  tags?: Tag[];
}

export interface WorkProjectImage {
  id?: number;
  project_id?: number;
  media_id: number;
  caption?: string | null;
  sort_order: number;
  media?: MediaAsset | null;
}

export interface WorkProject {
  id: number;
  slug: string;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  cover_media_id?: number | null;
  category_id?: number | null;
  client_name?: string | null;
  project_url?: string | null;
  repo_url?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  is_case_study: boolean;
  challenge?: string | null;
  solution?: string | null;
  result?: string | null;
  is_featured: boolean;
  status: "draft" | "pending" | "published" | "rejected";
  created_by?: number;
  review_note?: string | null;
  scheduled_publish_at?: string | null;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
  cover_media?: MediaAsset | null;
  category?: Category | null;
  contributors?: Contributor[];
  images?: WorkProjectImage[];
  tags?: Tag[];
}

export interface Publication {
  id: number;
  type: "research" | "newsroom";
  slug: string;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  cover_media_id?: number | null;
  category_id?: number | null;
  reading_minutes: number;
  paper_url?: string | null;
  code_url?: string | null;
  bibtex?: string | null;
  is_featured: boolean;
  status: "draft" | "pending" | "published" | "rejected";
  created_by?: number;
  review_note?: string | null;
  scheduled_publish_at?: string | null;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
  cover_media?: MediaAsset | null;
  category?: Category | null;
  contributors?: Contributor[];
  tags?: Tag[];
}

export interface SEOSetting {
  id?: number;
  page_key: string;
  title: string;
  description?: string | null;
  og_media_id?: number | null;
  robots_index: boolean;
  og_media?: MediaAsset | null;
}

export interface PageSection {
  id: number;
  page_id: number;
  key: string;
  type: string;
  title?: string | null;
  content_json?: string | Record<string, unknown> | null;
  sort_order: number;
  is_active: boolean;
}

export interface PageRecord {
  id: number;
  key: string;
  title: string;
  is_active: boolean;
  updated_at?: string;
  sections?: PageSection[];
  seo_setting?: SEOSetting | null;
}

export interface MenuItem {
  id: number;
  location: string;
  parent_id?: number | null;
  label: string;
  url: string;
  is_external: boolean;
  sort_order: number;
  is_active: boolean;
  children?: MenuItem[];
}

export interface SocialLink {
  id: number;
  platform: string;
  label: string;
  icon_name?: string | null;
  url: string;
  sort_order: number;
  is_active: boolean;
}

export interface SiteSetting {
  id: number;
  group: string;
  key: string;
  value: string;
  type: string;
  is_public: boolean;
}

export interface InquiryReply {
  id: number;
  inquiry_id: number;
  sender_user_id?: number | null;
  from_address: string;
  body_text: string;
  body_html?: string | null;
  delivery_status?: string;
  ses_message_id?: string | null;
  sent_at?: string | null;
  created_at?: string;
}

export interface Inquiry {
  id: number;
  ticket_code: string;
  topic: string;
  member_id?: number | null;
  name: string;
  email: string;
  company?: string | null;
  phone?: string | null;
  subject: string;
  message: string;
  status: "new" | "in_progress" | "replied" | "closed" | "spam";
  created_at: string;
  replies?: InquiryReply[];
}

export interface NewsletterSubscriber {
  id: number;
  email: string;
  name?: string | null;
  status: "active" | "unsubscribed" | "bounced" | "complained";
  source?: string | null;
  created_at: string;
}

export interface ContentRevision {
  id: number;
  entity_type: "model" | "work" | "publication";
  entity_id: number;
  submitted_by?: number;
  payload_json: string | Record<string, unknown>;
  summary_note?: string;
  status: "pending" | "approved" | "rejected";
  reviewed_by?: number | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  created_at: string;
  submitter?: { id: number; name: string; email: string };
  reviewer?: { id: number; name: string; email: string };
}

export interface EmailTemplate {
  id: number;
  key: string;
  name: string;
  subject: string;
  body_html: string;
  body_text: string;
  variables_json?: string[] | string | null;
  is_active: boolean;
}

export interface EmailOutbox {
  id: number;
  template_key?: string | null;
  to_email: string;
  subject: string;
  body_html: string;
  body_text: string;
  status: "pending" | "sent" | "failed";
  attempts: number;
  max_attempts: number;
  last_error?: string | null;
  sent_at?: string | null;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_user_id?: number | null;
  module: string;
  action: string;
  entity_type?: string | null;
  entity_id?: number | null;
  description?: string | null;
  meta_json?: string | Record<string, unknown> | null;
  ip?: string | null;
  user_agent?: string | null;
  created_at: string;
  actor?: { id: number; name: string; email: string };
}

export interface Mailbox {
  id: number;
  owner_type: "company" | "member";
  user_id?: number | null;
  local_part: string;
  address: string;
  display_name: string;
  signature_html?: string | null;
  color: string;
  is_default: boolean;
  auto_reply_enabled?: boolean;
  auto_reply_subject?: string;
  auto_reply_body?: string;
  auto_reply_start_at?: string | null;
  auto_reply_end_at?: string | null;
  status: "active" | "deleted";
  deleted_at?: string | null;
  purge_after?: string | null;
  unread_count?: number;
}

export interface MailAddress {
  name?: string;
  address: string;
}

export interface MailAttachment {
  id: number;
  mailbox_id?: number | null;
  message_id?: number | null;
  original_name: string;
  mime: string;
  size_bytes: number;
}

export interface MailLabel {
  id: number;
  mailbox_id?: number | null;
  name: string;
  color: string;
}

export interface MailMessage {
  id: number;
  mailbox_id: number;
  thread_id?: number | null;
  direction: "inbound" | "outbound" | "internal";
  folder: "inbox" | "archive" | "sent" | "drafts" | "spam" | "trash";
  state: "received" | "draft" | "queued" | "scheduled" | "sent" | "failed";
  from_address: string;
  from_name?: string | null;
  rfc_message_id?: string | null;
  in_reply_to?: string | null;
  references_hdr?: string | null;
  reply_to_json?: MailAddress[];
  to_json?: MailAddress[];
  cc_json?: MailAddress[];
  bcc_json?: MailAddress[];
  subject: string;
  snippet: string;
  body_text: string;
  body_html?: string | null;
  has_attachments: boolean;
  is_read: boolean;
  is_starred: boolean;
  snoozed_until?: string | null;
  scheduled_at?: string | null;
  send_after?: string | null;
  delivery_status?: string;
  retry_attempts?: number;
  last_error?: string | null;
  sort_at: string;
  sent_at?: string | null;
  received_at?: string | null;
  mailbox?: Mailbox | null;
  attachments?: MailAttachment[];
  labels?: MailLabel[];
  thread_messages?: MailMessage[];
}

export interface MailLog {
  id: number;
  actor_user_id?: number | null;
  mailbox_id?: number | null;
  mailbox_address?: string | null;
  event: string;
  meta_json?: string | Record<string, unknown> | null;
  ip?: string | null;
  user_agent?: string | null;
  created_at: string;
  actor?: { id: number; name: string; email: string };
}

export interface ReservedMailName {
  id: number;
  local_part: string;
  reason?: string | null;
}

export interface MailSubscription {
  id: number;
  mailbox_id: number;
  sender_address: string;
  sender_name?: string | null;
  unsubscribe_http?: string | null;
  unsubscribe_mailto?: string | null;
  status: "active" | "unsubscribed" | "blocked";
  last_seen_at?: string | null;
}

export interface MailFolderCounts {
  inbox: number;
  starred: number;
  snoozed: number;
  sent: number;
  drafts: number;
  scheduled: number;
  archive: number;
  all_mail: number;
  spam: number;
  trash: number;
}

export interface PaginatedData<T> {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  data: T[];
}

export interface MemberProfileBundle {
  member: TeamMember;
  models: AIModel[];
  work: WorkProject[];
  publications: Publication[];
}

export interface NotificationItem {
  id: number;
  user_id: number;
  type: string;
  title: string;
  body: string;
  link_url: string;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface CannedReply {
  id: number;
  user_id?: number | null;
  scope: "shared" | "personal";
  title: string;
  category: string;
  subject: string;
  body_html: string;
  body_text: string;
  created_at?: string;
}

export interface NewsletterBroadcast {
  id: number;
  subject: string;
  body_html: string;
  body_text: string;
  recipient_count: number;
  status: "draft" | "queued" | "sent";
  sent_at?: string | null;
  created_at: string;
  sent_by?: { id: number; name: string; email: string } | null;
}

export interface AnalyticsSummary {
  days?: number;
  total_7d: number;
  total_30d: number;
  total_range?: number;
  prev_range_total?: number;
  peak_day?: { date: string; views: number };
  by_type?: Array<{ entity_type: string; views: number }>;
  daily: Array<{ date: string; views: number }>;
  activity_daily?: Array<{
    date: string;
    mail_sent: number;
    mail_received: number;
    inquiries: number;
  }>;
  top_content: Array<{
    entity_type: string;
    entity_slug: string;
    views: number;
    title: string;
    href: string;
  }>;
}

export interface DNSCheckResult {
  domain: string;
  aws_region: string;
  checked_at: string;
  records: Array<{
    type: string;
    host: string;
    status: "ok" | "warning" | "missing";
    values: string[];
    message: string;
  }>;
}
