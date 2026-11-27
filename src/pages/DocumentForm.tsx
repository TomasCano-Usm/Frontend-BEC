import { useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { BackButton } from '../components/Chrome';
import type { DocumentDraft, DocumentKind, DocumentRecord } from '../types';

const covers = [
  { title: 'Phantom Blood', src: '/assets/phantom-blood.png' },
  { title: 'Battle Tendency', src: '/assets/battle-tendency.png' },
  { title: 'Stardust Crusaders', src: '/assets/stardust-crusaders.png' },
  { title: 'Diamond Is Unbreakable', src: '/assets/diamond-is-unbreakable.png' },
  { title: 'Golden Wind', src: '/assets/golden-wind.png' },
  { title: 'Stone Ocean', src: '/assets/stone-ocean.png' },
  { title: 'Steel Ball Run', src: '/assets/steel-ball-run.png' },
  { title: 'Imagen neutra', src: '/assets/placeholder.png' },
];

const defaults: DocumentDraft = {
  title: '',
  author: '',
  type: 'Libro',
  category: 'General',
  description: '',
  publisher: '',
  edition: '1ª edición',
  year: new Date().getFullYear(),
  location: '',
  cover: '/assets/placeholder.png',
  stock: 1,
};

export function DocumentForm({ document, onBack, onSave, busy }: {
  document: DocumentRecord | null;
  onBack: () => void;
  onSave: (draft: DocumentDraft, documentId?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [form, setForm] = useState<DocumentDraft>(() => document ? ({
    title: document.title,
    author: document.author,
    type: document.type,
    category: document.category,
    description: document.description,
    publisher: document.publisher,
    edition: document.edition,
    year: document.year,
    location: document.location,
    cover: document.cover ?? '/assets/placeholder.png',
    mediaKind: document.mediaKind,
    mediaFormat: document.mediaFormat,
    stock: document.copies.filter((copy) => copy.status !== 'incoming' && copy.status !== 'lost').length,
  }) : defaults);

  function update<K extends keyof DocumentDraft>(key: K, value: DocumentDraft[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft: DocumentDraft = {
      ...form,
      title: form.title.trim(),
      author: form.author.trim(),
      publisher: form.publisher.trim(),
      location: form.location.trim(),
      cover: form.type === 'Libro' ? form.cover : '/assets/placeholder.png',
      mediaKind: form.type === 'Multimedia' ? (form.mediaKind ?? 'Audio') : undefined,
      mediaFormat: form.type === 'Multimedia' ? (form.mediaFormat?.trim() ?? '') : undefined,
    };
    void onSave(draft, document?.id);
  }

  return (
    <main id="main-content" className="page document-form-page">
      <BackButton onClick={onBack} label="Volver a la colección" />
      <div className="document-editor">
        <aside className="form-artwork">
          <img src={form.type === 'Libro' ? form.cover || '/assets/placeholder.png' : '/assets/placeholder.png'} alt={form.title ? `Portada de ${form.title}` : 'Vista previa de la portada'} />
          <p>Vista previa del documento</p>
        </aside>
        <section className="document-form-content">
          <div className="section-heading">
            <p className="eyebrow">Colección municipal</p>
            <h2>{document ? 'Editar documento' : 'Añadir documento'}</h2>
            <p>Completa los datos que identifican el material y su ubicación.</p>
          </div>
          <form className="document-form" onSubmit={submit}>
            <div className="form-grid">
              <label className="field field-span-two"><span>Nombre o título *</span><input autoFocus value={form.title} onChange={(event) => update('title', event.target.value)} required maxLength={100} /></label>
              <label className="field"><span>Autor *</span><input value={form.author} onChange={(event) => update('author', event.target.value)} required maxLength={100} /></label>
              <label className="field"><span>Tipo de documento *</span><select value={form.type} onChange={(event) => update('type', event.target.value as DocumentKind)}><option>Libro</option><option>Multimedia</option></select></label>
              <label className="field"><span>Categoría *</span><input value={form.category} onChange={(event) => update('category', event.target.value)} required placeholder="Ej. Literatura/Aventura" maxLength={60} /></label>
              <label className="field"><span>Editorial o procedencia *</span><input value={form.publisher} onChange={(event) => update('publisher', event.target.value)} required maxLength={80} /></label>
              <label className="field"><span>Edición *</span><input value={form.edition} onChange={(event) => update('edition', event.target.value)} required maxLength={40} /></label>
              <label className="field"><span>Año *</span><input type="number" min={1450} max={new Date().getFullYear() + 1} value={form.year} onChange={(event) => update('year', Number(event.target.value))} required /></label>
              <label className="field"><span>Ubicación *</span><input value={form.location} onChange={(event) => update('location', event.target.value)} required placeholder="Ej. Estante A-1" maxLength={50} /></label>
              <label className="field"><span>Stock disponible *</span><input type="number" min={0} max={50} value={form.stock} onChange={(event) => update('stock', Number(event.target.value))} required /></label>
              {form.type === 'Libro' ? (
                <label className="field field-span-two"><span>Portada</span><select value={form.cover ?? '/assets/placeholder.png'} onChange={(event) => update('cover', event.target.value)}>{covers.map((cover) => <option value={cover.src} key={cover.src}>{cover.title}</option>)}</select></label>
              ) : (
                <>
                  <label className="field"><span>Formato multimedia *</span><select value={form.mediaKind ?? 'Audio'} onChange={(event) => update('mediaKind', event.target.value as 'Audio' | 'Video')}><option>Audio</option><option>Video</option></select></label>
                  <label className="field"><span>Soporte *</span><input value={form.mediaFormat ?? ''} onChange={(event) => update('mediaFormat', event.target.value)} required placeholder="CD, DVD, USB…" maxLength={30} /></label>
                </>
              )}
              <label className="field field-span-two"><span>Descripción *</span><textarea value={form.description} onChange={(event) => update('description', event.target.value)} required rows={3} maxLength={500} /></label>
            </div>
            <div className="form-actions"><button className="button button-dark" type="submit" disabled={busy}><Save size={17} aria-hidden="true" /> {busy ? 'Guardando…' : document ? 'Guardar cambios' : 'Añadir documento'}</button><button className="button button-outline" type="button" onClick={onBack} disabled={busy}>Cancelar</button></div>
          </form>
        </section>
      </div>
    </main>
  );
}
