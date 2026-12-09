export type UserRole = 'user' | 'admin';

export type SchoolAffiliation = 'Siswa' | 'Guru' | 'Staf TU' | 'OSIS';

export type ReportType = 'lost' | 'found';

export type ReportStatus =
  | 'Belum Ditemukan'
  | 'Sudah Ditemukan'
  | 'Sudah Dikembalikan';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type MessageKind =
  | 'text'
  | 'verification_request'
  | 'verification_claim'
  | 'verification_result';

export type NotificationType =
  | 'new_report'
  | 'possible_match'
  | 'new_message'
  | 'status_update'
  | 'verification_update';

export type AbuseTargetType = 'report' | 'conversation';
export type AbuseStatus = 'open' | 'reviewed' | 'resolved';

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  schoolAffiliation: SchoolAffiliation;
  classOrUnit: string;
  whatsappNumber: string;
  allowWhatsApp: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface ItemReport {
  id: string;
  type: ReportType;
  itemName: string;
  description: string;
  location: string;
  photoDataUrl: string | null;
  status: ReportStatus;
  authorId: string;
  authorName: string;
  authorAffiliation: SchoolAffiliation;
  authorClassOrUnit: string;
  allowWhatsApp: boolean;
  whatsappUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportSummaryCounts {
  totalLost: number;
  totalFound: number;
  activeLost: number;
  activeFound: number;
  returnedTotal: number;
}

export interface MatchCandidate {
  report: ItemReport;
  score: number;
  matchedTerms: string[];
  reason: string;
}

export interface ConversationSummary {
  id: string;
  reportId: string;
  reportTitle: string;
  reportType: ReportType;
  reportStatus: ReportStatus;
  reportAuthorId: string;
  reportAuthorName: string;
  initiatorId: string;
  initiatorName: string;
  otherPartyId: string;
  otherPartyName: string;
  otherPartyAffiliation: SchoolAffiliation;
  verificationStatus: VerificationStatus;
  lastMessageText: string;
  lastMessageAt: string;
  unreadCount: number;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  kind: MessageKind;
  proofPhotoDataUrl: string | null;
  createdAt: string;
  readBy: string[];
}

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  reportId: string | null;
  conversationId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AbuseReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: AbuseTargetType;
  targetId: string;
  targetLabel: string;
  reason: string;
  details: string;
  status: AbuseStatus;
  createdAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
}
