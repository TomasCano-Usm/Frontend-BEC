import type {
  DocumentDraft,
  DocumentRecord,
  LibraryState,
  LoanMode,
  LoanRecord,
  RequestRecord,
} from '../types';
import { dueDateFor, isValidRut, overdueDays } from './domain';

const STORAGE_KEY = 'bec-biblioteca-demo-v1';
const DEMO_DATA_URL = '/data/demo-library.json';
const ARTIFICIAL_DELAY_MS = 280;

interface DemoSeed extends Omit<LibraryState, 'clockOffsetMinutes' | 'loans'> {
  loans: Array<Omit<LoanRecord, 'createdAt' | 'dueAt'> & { dueInDays: number }>;
}

let memoryState: LibraryState | null = null;
let failNext = false;

const wait = (milliseconds = ARTIFICIAL_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
const copyState = <T,>(value: T): T => value === undefined ? value : JSON.parse(JSON.stringify(value)) as T;

function effectiveNow(state: LibraryState): number {
  return Date.now() + state.clockOffsetMinutes * 60_000;
}

function prepareForDisplay(state: LibraryState): boolean {
  const now = effectiveNow(state);
  let changed = false;
  for (const document of state.documents) {
    for (const copy of document.copies) {
      if (copy.status === 'processing' && copy.availableAt && new Date(copy.availableAt).getTime() <= now) {
        copy.status = 'restock-ready';
        changed = true;
      }
    }
  }
  return changed;
}

function saveState(state: LibraryState): void {
  memoryState = state;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function buildInitialState(seed: DemoSeed): LibraryState {
  const now = Date.now();
  const loans: LoanRecord[] = seed.loans.map(({ dueInDays, ...loan }) => {
    const dueAt = new Date(now + dueInDays * 86_400_000).toISOString();
    return { ...loan, createdAt: new Date(now - 86_400_000).toISOString(), dueAt };
  });
  const dueByCopy = new Map<string, string>();
  for (const loan of loans) {
    for (const copyId of loan.copyIds) dueByCopy.set(copyId, loan.dueAt);
  }
  const documents = seed.documents.map((document) => ({
    ...document,
    copies: document.copies.map((copy) => ({
      ...copy,
      dueAt: copy.loanId ? dueByCopy.get(copy.id) : undefined,
    })),
  }));
  return {
    documents,
    requests: seed.requests,
    loans,
    sanctions: seed.sanctions,
    clockOffsetMinutes: 0,
  };
}

async function loadState(): Promise<LibraryState> {
  if (memoryState) return memoryState;
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    memoryState = JSON.parse(stored) as LibraryState;
    return memoryState;
  }
  const response = await fetch(DEMO_DATA_URL, { cache: 'no-store' });
  if (!response.ok) throw new Error('No se pudieron cargar los datos de demostración. Comprueba el servidor e inténtalo otra vez.');
  memoryState = buildInitialState((await response.json()) as DemoSeed);
  saveState(memoryState);
  return memoryState;
}

async function beforeRequest(): Promise<void> {
  await wait();
  if (failNext) {
    failNext = false;
    throw new Error('El servicio simulado rechazó la operación. Puedes reintentar sin perder los datos.');
  }
}

async function getMutableState(): Promise<LibraryState> {
  const state = await loadState();
  if (prepareForDisplay(state)) saveState(state);
  return state;
}

async function change<T>(updater: (state: LibraryState) => T): Promise<T> {
  await beforeRequest();
  const state = copyState(await getMutableState());
  const result = updater(state);
  saveState(state);
  return copyState(result);
}

function findDocument(state: LibraryState, id: string): DocumentRecord {
  const document = state.documents.find((candidate) => candidate.id === id);
  if (!document) throw new Error('No se encontró el documento seleccionado. Actualiza la vista e inténtalo otra vez.');
  return document;
}

function findCopy(state: LibraryState, id: string) {
  for (const document of state.documents) {
    const copy = document.copies.find((candidate) => candidate.id.toUpperCase() === id.toUpperCase());
    if (copy) return { document, copy };
  }
  throw new Error(`No existe el ejemplar ${id}. Revisa el código físico.`);
}

function nextCopyId(state: LibraryState): string {
  let highest = 0;
  for (const document of state.documents) {
    for (const copy of document.copies) {
      const number = Number(copy.id.match(/(\d+)$/)?.[1] ?? 0);
      highest = Math.max(highest, number);
    }
  }
  return `EJ-${String(highest + 1).padStart(5, '0')}`;
}

function synchronizeStock(state: LibraryState, document: DocumentRecord, targetStock: number): void {
  const fixed = document.copies.filter((copy) => !['available', 'incoming'].includes(copy.status));
  const incoming = document.copies.filter((copy) => copy.status === 'incoming');
  const available = document.copies.filter((copy) => copy.status === 'available');
  if (targetStock < fixed.length) {
    throw new Error(`No se puede reducir el stock bajo ${fixed.length}: hay ejemplares prestados o reservados.`);
  }
  const keptAvailable = available.slice(0, Math.max(0, targetStock - fixed.length));
  document.copies = [...fixed, ...incoming, ...keptAvailable];
  while (document.copies.filter((copy) => copy.status !== 'incoming').length < targetStock) {
    document.copies.push({ id: nextCopyId(state), status: 'available' });
  }
}

export const libraryService = {
  async getState(): Promise<LibraryState> {
    await beforeRequest();
    const state = await getMutableState();
    return copyState(state);
  },

  async getDocument(id: string): Promise<DocumentRecord> {
    const state = await this.getState();
    return copyState(findDocument(state, id));
  },

  async addDocument(draft: DocumentDraft): Promise<DocumentRecord> {
    return change((state) => {
      if (state.documents.some((document) => document.title.toLowerCase() === draft.title.trim().toLowerCase())) {
        throw new Error('Ya existe un documento con ese título. Revisa la colección antes de agregarlo.');
      }
      const numericIds = state.documents.map((document) => Number(document.id)).filter(Number.isFinite);
      const id = String(Math.max(0, ...numericIds) + 1).padStart(5, '0');
      const { stock, ...metadata } = draft;
      const document: DocumentRecord = {
        ...metadata,
        id,
        title: draft.title.trim(),
        author: draft.author.trim(),
        copies: [],
      };
      state.documents.push(document);
      for (let count = 0; count < stock; count += 1) {
        document.copies.push({ id: nextCopyId(state), status: 'available' });
      }
      return document;
    });
  },

  async updateDocument(id: string, draft: DocumentDraft): Promise<DocumentRecord> {
    return change((state) => {
      const document = findDocument(state, id);
      if (state.documents.some((candidate) => candidate.id !== id && candidate.title.toLowerCase() === draft.title.trim().toLowerCase())) {
        throw new Error('Otro documento ya utiliza ese título.');
      }
      const { stock, ...metadata } = draft;
      Object.assign(document, {
        ...metadata,
        title: draft.title.trim(),
        author: draft.author.trim(),
      });
      synchronizeStock(state, document, stock);
      return document;
    });
  },

  async deleteDocument(id: string): Promise<void> {
    return change((state) => {
      const document = findDocument(state, id);
      const copyIds = new Set(document.copies.map((copy) => copy.id));
      if (state.requests.some((request) => copyIds.has(request.copyId) && request.status !== 'completed')) {
        throw new Error('No se puede eliminar: el documento participa en una solicitud activa.');
      }
      if (state.loans.some((loan) => loan.status === 'active' && loan.copyIds.some((copyId) => copyIds.has(copyId)))) {
        throw new Error('No se puede eliminar: hay ejemplares vinculados a préstamos activos.');
      }
      state.documents = state.documents.filter((candidate) => candidate.id !== id);
    });
  },

  async prepareRequest(id: string): Promise<RequestRecord> {
    return change((state) => {
      const request = state.requests.find((candidate) => candidate.id === id);
      if (!request) throw new Error('La solicitud ya no está disponible.');
      if (request.status !== 'pending') throw new Error('Solo se pueden preparar solicitudes pendientes.');
      const { copy } = findCopy(state, request.copyId);
      if (copy.status !== 'reserved') throw new Error('El ejemplar ya no está reservado para esta solicitud.');
      request.status = 'preparing';
      return request;
    });
  },

  async confirmRequestPreparation(id: string): Promise<RequestRecord> {
    return change((state) => {
      const request = state.requests.find((candidate) => candidate.id === id);
      if (!request || request.status !== 'preparing') throw new Error('La solicitud debe estar en preparación.');
      request.status = 'waiting';
      return request;
    });
  },

  async markRequestCompleted(id: string): Promise<void> {
    return change((state) => {
      const request = state.requests.find((candidate) => candidate.id === id);
      if (!request || request.status !== 'waiting') throw new Error('La solicitud no está esperando al lector en mesón.');
      request.status = 'completed';
    });
  },

  async createLoan(input: { copyIds: string[]; rut: string; mode: LoanMode; requestId?: string }): Promise<LoanRecord> {
    return change((state) => {
      const rut = input.rut.trim();
      if (!isValidRut(rut)) throw new Error('El RUT no supera la validación. Corrige el dígito verificador.');
      if (input.copyIds.length === 0) throw new Error('Ingresa al menos un código de ejemplar.');
      const now = effectiveNow(state);
      const sanction = state.sanctions.find((item) => item.rut.replace(/[^\dkK]/g, '').toUpperCase() === rut.replace(/[^\dkK]/g, '').toUpperCase() && new Date(item.endsAt).getTime() > now);
      if (sanction) throw new Error(`El lector tiene una sanción vigente hasta el ${new Date(sanction.endsAt).toLocaleDateString('es-CL')}.`);
      const request = input.requestId ? state.requests.find((candidate) => candidate.id === input.requestId) : undefined;
      if (input.requestId && (!request || request.status !== 'waiting')) {
        throw new Error('La solicitud debe estar preparada y el lector esperando en mesón.');
      }
      const selected = input.copyIds.map((id) => findCopy(state, id));
      for (const { copy } of selected) {
        const reservedForRequest = request?.copyId === copy.id && copy.status === 'reserved';
        if (copy.status !== 'available' && !reservedForRequest) {
          throw new Error(`El ejemplar ${copy.id} no está disponible para préstamo.`);
        }
      }
      if (request && !input.copyIds.includes(request.copyId)) {
        throw new Error(`Incluye el ejemplar solicitado ${request.copyId} para continuar.`);
      }
      const kind = selected.some(({ document }) => document.type === 'Multimedia') ? 'Multimedia' : 'Libro';
      const id = `PRE-${String(state.loans.length + 1).padStart(3, '0')}`;
      const loan: LoanRecord = {
        id,
        copyIds: input.copyIds,
        rut,
        mode: input.mode,
        createdAt: new Date(now).toISOString(),
        dueAt: dueDateFor(input.mode, kind, now).toISOString(),
        status: 'active',
        requestId: request?.id,
      };
      state.loans.push(loan);
      for (const { copy } of selected) {
        copy.status = input.mode === 'sala' ? 'room-loan' : 'home-loan';
        copy.loanId = id;
        copy.dueAt = loan.dueAt;
      }
      if (request) request.status = 'completed';
      return loan;
    });
  },

  async registerReturn(copyId: string): Promise<{ loan: LoanRecord; overdue: number; sanctionEndsAt?: string }> {
    return change((state) => {
      const { copy } = findCopy(state, copyId.trim());
      if (!copy.loanId) throw new Error('El ejemplar no tiene un préstamo activo asociado.');
      if (copy.status !== 'room-loan' && copy.status !== 'home-loan') throw new Error('El ejemplar ya está en proceso de devolución o no está prestado.');
      const loan = state.loans.find((candidate) => candidate.id === copy.loanId && candidate.status === 'active');
      if (!loan) throw new Error('No existe un préstamo activo para este ejemplar.');
      const now = effectiveNow(state);
      const days = overdueDays(loan.dueAt, now);
      copy.status = 'processing';
      copy.availableAt = new Date(now + 30 * 60_000).toISOString();
      const otherCopiesStillOut = loan.copyIds.some((id) => {
        if (id === copy.id) return false;
        try {
          const other = findCopy(state, id).copy;
          return other.status === 'room-loan' || other.status === 'home-loan';
        } catch {
          return false;
        }
      });
      if (!otherCopiesStillOut) {
        loan.status = 'returned';
        loan.returnedAt = new Date(now).toISOString();
      }
      const result: { loan: LoanRecord; overdue: number; sanctionEndsAt?: string } = { loan, overdue: days };
      if (days > 0) {
        const endsAt = new Date(now + days * 86_400_000).toISOString();
        state.sanctions.push({
          id: `SAN-${String(state.sanctions.length + 1).padStart(3, '0')}`,
          rut: loan.rut,
          days,
          startsAt: new Date(now).toISOString(),
          endsAt,
          sourceLoanId: loan.id,
        });
        result.sanctionEndsAt = endsAt;
      }
      return result;
    });
  },

  async confirmRestock(copyId: string): Promise<void> {
    return change((state) => {
      const { copy } = findCopy(state, copyId);
      if (copy.status === 'processing') {
        const remaining = Math.max(0, Math.ceil((new Date(copy.availableAt ?? '').getTime() - effectiveNow(state)) / 60_000));
        throw new Error(`El ejemplar continúa en reposición. Quedan ${remaining} minutos para devolverlo a la estantería.`);
      }
      if (copy.status !== 'restock-ready') throw new Error('Este ejemplar no está pendiente de reposición.');
      copy.status = 'available';
      delete copy.availableAt;
      delete copy.loanId;
      delete copy.dueAt;
    });
  },

  async advanceDemoClock(minutes: number): Promise<LibraryState> {
    if (!Number.isFinite(minutes) || minutes <= 0) throw new Error('El avance de tiempo debe ser mayor que cero.');
    return change((state) => {
      state.clockOffsetMinutes += minutes;
      prepareForDisplay(state);
      return state;
    });
  },

  async simulateNextFailure(): Promise<void> {
    await wait(0);
    failNext = true;
  },

  async resetDemoData(): Promise<LibraryState> {
    await wait(100);
    localStorage.removeItem(STORAGE_KEY);
    memoryState = null;
    failNext = false;
    return copyState(await loadState());
  },
};

export const demoStorageKey = STORAGE_KEY;
