'use client';

// Dashboard → Resultados: vídeos y fotos de la página pública de resultados
// (public.results_items). Lectura con la sesión del admin (RLS: el admin ve
// también los ocultos). Escritura vía /api/admin/resultados/* (requireAdmin +
// service role). Subida: upload-url (nombre lo genera el servidor) →
// uploadToSignedUrl desde el navegador → alta del ítem.

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { useTranslations } from 'next-intl';
import {
  AlertTriangle, ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Film, ImageIcon, ImagePlus, Images, Loader2, Trash2, Video,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { adminPost } from '@/lib/admin/client-api';
import { RowMenu, type RowMenuItem } from '@/components/dashboard/row-menu';
import {
  RESULT_ITEM_COLUMNS,
  RESULTS_BASE,
  RESULTS_BUCKET,
  RESULTS_MAX_DIMENSION,
  RESULTS_MAX_DURATION,
  RESULTS_PHOTO_MAX_MB,
  RESULTS_POSTER_MAX_MB,
  RESULTS_UPLOAD_TYPES,
  RESULTS_VIDEO_MAX_MB,
  formatDuration,
  pad2,
  resultsMediaUrl,
  type ResultItemRow,
  type ResultUploadKind,
} from '@/lib/results/config';

type Flash = { type: 'ok' | 'warn' | 'error'; text: string } | null;

const PAGE = 5;
const MB = 1024 * 1024;
const API = '/api/admin/resultados';

/** Error con mensaje ya traducido para el aviso. */
class UserError extends Error {}

/** MIME del archivo; si el navegador no lo informa, se deduce de la extensión. */
function mimeOf(file: File): string {
  if (file.type) return file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ext === 'mp4' ? 'video/mp4'
    : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg'
    : ext === 'png' ? 'image/png'
    : ext === 'webp' ? 'image/webp'
    : '';
}

function waitFor(el: HTMLMediaElement, event: 'loadedmetadata' | 'seeked', ms = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => done(new Error('timeout')), ms);
    const ok = () => done();
    const fail = () => done(new Error('decode'));
    function done(err?: Error) {
      window.clearTimeout(timer);
      el.removeEventListener(event, ok);
      el.removeEventListener('error', fail);
      if (err) reject(err);
      else resolve();
    }
    el.addEventListener(event, ok);
    el.addEventListener('error', fail);
  });
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode'))), 'image/jpeg', 0.85);
  });
}

/**
 * Medidas, duración y póster (fotograma a ~1 s, o a la mitad si dura menos) de un
 * vídeo local. Si el navegador no lo puede decodificar (p. ej. HEVC), rechaza.
 */
async function inspectVideo(file: File): Promise<{ width: number; height: number; duration: number; poster: Blob }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    const loaded = waitFor(video, 'loadedmetadata');
    video.src = url;
    await loaded;
    const { videoWidth: width, videoHeight: height, duration } = video;
    if (!width || !height || !Number.isFinite(duration) || duration <= 0) throw new Error('decode');

    const seeked = waitFor(video, 'seeked');
    video.currentTime = duration >= 2 ? 1 : duration / 2;
    await seeked;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('decode');
    ctx.drawImage(video, 0, 0, width, height);
    const poster = await canvasToJpeg(canvas);
    return { width, height, duration: Math.max(1, Math.round(duration)), poster };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode'));
    img.src = url;
  }).finally(() => URL.revokeObjectURL(url)) as Promise<HTMLImageElement>;
}

/** Imagen cualquiera → JPEG (los pósters siempre se guardan en JPEG). */
async function imageToJpeg(file: File): Promise<Blob> {
  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('decode');
  ctx.drawImage(img, 0, 0);
  return canvasToJpeg(canvas);
}

