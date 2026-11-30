export type Lang = 'ta' | 'en' | 'hi' | 'te' | 'ml' | 'kn'
export type DetectedLang = Lang | 'tanglish'

export interface Profile {
  name: string; age: string; sex: '' | 'Female' | 'Male' | 'Other'; phone: string; district: string; pin: string
  bloodGroup: string; conditions: string; allergies: string; emergencyName: string; emergencyPhone: string
}
export interface User { name: string; contact: string; role: 'patient' | 'caregiver'; passHash: string; salt: string; guest: boolean }

export interface Reminder {
  id: string; name: string; dosage: string; frequency: string; timing: string; duration: string; time: string
  source: 'manual' | 'prescription' | 'chat'; memberId?: string; createdAt: string; active: boolean; demo?: boolean
}
export interface DoseLog { id: string; reminderId: string; date: string; status: 'taken' | 'skipped' | 'snoozed'; at: string; snoozeUntil?: string }

export type RecordType = 'prescription' | 'report' | 'symptom' | 'appointment' | 'medication' | 'followup' | 'note'
export interface RecordItem { id: string; type: RecordType; title: string; date: string; summary: string; data?: unknown; origin: 'document' | 'user' | 'ai-confirmed'; demo?: boolean }

export interface Why { provided: string[]; extracted: string[]; meaning: string; uncertain: string[]; whyConsult: string; sources: Source[] }
export interface Source { name: string; url: string }

export interface ReminderDraft { name: string; dosage: string; frequency: string; timing: string; duration: string; time: string; timeLabel: string }
export interface SymptomSummary {
  main: string; duration: string; temperature: string; severity: string; associated: string; history: string
  medications: string; pregnancy: string; unanswered: string[]; lang: DetectedLang; createdAt: string
}
export interface SymptomSession { kind: 'symptom'; data: Partial<SymptomSummary>; asking: string | null; lang: DetectedLang }
export interface BpSession { kind: 'bp'; sys: number; dia: number; lang: DetectedLang }
export type Session = SymptomSession | BpSession | null

export interface EmergencyInfo { signs: string[] }
export interface AgentStep { agent: string; note: string }
export interface AgentResult {
  agent: string; trail: AgentStep[]; detected: DetectedLang; understood?: string
  text: string; secondary?: string; tanglish?: string
  emergency?: EmergencyInfo; urgent?: boolean
  actions?: { label: string; to: string }[]
  reminderDraft?: ReminderDraft; summary?: SymptomSummary; askedField?: string
  why?: Why; session: Session; engine: 'demo-rules' | 'llm'
}
export interface ChatMsg { id: string; role: 'user' | 'ai'; text: string; via?: 'voice' | 'text' | 'scenario'; at: string; result?: AgentResult; audioUrl?: string }
export interface Conversation { id: string; title: string; startedAt: string; messages: ChatMsg[]; session: Session }

export interface FamilyMember {
  id: string; name: string; relation: string; age: string; phone: string; caregiver: boolean
  consent: { reminders: boolean; records: boolean; emergency: boolean }; activity: { at: string; text: string }[]; demo?: boolean
}
export interface Appointment {
  id: string; hospital: string; hospitalAddress: string; department: string; doctor: string; date: string; time: string
  contactName: string; contactPhone: string; reason: string; status: string; createdAt: string; message: string
}
export interface LabRow { test: string; value: number | null; raw: string; unit: string; range: string; low: number | null; high: number | null; status: 'in' | 'low' | 'high' | 'unknown' }
export interface LabReport { id: string; date: string; lab: string; rows: LabRow[]; origin: 'document'; demo?: boolean; fileName: string }
export interface AuditEntry { at: string; action: string; detail: string }
export interface Preventive {
  water: Record<string, number>; activity: Record<string, number>; sleep: Record<string, number>; waterGoal: number
  goals: { id: string; text: string; done: boolean }[]; checkups: { id: string; title: string; due: string; done: boolean }[]
}
export interface WearableReading { id: string; metric: 'Heart rate' | 'SpO₂' | 'Steps' | 'Sleep' | 'Blood pressure' | 'Active minutes'; value: string; unit: string; source: string; at: string; simulated: boolean }
export interface Settings {
  consentMemory: boolean; consentVoiceStore: boolean; consentCloudAI: boolean; consentCaregiverShare: boolean
  retentionDays: number; speechRate: number; largeText: boolean; highContrast: boolean; autoSpeak: boolean; ttsEngine: 'auto' | 'device' | 'online'; autoListen: boolean; voiceReminders: boolean
}
export interface AppState {
  version: number; lang: Lang | null; user: User | null; loggedIn: boolean; profileDone: boolean; profile: Profile
  reminders: Reminder[]; doseLogs: DoseLog[]; records: RecordItem[]; conversations: Conversation[]; activeConvId: string | null
  family: FamilyMember[]; appointments: Appointment[]; reports: LabReport[]; audit: AuditEntry[]; preventive: Preventive
  wearables: WearableReading[]; settings: Settings; abha: string; pendingRx: unknown | null
}
