import { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { BackButton } from '../components/Chrome';
import type { DocumentRecord, LibraryState } from '../types';
import { catalogCounts, documentStatus, filterDocuments, type CatalogFilters } from '../services/domain';

const emptyFilters: CatalogFilters = { query: '', category: 'all', availability: 'all' };

function Filters({ filters, categories, onChange, onReset, publicMode }: {
  filters: CatalogFilters;
  categories: string[];
  onChange: (next: Partial<CatalogFilters>) => void;
  onReset: () => void;
  publicMode: boolean;
}) {
  return (
    <div className={`catalog-filter-controls${publicMode ? ' public-filter-controls' : ''}`}>
      <label className="field search-field">
        {publicMode ? <span className="visually-hidden">Buscar por título o autor</span> : null}
        <span className="search-input-wrap">
          <input
            type="search"
            placeholder="Buscar por título o autor"
            value={filters.query}
            onChange={(event) => onChange({ query: event.target.value })}
            aria-label="Buscar por título o autor"
          />
          <Search size={17} aria-hidden="true" />
        </span>
      </label>
      <label className="field compact-field">
        <span>Categoría</span>
        <select value={filters.category} onChange={(event) => onChange({ category: event.target.value })}>
          <option value="all">{publicMode ? 'Todas' : 'Todas las categorías'}</option>
          {categories.map((category) => <option value={category} key={category}>{category}</option>)}
        </select>
      </label>
      {!publicMode ? (
        <label className="field compact-field">
          <span>Disponibilidad</span>
          <select value={filters.availability} onChange={(event) => onChange({ availability: event.target.value as CatalogFilters['availability'] })}>
            <option value="all">Todos</option>
            <option value="available">Disponible</option>
            <option value="unavailable">No disponible</option>
          </select>
        </label>
      ) : null}
      <button className="button button-light reset-filters" type="button" onClick={onReset} disabled={JSON.stringify(filters) === JSON.stringify(emptyFilters)}>
        Restablecer
      </button>
    </div>
  );
}

function DocumentCard({ document, publicMode, onRequestInfo }: {
  document: DocumentRecord;
  publicMode: boolean;
  onRequestInfo: () => void;
}) {
  const counts = catalogCounts(document);
  const status = documentStatus(document);
  return publicMode ? (
    <article className="public-document-card">
      <img className="public-cover" src={document.cover ?? '/assets/placeholder.png'} alt={`Portada de ${document.title}`} />
      <div className="public-document-copy">
        <h2>{document.title}</h2>
        <p className="document-byline">{document.author} · {document.category}</p>
        <p className="document-description">{document.description}</p>
        <button className="button button-light" type="button" onClick={onRequestInfo}>Solicitar</button>
      </div>
    </article>
  ) : (
    <article className="catalog-record-card">
      <div className="catalog-record-heading">
        <div>
          <p className="record-code">Documento {document.id}</p>
          <h2>{document.title}</h2>
          <p className="document-byline">{document.author} · {document.category}</p>
        </div>
        <span className={`status-badge status-${statusTone(status)}`}>{status}</span>
      </div>
      <dl className="catalog-metadata">
        <div><dt>Editorial</dt><dd>{document.publisher}</dd></div>
        <div><dt>Ejemplares</dt><dd>{counts.available} disponibles de {counts.total}</dd></div>
        <div><dt>Prestados en sala</dt><dd>{counts.inRoom}</dd></div>
        <div><dt>Ubicación</dt><dd>{document.location}</dd></div>
      </dl>
      {document.type === 'Multimedia' ? (
        <p className="media-details">{document.mediaKind} · {document.mediaFormat}</p>
      ) : null}
    </article>
  );
}

function statusTone(status: string): string {
  if (status === 'Disponible') return 'available';
  if (status === 'En camino') return 'incoming';
  return 'unavailable';
}

export function CatalogPage({
  library,
  publicMode = false,
  loading,
  error,
  onRetry,
  onHome,
  onMessage,
}: {
  library: LibraryState | null;
  publicMode?: boolean;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onHome: () => void;
  onMessage: (message: string) => void;
}) {
  const [filters, setFilters] = useState<CatalogFilters>(emptyFilters);
  const documents = library?.documents ?? [];
  const categories = useMemo(
    () => Array.from(new Set(documents.flatMap((document) => document.category.split('/')))).sort((a, b) => a.localeCompare(b, 'es')),
    [documents],
  );
  const filtered = filterDocuments(documents, filters);

  return (
    <main id="main-content" className={`page catalog-page${publicMode ? ' public-catalog-page' : ''}`}>
      {!publicMode ? <BackButton onClick={onHome} /> : null}
      <div className="catalog-layout">
        {publicMode ? (
          <aside className="public-sidebar" aria-label="Búsqueda y filtros del catálogo">
            <Filters filters={filters} categories={categories} onChange={(next) => setFilters((current) => ({ ...current, ...next }))} onReset={() => setFilters(emptyFilters)} publicMode />
          </aside>
        ) : (
          <div className="catalog-toolbar">
            <Filters filters={filters} categories={categories} onChange={(next) => setFilters((current) => ({ ...current, ...next }))} onReset={() => setFilters(emptyFilters)} publicMode={false} />
          </div>
        )}
        <section className="catalog-results" aria-label="Resultados del catálogo" aria-busy={loading}>
          {loading ? <div className="state-card"><span className="spinner" aria-hidden="true" /> Cargando información…</div> : null}
          {!loading && error ? (
            <div className="state-card state-error" role="alert">
              <p>{error}</p><button className="button button-dark" type="button" onClick={onRetry}>Reintentar</button>
            </div>
          ) : null}
          {!loading && !error && filtered.length === 0 ? (
            <div className="state-card empty-state">
              <BookOpen size={26} aria-hidden="true" />
              <h2>Sin resultados</h2>
              <p>Prueba con otro título o autor, o restablece los filtros.</p>
            </div>
          ) : null}
          {!loading && !error && filtered.length > 0 ? (
            <div className={publicMode ? 'public-card-list' : 'catalog-card-grid'}>
              {filtered.map((document) => (
                <DocumentCard
                  key={document.id}
                  document={document}
                  publicMode={publicMode}
                  onRequestInfo={() => onMessage('Las solicitudes de lectura llegan desde los tótems de la biblioteca.')}
                />
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