export default function ResultadosDashboardPage() {
  const t = useTranslations('DashboardResultados');

  const supabase = useMemo(
    () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!),
    []
  );

  const [rows, setRows] = useState<ResultItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [uploadText, setUploadText] = useState('');
  const [flash, setFlash] = useState<Flash>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [visibleVideos, setVisibleVideos] = useState(PAGE);
  const [visiblePhotos, setVisiblePhotos] = useState(PAGE);

  const videoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const posterInput = useRef<HTMLInputElement>(null);
  const posterTarget = useRef<string | null>(null);

  const fetchAll = useCallback(async () => {
    const { data, error } = await supabase
      .from('results_items')
      .select(RESULT_ITEM_COLUMNS)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) console.error('[results] lista:', error.message);
    return (data as ResultItemRow[] | null) ?? [];
  }, [supabase]);

  useEffect(() => {
    let active = true;
    fetchAll().then((r) => {
      if (!active) return;
      setRows(r);
      setLoading(false);
    });
    return () => { active = false; };
  }, [fetchAll]);

  const reload = useCallback(async () => setRows(await fetchAll()), [fetchAll]);

  const videos = useMemo(() => rows.filter((r) => r.kind === 'video'), [rows]);
  const photos = useMemo(() => rows.filter((r) => r.kind === 'photo'), [rows]);

  // ---------------------------------------------------------------------------
  // Subida
  // ---------------------------------------------------------------------------

  /** Pide el nombre/token al servidor y sube el archivo con la URL firmada. Devuelve el path. */
  async function upload(kind: ResultUploadKind, body: Blob, contentType: string): Promise<string> {
    const res = await adminPost(`${API}/upload-url`, { kind, contentType });
    const path = typeof res.data.path === 'string' ? res.data.path : '';
    const token = typeof res.data.token === 'string' ? res.data.token : '';
    if (!res.ok || !path || !token) throw new Error('upload_url');
    const { error } = await supabase.storage.from(RESULTS_BUCKET).uploadToSignedUrl(path, token, body, { contentType, upsert: false });
    if (error) throw new Error('upload');
    return path;
  }

  async function addVideo(file: File) {
    const type = mimeOf(file);
    if (!Object.hasOwn(RESULTS_UPLOAD_TYPES.video, type)) throw new UserError(t('errorVideoType'));
    if (file.size > RESULTS_VIDEO_MAX_MB * MB) throw new UserError(t('errorVideoSize', { max: RESULTS_VIDEO_MAX_MB }));

    let meta: Awaited<ReturnType<typeof inspectVideo>>;
    try {
      meta = await inspectVideo(file);
    } catch {
      throw new UserError(t('errorVideoDecode'));
    }
    if (meta.width > RESULTS_MAX_DIMENSION || meta.height > RESULTS_MAX_DIMENSION || meta.duration > RESULTS_MAX_DURATION) {
      throw new UserError(t('errorVideoDecode'));
    }
    if (meta.poster.size > RESULTS_POSTER_MAX_MB * MB) throw new UserError(t('msgError'));

    const fileName = await upload('video', file, type);
    const poster = await upload('poster', meta.poster, 'image/jpeg');
    const res = await adminPost(API, {
      kind: 'video', file: fileName, poster, width: meta.width, height: meta.height, duration: meta.duration,
    });
    if (!res.ok) throw new Error('create');
  }

  async function addPhoto(file: File) {
    const type = mimeOf(file);
    if (!Object.hasOwn(RESULTS_UPLOAD_TYPES.photo, type)) throw new UserError(t('errorPhotoType', { name: file.name }));
    if (file.size > RESULTS_PHOTO_MAX_MB * MB) throw new UserError(t('errorPhotoSize', { name: file.name, max: RESULTS_PHOTO_MAX_MB }));

    let img: HTMLImageElement;
    try {
      img = await loadImage(file);
    } catch {
      throw new UserError(t('errorPhotoDecode', { name: file.name }));
    }
    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (!width || !height || width > RESULTS_MAX_DIMENSION || height > RESULTS_MAX_DIMENSION) {
      throw new UserError(t('errorPhotoDecode', { name: file.name }));
    }

    const fileName = await upload('photo', file, type);
    const res = await adminPost(API, { kind: 'photo', file: fileName, width, height });
    if (!res.ok) throw new Error('create');
  }

  const errorText = (err: unknown) => (err instanceof UserError ? err.message : t('msgError'));

  async function onVideoPicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('upload');
    setUploadText(t('uploading'));
    setFlash(null);
    try {
      await addVideo(file);
      setFlash({ type: 'ok', text: t('msgVideoAdded') });
    } catch (err) {
      setFlash({ type: 'error', text: errorText(err) });
    }
    setBusy(null);
    await reload();
  }

  async function onPhotosPicked(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    setBusy('upload');
    setFlash(null);
    let added = 0;
    const errors: string[] = [];
    // De a una, en secuencia: orden = orden de selección; un fallo no frena el resto.
    for (const [i, file] of files.entries()) {
      setUploadText(t('uploadingPhotos', { current: i + 1, total: files.length }));
      try {
        await addPhoto(file);
        added++;
      } catch (err) {
        errors.push(err instanceof UserError ? err.message : `${file.name}: ${t('msgError')}`);
      }
    }
    setBusy(null);
    if (!errors.length) setFlash({ type: 'ok', text: t('msgPhotosAdded', { count: added }) });
    else setFlash({ type: added ? 'warn' : 'error', text: [t('msgPhotosPartial', { added, failed: errors.length }), ...errors].join(' ') });
    await reload();
  }

  async function onPosterPicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    const id = posterTarget.current;
    posterTarget.current = null;
    if (!file || !id) return;
    setBusy(id);
    setFlash(null);
    try {
      if (!file.type.startsWith('image/')) throw new UserError(t('errorPosterType'));
      if (file.size > RESULTS_PHOTO_MAX_MB * MB) throw new UserError(t('errorPosterType'));
      let jpeg: Blob;
      try {
        jpeg = await imageToJpeg(file);
      } catch {
        throw new UserError(t('errorPosterType'));
      }
      if (jpeg.size > RESULTS_POSTER_MAX_MB * MB) throw new UserError(t('errorPosterType'));
      const poster = await upload('poster', jpeg, 'image/jpeg');
      const res = await adminPost(`${API}/${id}`, { action: 'poster', poster });
      if (!res.ok) throw new Error('poster');
      setFlash({ type: 'ok', text: t('msgPosterChanged') });
    } catch (err) {
      setFlash({ type: 'error', text: errorText(err) });
    }
    setBusy(null);
    await reload();
  }

  // ---------------------------------------------------------------------------
  // Acciones por ítem
  // ---------------------------------------------------------------------------

  async function act(id: string, body: Record<string, unknown>, okText: string) {
    setBusy(id);
    setFlash(null);
    const res = await adminPost(`${API}/${id}`, body);
    setBusy(null);
    if (body.action === 'borrar') setConfirmDelete(null);
    setFlash(res.ok ? { type: 'ok', text: okText } : { type: 'error', text: t('msgError') });
    await reload();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-sunbiotan-500" />
      </div>
    );
  }

  const uploading = busy === 'upload';

  function renderList(kind: 'video' | 'photo') {
    const list = kind === 'video' ? videos : photos;
    const visible = kind === 'video' ? visibleVideos : visiblePhotos;
    const setVisible = kind === 'video' ? setVisibleVideos : setVisiblePhotos;
    const shown = list.slice(0, visible);
    const EmptyIcon = kind === 'video' ? Film : Images;

    return (
      <section className="space-y-3" aria-labelledby={`results-${kind}`}>
        <h2 id={`results-${kind}`} className="font-display font-light text-2xl text-sunbiotan-900">
          {kind === 'video' ? t('videosTitle') : t('photosTitle')}
        </h2>

        {shown.length === 0 ? (
          <div className="bg-white rounded-xl border border-sunbiotan-100 text-center py-12 text-sunbiotan-500">
            <EmptyIcon className="h-10 w-10 mx-auto mb-3 text-sunbiotan-300" />
            <p className="text-sm">{kind === 'video' ? t('emptyVideos') : t('emptyPhotos')}</p>
          </div>
        ) : (
          shown.map((r) => {
            const index = list.indexOf(r);
            const name = kind === 'video' ? t('videoLabel', { n: pad2(index + 1) }) : t('photoLabel', { n: pad2(index + 1) });
            const thumb = r.kind === 'video' ? r.poster : r.file;
            const isBusy = busy === r.id;
            const items: RowMenuItem[] = [
              r.visible
                ? { key: 'hide', label: t('hide'), icon: <EyeOff className="h-4 w-4" />, onSelect: () => act(r.id, { action: 'visible', visible: false }, t('msgHidden')) }
                : { key: 'show', label: t('show'), icon: <Eye className="h-4 w-4" />, onSelect: () => act(r.id, { action: 'visible', visible: true }, t('msgShown')) },
              { key: 'up', label: t('moveUp'), icon: <ArrowUp className="h-4 w-4" />, disabled: index === 0, onSelect: () => act(r.id, { action: 'subir' }, t('msgMoved')) },
              { key: 'down', label: t('moveDown'), icon: <ArrowDown className="h-4 w-4" />, disabled: index === list.length - 1, onSelect: () => act(r.id, { action: 'bajar' }, t('msgMoved')) },
              ...(r.kind === 'video'
                ? [{
                    key: 'poster',
                    label: t('changePoster'),
                    icon: <ImageIcon className="h-4 w-4" />,
                    onSelect: () => {
                      posterTarget.current = r.id;
                      posterInput.current?.click();
                    },
                  }]
                : []),
              { key: 'delete', label: t('delete'), icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setConfirmDelete(r.id) },
            ];

            return (
              <div key={r.id} className="bg-white rounded-xl border border-sunbiotan-100 shadow-sm p-4 space-y-3">
                <div className="flex items-center gap-4">
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-sunbiotan-100 bg-sunbiotan-950">
                    {thumb && (
                      // eslint-disable-next-line @next/next/no-img-element -- images.unoptimized: miniatura del bucket público
                      <img src={resultsMediaUrl(thumb)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-sunbiotan-900">
                      {name}
                      {!r.visible && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-sunbiotan-900 text-sunbiotan-50">{t('hidden')}</span>
                      )}
                      {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin text-sunbiotan-500" aria-hidden="true" />}
                    </p>
                    <p className="text-xs text-sunbiotan-700">
                      {r.kind === 'video' && r.duration ? `${formatDuration(r.duration)} · ` : ''}
                      {t('dimensions', { width: r.width, height: r.height })}
                    </p>
                  </div>
                  <RowMenu items={items} label={t('actions', { name })} disabled={isBusy || uploading} />
                </div>

                {confirmDelete === r.id && (
                  <div className="border border-red-200 bg-red-50/50 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                    <p className="text-sm text-red-700 inline-flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0" />{t('confirmDelete', { name })}
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="cursor-pointer px-3 py-1.5 rounded-lg text-xs border border-sunbiotan-200 text-sunbiotan-700 bg-white"
                      >
                        {t('cancel')}
                      </button>
                      <button
                        onClick={() => act(r.id, { action: 'borrar' }, t('msgDeleted'))}
                        disabled={isBusy}
                        className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-red-500 text-white hover:bg-red-600 disabled:opacity-60"
                      >
                        {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {t('confirm')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {list.length > 0 && (
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs text-sunbiotan-600">{t('showing', { shown: shown.length, total: list.length })}</p>
            {visible < list.length && (
              <button
                onClick={() => setVisible((v) => v + PAGE)}
                className="cursor-pointer px-4 py-2 rounded-lg text-sm bg-white border border-sunbiotan-200 text-sunbiotan-700 hover:bg-sunbiotan-50"
              >
                {t('showMore')}
              </button>
            )}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display font-light text-3xl text-sunbiotan-900 mb-1">{t('title')}</h1>
          <p className="text-sunbiotan-600 text-sm font-light">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => videoInput.current?.click()}
            disabled={busy !== null}
            className="cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm bg-sunbiotan-500 text-white hover:bg-sunbiotan-600 disabled:opacity-60"
          >
            <Video className="h-4 w-4" />
            {t('addVideo')}
          </button>
          <button
            type="button"
            onClick={() => photoInput.current?.click()}
            disabled={busy !== null}
            className="cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm bg-sunbiotan-500 text-white hover:bg-sunbiotan-600 disabled:opacity-60"
          >
            <ImagePlus className="h-4 w-4" />
            {t('addPhoto')}
          </button>
          <Link
            href={RESULTS_BASE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm bg-white border border-sunbiotan-200 text-sunbiotan-700 hover:bg-sunbiotan-50"
          >
            <ExternalLink className="h-4 w-4" />
            {t('viewPage')}
          </Link>
        </div>
      </div>

      <p className="rounded-lg px-4 py-3 text-sm border border-sunbiotan-200 bg-white text-sunbiotan-700">
        {t('limits', { video: RESULTS_VIDEO_MAX_MB, photo: RESULTS_PHOTO_MAX_MB })}
      </p>

      {/* Entradas de archivo ocultas: las abren los botones y el menú "Alterar capa". */}
      <input ref={videoInput} type="file" accept="video/mp4,.mp4" className="hidden" onChange={onVideoPicked} />
      <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={onPhotosPicked} />
      <input ref={posterInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPosterPicked} />

      {uploading && (
        <div role="status" className="rounded-lg px-4 py-3 text-sm border bg-sunbiotan-50 border-sunbiotan-200 text-sunbiotan-800 inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {uploadText}
        </div>
      )}

      {flash && (
        <div
          role="status"
          className={`rounded-lg px-4 py-3 text-sm border ${
            flash.type === 'ok' ? 'bg-green-50 border-green-200 text-green-800'
              : flash.type === 'warn' ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {flash.text}
        </div>
      )}

      {renderList('video')}
      {renderList('photo')}
    </div>
  );
}
