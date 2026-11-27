import { describe, expect, it } from 'vitest';
import type { DocumentRecord } from '../types';
import { catalogCounts, documentStatus, dueDateFor, filterDocuments, isValidRut, normalizeRut, overdueDays } from './domain';

const book: DocumentRecord = {
  id: '00001',
  title: 'Libro de prueba',
  author: 'Autora de prueba',
  type: 'Libro',
  category: 'Narrativa/Aventura',
  description: 'Registro ficticio',
  publisher: 'Editorial demo',
  edition: '1ª edición',
  year: 2025,
  location: 'Estante A-1',
  copies: [
    { id: 'EJ-00001', status: 'available' },
    { id: 'EJ-00002', status: 'room-loan' },
    { id: 'EJ-00003', status: 'incoming' },
  ],
};

describe('validación y formato de RUT', () => {
  it('normaliza separadores y valida el dígito verificador chileno', () => {
    expect(normalizeRut('12.345.678-5')).toBe('123456785');
    expect(isValidRut('12.345.678-5')).toBe(true);
    expect(isValidRut('12345678-9')).toBe(false);
    expect(isValidRut('abc')).toBe(false);
  });
});

describe('reglas de préstamo y devolución', () => {
  const now = new Date('2026-01-15T12:00:00.000Z').getTime();

  it('calcula plazos por modalidad y tipo de documento', () => {
    expect(dueDateFor('sala', 'Libro', now).getTime() - now).toBe(2 * 60 * 60 * 1000);
    expect(dueDateFor('domicilio', 'Libro', now).getTime() - now).toBe(14 * 86_400_000);
    expect(dueDateFor('domicilio', 'Multimedia', now).getTime() - now).toBe(3 * 86_400_000);
  });

  it('redondea días de atraso hacia arriba y no penaliza antes del vencimiento', () => {
    const due = new Date(now).toISOString();
    expect(overdueDays(due, now)).toBe(0);
    expect(overdueDays(due, now + 1000)).toBe(1);
    expect(overdueDays(due, now + 2 * 86_400_000)).toBe(2);
  });
});

describe('catálogo de colección', () => {
  it('resumen de stock distingue disponibles y préstamos en sala', () => {
    expect(catalogCounts(book)).toEqual({ available: 1, inRoom: 1, total: 2 });
    expect(documentStatus(book)).toBe('Disponible');
  });

  it('filtra por texto, categoría y disponibilidad', () => {
    expect(filterDocuments([book], { query: 'autora', category: 'Aventura', availability: 'available' })).toHaveLength(1);
    expect(filterDocuments([book], { query: 'libro', category: 'Fantasía', availability: 'all' })).toHaveLength(0);
    expect(filterDocuments([book], { query: '', category: 'all', availability: 'unavailable' })).toHaveLength(0);
  });
});
