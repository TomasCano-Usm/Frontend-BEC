import { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { Modal } from '../components/Chrome';
import type { DocumentRecord, LibraryState } from '../types';
import { catalogCounts, documentStatus } from '../services/domain';

function statusTone(status: string): string {
  if (status === 'Disponible') return 'available';
  if (status === 'En camino') return 'incoming';
  return 'unavailable';
}

export function CollectionPage({
  library,
  loading,
  error,
  onRetry,
  onAdd,
  onEdit,
  onDelete,
}: {
  library: LibraryState | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onAdd: () => void;
  onEdit: (document: DocumentRecord) => void;
  onDelete: (documentId: string) => Promise<boolean>;
}) {
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<DocumentRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const documents = library?.documents ?? [];
  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase('es');
    return documents.filter((document) => `${document.title} ${document.author} ${document.publisher}`.toLocaleLowerCase('es').includes(search));
  }, [documents, query]);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    const success = await onDelete(pendingDelete.id);
    setDeleting(false);
    if (success) setPendingDelete(null);
  }

  return (
    <main id="main-content" className="page collection-page">
      <div className="collection-toolbar">
        <label className="field search-field collection-search">
          <span className="visually-hidden">Buscar en la colección</span>
          <span className="search-input-wrap">
            <input type="search" placeholder="Buscar" aria-label="Buscar en la colección" value={query} onChange={(event) => setQuery(event.target.value)} />
            <Search size={17} aria-hidden="true" />
          </span>
        </label>
        <button className="button button-dark" type="button" onClick={onAdd}><Plus size={17} aria-hidden="true" /> Añadir documento</button>
      </div>
      {loading ? <div className="state-card"><span className="spinner" aria-hidden="true" /> Cargando colección…</div> : null}
      {!loading && error ? <div className="state-card state-error" role="alert"><p>{error}</p><button className="button button-dark" type="button" onClick={onRetry}>Reintentar</button></div> : null}
      {!loading && !error && filtered.length === 0 ? (
        <div className="state-card empty-state"><h2>{documents.length ? 'Sin resultados' : 'La colección está vacía'}</h2><p>{documents.length ? 'Ajusta la búsqueda para ver documentos.' : 'Agrega un documento para comenzar.'}</p></div>
      ) : null}
      {!loading && !error && filtered.length > 0 ? (
        <>
          <div className="table-frame desktop-table-frame">
            <table className="data-table collection-table">
              <thead><tr><th>ID</th><th>Nombre</th><th>Editorial</th><th>Año</th><th>Stock</th><th>Tipo</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {filtered.map((document) => {
                  const status = documentStatus(document);
                  const counts = catalogCounts(document);
                  return (
                    <tr key={document.id}>
                      <td data-label="ID">{document.id}</td>
                      <td data-label="Nombre"><strong>{document.title}</strong><small>{document.author}</small></td>
                      <td data-label="Editorial">{document.publisher}</td>
                      <td data-label="Año">{document.year}</td>
                      <td data-label="Stock">{counts.total} unid.</td>
                      <td data-label="Tipo">{document.type}{document.mediaKind ? ` · ${document.mediaKind}` : ''}</td>
                      <td data-label="Estado"><span className={`status-badge status-${statusTone(status)}`}>{status}</span></td>
                      <td data-label="Acciones"><div className="row-actions"><button className="button button-dark button-small" type="button" onClick={() => onEdit(document)}>Editar</button><button className="icon-button danger-icon" type="button" aria-label={`Eliminar ${document.title}`} onClick={() => setPendingDelete(document)}><Trash2 size={17} aria-hidden="true" /></button></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="collection-card-list">
            {filtered.map((document) => {
              const status = documentStatus(document);
              const counts = catalogCounts(document);
              return (
                <article className="collection-card" key={document.id}>
                  <div className="collection-card-top"><span className="record-code">Documento {document.id}</span><span className={`status-badge status-${statusTone(status)}`}>{status}</span></div>
                  <h2>{document.title}</h2><p className="document-byline">{document.author} · {document.publisher}</p>
                  <dl className="collection-card-meta"><div><dt>Tipo</dt><dd>{document.type}{document.mediaKind ? ` · ${document.mediaKind}` : ''}</dd></div><div><dt>Año</dt><dd>{document.year}</dd></div><div><dt>Ejemplares</dt><dd>{counts.total} · {counts.available} disponibles</dd></div><div><dt>Ubicación</dt><dd>{document.location}</dd></div></dl>
                  <div className="button-row"><button className="button button-dark" type="button" onClick={() => onEdit(document)}>Editar</button><button className="button button-outline danger-button" type="button" onClick={() => setPendingDelete(document)}><Trash2 size={16} aria-hidden="true" /> Eliminar</button></div>
                </article>
              );
            })}
          </div>
        </>
      ) : null}
      {pendingDelete ? (
        <Modal title="Confirmar eliminación" onClose={() => setPendingDelete(null)} actions={(
          <><button className="button button-outline" type="button" onClick={() => setPendingDelete(null)} disabled={deleting}>Cancelar</button><button className="button button-danger" type="button" onClick={() => void confirmDelete()} disabled={deleting}>{deleting ? 'Eliminando…' : 'Eliminar documento'}</button></>
        )}>
          <p>¿Quieres eliminar <strong>{pendingDelete.title}</strong> de la colección?</p>
          <p>Esta acción se aplica a la vista de colección y catálogo.</p>
        </Modal>
      ) : null}
    </main>
  );
}
