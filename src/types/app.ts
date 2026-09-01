import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Feedback {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    userId?: string;
    username?: string;
    pageUrl?: string;
    email?: string;
    category?: LookupValue;
    categoryOther?: string;
    details?: string;
    chat_history?: string;
    status?: LookupValue;
  };
}

export interface Kontakt {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    userId?: string;
    username?: string;
    pageUrl?: string;
    email?: string;
    category?: LookupValue;
    categoryOther?: string;
    details?: string;
    attachment_1?: string;
    attachment_2?: string;
    attachment_3?: string;
    status?: LookupValue;
  };
}

export const APP_IDS = {
  FEEDBACK: '6a5b6258ef320c12820218a2',
  KONTAKT: '6a5b625f0657052dbd6f285b',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'feedback': {
    category: [{ key: "inaccurate", get label() { return lookupLabel('feedback', 'category', "inaccurate") ?? "{'label': 'Ungenaue oder falsche Antwort', 'translations': None}"; } }, { key: "inappropriate", get label() { return lookupLabel('feedback', 'category', "inappropriate") ?? "{'label': 'Unangemessener Inhalt', 'translations': None}"; } }, { key: "technical", get label() { return lookupLabel('feedback', 'category', "technical") ?? "{'label': 'Technisches Problem', 'translations': None}"; } }, { key: "other", get label() { return lookupLabel('feedback', 'category', "other") ?? "{'label': 'Anderes', 'translations': None}"; } }],
    status: [{ key: "open", get label() { return lookupLabel('feedback', 'status', "open") ?? "{'label': 'Offen', 'translations': None}"; } }, { key: "in_progress", get label() { return lookupLabel('feedback', 'status', "in_progress") ?? "{'label': 'In Bearbeitung', 'translations': None}"; } }, { key: "done", get label() { return lookupLabel('feedback', 'status', "done") ?? "{'label': 'Abgeschlossen', 'translations': None}"; } }],
  },
  'kontakt': {
    category: [{ key: "question", get label() { return lookupLabel('kontakt', 'category', "question") ?? "{'label': 'Allgemeine Frage', 'translations': None}"; } }, { key: "technical", get label() { return lookupLabel('kontakt', 'category', "technical") ?? "{'label': 'Technisches Problem', 'translations': None}"; } }, { key: "account", get label() { return lookupLabel('kontakt', 'category', "account") ?? "{'label': 'Konto & Zugang', 'translations': None}"; } }, { key: "suggestion", get label() { return lookupLabel('kontakt', 'category', "suggestion") ?? "{'label': 'Feedback oder Verbesserungsvorschlag', 'translations': None}"; } }, { key: "other", get label() { return lookupLabel('kontakt', 'category', "other") ?? "{'label': 'Anderes', 'translations': None}"; } }],
    status: [{ key: "open", get label() { return lookupLabel('kontakt', 'status', "open") ?? "{'label': 'Offen', 'translations': None}"; } }, { key: "in_progress", get label() { return lookupLabel('kontakt', 'status', "in_progress") ?? "{'label': 'In Bearbeitung', 'translations': None}"; } }, { key: "done", get label() { return lookupLabel('kontakt', 'status', "done") ?? "{'label': 'Abgeschlossen', 'translations': None}"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'feedback': {
    'userId': 'string/text',
    'username': 'string/text',
    'pageUrl': 'string/url',
    'email': 'string/email',
    'category': 'lookup/select',
    'categoryOther': 'string/text',
    'details': 'string/textarea',
    'chat_history': 'string/textarea',
    'status': 'lookup/select',
  },
  'kontakt': {
    'userId': 'string/text',
    'username': 'string/text',
    'pageUrl': 'string/url',
    'email': 'string/email',
    'category': 'lookup/select',
    'categoryOther': 'string/text',
    'details': 'string/textarea',
    'attachment_1': 'file',
    'attachment_2': 'file',
    'attachment_3': 'file',
    'status': 'lookup/select',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateFeedback = StripLookup<Feedback['fields']>;
export type CreateKontakt = StripLookup<Kontakt['fields']>;