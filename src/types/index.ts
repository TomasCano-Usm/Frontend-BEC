export type DocumentKind = 'Libro' | 'Multimedia';
export type LoanMode = 'sala' | 'domicilio';
export type CopyStatus =
  | 'available'
  | 'room-loan'
  | 'home-loan'
  | 'reserved'
  | 'incoming'
  | 'processing'
  | 'restock-ready'
  | 'lost';
export type RequestStatus = 'pending' | 'preparing' | 'waiting' | 'completed';

export interface CopyRecord {
  id: string;
  status: CopyStatus;
  loanId?: string;
  dueAt?: string;
  availableAt?: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  author: string;
  type: DocumentKind;
  category: string;
  description: string;
  publisher: string;
  edition: string;
  year: number;
  location: string;
  cover?: string;
  mediaKind?: 'Audio' | 'Video';
  mediaFormat?: string;
  copies: CopyRecord[];
}

export interface RequestRecord {
  id: string;
  documentId: string;
  copyId: string;
  readerName: string;
  rut: string;
  location: string;
  status: RequestStatus;
}

export interface LoanRecord {
  id: string;
  copyIds: string[];
  rut: string;
  mode: LoanMode;
  createdAt: string;
  dueAt: string;
  status: 'active' | 'returned';
  returnedAt?: string;
  requestId?: string;
}

export interface SanctionRecord {
  id: string;
  rut: string;
  days: number;
  startsAt: string;
  endsAt: string;
  sourceLoanId: string;
}

export interface LibraryState {
  documents: DocumentRecord[];
  requests: RequestRecord[];
  loans: LoanRecord[];
  sanctions: SanctionRecord[];
  clockOffsetMinutes: number;
}

export type DocumentDraft = Omit<DocumentRecord, 'id' | 'copies'> & { stock: number };

export type View =
  | 'public-catalog'
  | 'login'
  | 'dashboard'
  | 'collection'
  | 'document-form'
  | 'catalog'
  | 'requests'
  | 'loan'
  | 'returns';
