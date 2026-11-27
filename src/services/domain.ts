import type { DocumentRecord, LoanMode } from '../types';

export interface CatalogFilters {
  query: string;
  category: string;
  availability: 'all' | 'available' | 'unavailable';
}

export function normalizeRut(value: string): string {
  return value.replace(/[^\dkK]/g, '').toUpperCase();
}

export function isValidRut(value: string): boolean {
  const rut = normalizeRut(value);
  if (!/^\d{7,8}[\dK]$/.test(rut)) return false;
  const body = rut.slice(0, -1);
  let factor = 2;
  let sum = 0;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const result = 11 - (sum % 11);
  const digit = result === 11 ? '0' : result === 10 ? 'K' : String(result);
  return rut.endsWith(digit);
}

export function dueDateFor(mode: LoanMode, kind: DocumentRecord['type'], from = Date.now()): Date {
  const duration = mode === 'sala' ? 2 * 60 * 60 * 1000 : kind === 'Multimedia' ? 3 * 86400000 : 14 * 86400000;
  return new Date(from + duration);
}

export function overdueDays(dueAt: string, now = Date.now()): number {
  const lateBy = now - new Date(dueAt).getTime();
  return lateBy > 0 ? Math.ceil(lateBy / 86400000) : 0;
}

export function documentStatus(document: DocumentRecord): 'Disponible' | 'No disponible' | 'En camino' {
  if (document.copies.some((copy) => copy.status === 'available')) return 'Disponible';
  if (document.copies.length > 0 && document.copies.every((copy) => copy.status === 'incoming')) return 'En camino';
  return 'No disponible';
}

export function catalogCounts(document: DocumentRecord) {
  return {
    available: document.copies.filter((copy) => copy.status === 'available').length,
    inRoom: document.copies.filter((copy) => copy.status === 'room-loan').length,
    total: document.copies.filter((copy) => copy.status !== 'incoming' && copy.status !== 'lost').length,
  };
}

export function filterDocuments(documents: DocumentRecord[], filters: CatalogFilters): DocumentRecord[] {
  const query = filters.query.trim().toLocaleLowerCase('es');
  return documents.filter((document) => {
    const matchesQuery = !query || `${document.title} ${document.author}`.toLocaleLowerCase('es').includes(query);
    const matchesCategory = filters.category === 'all' || document.category.split('/').includes(filters.category);
    const available = document.copies.some((copy) => copy.status === 'available');
    const matchesAvailability =
      filters.availability === 'all' || (filters.availability === 'available' ? available : !available);
    return matchesQuery && matchesCategory && matchesAvailability;
  });
}
