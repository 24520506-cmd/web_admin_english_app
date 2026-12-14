import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Check, ChevronRight, CircleAlert, FileAudio2, Plus, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import { api } from '../../api/client';
import { Button, Empty, ErrorBox, Loading, PageHead, Panel, rowsOf, SearchBox, Status } from '../../components/ui';

type AnyRecord = Record<string, any>;
type VocabularyForm = { key: string; item_id?: string; headword: string; description_vi: string; explanation_en: string; ipa: string; accepted_forms: string; example: string; usage_situation: string; dialogue_a: string; dialogue_b: string; audio_asset_id: string };
type QuestionForm = { key: string; question_id?: string; type: string; question: string; options: string; correct_answer: string; accepted_answers: string; explanation: string };
type WritingForm = { key: string; prompt_id?: string; target_headword: string; context: string; role: string; communicative_goal: string; instruction: string };
type LessonForm = { lesson_id?: string; title: string; objective: string; band_id: string; topic_id: string; vocabulary: VocabularyForm[]; listening: { audio_asset_id?: string; transcript: string; questions: QuestionForm[] }; writing: WritingForm[]; audio_assets: AnyRecord[] };
type Option = { id: string; label: string };
type AudioJob = { job_id: string; status: 'queued' | 'processing' | 'succeeded' | 'failed'; error_code?: string };
type Lesson = AnyRecord & { content_id: string; lesson?: AnyRecord };

const key = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const assetId = () => `VOC_${key().replace(/[^a-z0-9]/gi, '').slice(0, 16).toUpperCase()}`;
const blankVocabulary = (): VocabularyForm => ({ key: key(), audio_asset_id: assetId(), headword: '', description_vi: '', explanation_en: '', ipa: '', accepted_forms: '', example: '', usage_situation: '', dialogue_a: '', dialogue_b: '' });
const blankQuestion = (type = 'multiple_choice'): QuestionForm => ({ key: key(), type, question: '', options: '', correct_answer: '', accepted_answers: '', explanation: '' });
const blankWriting = (): WritingForm => ({ key: key(), target_headword: '', context: '', role: '', communicative_goal: '', instruction: '' });
const writingCountFor = (vocabularyCount: number) => Math.max(1, Math.min(vocabularyCount, 3));
const matchWritingCount = (writing: WritingForm[], vocabularyCount: number) => Array.from(
  { length: writingCountFor(vocabularyCount) }, (_, index) => writing[index] || blankWriting(),
);
const blankForm = (): LessonForm => ({ title: '', objective: '', band_id: '', topic_id: '', vocabulary: [blankVocabulary()], listening: { transcript: '', questions: [blankQuestion('multiple_choice'), blankQuestion('fill_blank')] }, writing: [blankWriting()], audio_assets: [] });
const LESSON_PAGE_SIZE = 20;
const LESSON_PAGE_LIMIT = 100;
const listFromText = (value: string) => value.split('\n').map(x => x.trim()).filter(Boolean);

function toForm(lesson?: AnyRecord): LessonForm {
  if (!lesson) return blankForm();
  const vocabulary: VocabularyForm[] = rowsOf(lesson.vocabulary).map((item: AnyRecord) => {
    const dialogue = rowsOf(item.dialogue);
    return { key: key(), item_id: item.item_id, headword: item.headword || '', description_vi: item.description_vi || '', explanation_en: item.explanation_en || '', ipa: item.ipa || '', accepted_forms: rowsOf(item.accepted_forms).join('\n'), example: item.example || '', usage_situation: item.usage_situation || '', dialogue_a: dialogue[0]?.text || '', dialogue_b: dialogue[1]?.text || '', audio_asset_id: item.audio_asset_id || assetId() };
  });
  const writing: WritingForm[] = rowsOf(lesson.writing).map((item: AnyRecord) => ({ key: key(), prompt_id: item.prompt_id, target_headword: vocabulary.find(v => v.item_id === item.target_item_id)?.headword || item.target_item_headword || '', context: item.context || '', role: item.role || '', communicative_goal: item.communicative_goal || '', instruction: item.instruction || '' }));
  const questions: QuestionForm[] = rowsOf(lesson.listening?.questions).map((item: AnyRecord) => ({ key: key(), question_id: item.question_id, type: item.type || 'multiple_choice', question: item.question || '', options: rowsOf(item.options).join('\n'), correct_answer: item.correct_answer || '', accepted_answers: rowsOf(item.accepted_answers).join('\n'), explanation: item.explanation || '' }));
  const lessonVocabulary = vocabulary.length ? vocabulary : [blankVocabulary()];
  return { lesson_id: lesson.lesson_id, title: lesson.title || '', objective: lesson.objective || '', band_id: lesson.band_id || '', topic_id: lesson.topic_id || '', vocabulary: lessonVocabulary, listening: { audio_asset_id: lesson.listening?.audio_asset_id, transcript: lesson.listening?.transcript || '', questions: questions.length ? questions : [blankQuestion('multiple_choice'), blankQuestion('fill_blank')] }, writing: matchWritingCount(writing.length ? writing : [blankWriting()], lessonVocabulary.length), audio_assets: rowsOf(lesson.audio_assets) };
}

function toPayload(form: LessonForm): AnyRecord {
  return {
    ...(form.lesson_id ? { lesson_id: form.lesson_id } : {}),
    title: form.title,
    objective: form.objective,
    band_id: form.band_id,
    topic_id: form.topic_id,
    vocabulary: form.vocabulary.map(item => ({
      ...(item.item_id ? { item_id: item.item_id } : {}),
      headword: item.headword,
      description_vi: item.description_vi,
      explanation_en: item.explanation_en,
      ipa: item.ipa,
      accepted_forms: listFromText(item.accepted_forms),
      audio_asset_id: item.audio_asset_id,
      example: item.example,
      dialogue: [{ speaker: 'A', text: item.dialogue_a }, { speaker: 'B', text: item.dialogue_b }].filter(turn => turn.text.trim()),
      usage_situation: item.usage_situation,
    })),
    listening: {
      ...(form.listening.audio_asset_id ? { audio_asset_id: form.listening.audio_asset_id } : {}),
      transcript: form.listening.transcript,
      questions: form.listening.questions.map(question => ({
        ...(question.question_id ? { question_id: question.question_id } : {}),
        type: question.type,
        question: question.question,
        ...(question.type === 'multiple_choice' ? { options: listFromText(question.options) } : {}),
        correct_answer: question.correct_answer,
        accepted_answers: listFromText(question.accepted_answers),
        explanation: question.explanation,
      })),
    },
    writing: form.writing.map(prompt => ({
      ...(prompt.prompt_id ? { prompt_id: prompt.prompt_id } : {}),
      target_item_headword: prompt.target_headword,
      context: prompt.context,
      role: prompt.role,
      communicative_goal: prompt.communicative_goal,
      instruction: prompt.instruction,
    })),
    audio_assets: [...form.audio_assets, ...form.vocabulary
      .filter(item => !form.audio_assets.some(asset => asset.asset_id === item.audio_asset_id))
      .map(item => ({ asset_id: item.audio_asset_id, source: 'upload', file_name: '', file_url: null, duration_seconds: null, sample_rate_hz: null, channels: 1, approval_status: 'pending', status: 'pending_review' }))],
  };
}

export default function LessonsPage() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Lesson | null>(null);
  const [validation, setValidation] = useState<AnyRecord | null>(null);
  const [events, setEvents] = useState<AnyRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadState, setUploadState] = useState('');
  const [vocabularyAudioStatus, setVocabularyAudioStatus] = useState<Record<string, string>>({});
  const [bands, setBands] = useState<Option[]>([]);
  const [topics, setTopics] = useState<Option[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);

  const load = () => {
    setLoading(true); setError('');
    const params = new URLSearchParams({ page: '0', size: String(LESSON_PAGE_LIMIT) });
    if (status) params.set('status', status);
    api.get<AnyRecord>(`/admin/lessons?${params.toString()}`).then(async first => {
      const all = rowsOf(first);
      const meta = first.pagination || {};
      const totalPages = Number(meta.total_pages || 1);
      const remaining = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => {
        const next = new URLSearchParams({ page: String(index + 1), size: String(LESSON_PAGE_LIMIT) });
        if (status) next.set('status', status);
        return api.get<AnyRecord>(`/admin/lessons?${next.toString()}`);
      }));
      setLessons([...all, ...remaining.flatMap(rowsOf)]);
      setTotalElements(Number(meta.total_elements ?? all.length));
      setPage(0);
    }).catch(e => setError(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, [status]);
  useEffect(() => { setPage(0); }, [query]);
  useEffect(() => {
    Promise.all([api.get('/bands'), api.get('/topics')]).then(([bandData, topicData]) => {
      setBands(rowsOf(bandData).map(x => ({ id: x.id, label: x.label })));
      setTopics(rowsOf(topicData).map(x => ({ id: x.id, label: x.label })));
    }).catch(e => setError(e.message));
  }, []);

  const open = async (lesson: Lesson) => {
    setError(''); setValidation(null); setEvents([]); setUploadStatus(''); setUploadState('');
    try { setSelected(await api.get<Lesson>(`/admin/lessons/${lesson.content_id}`)); }
    catch (e) { setError((e as Error).message); }
  };
  const create = () => {
    setSelected({ content_id: '', status: 'draft', lesson: undefined });
    setError(''); setValidation(null); setEvents([]); setUploadStatus(''); setUploadState('');
  };
  const save = async (form: LessonForm) => {
    setBusy(true); setError('');
    try {
      const body = toPayload(form);
      const result = selected?.content_id ? await api.put<Lesson>(`/admin/lessons/${selected.content_id}`, body) : await api.post<Lesson>('/admin/lessons', body);
      setSelected(result); setValidation(result.validation || null); setUploadStatus(''); setUploadState(''); load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const refreshSelected = async () => {
    if (!selected?.content_id) return;
    const refreshed = await api.get<Lesson>(`/admin/lessons/${selected.content_id}`);
    setSelected(refreshed); setValidation(refreshed.validation || null);
  };
  const perform = async (action: string) => {
    if (!selected?.content_id) return;
    setBusy(true); setError('');
    try {
      let body: AnyRecord | undefined;
      if (action === 'revoke' || action === 'hide') {
        const reason = window.prompt(action === 'revoke' ? 'Nhập lý do thu hồi phiên bản:' : 'Nhập lý do ẩn (có thể để trống):');
        if (reason === null) return;
        if (action === 'revoke' && !reason.trim()) throw new Error('Cần nhập lý do thu hồi.');
        if (reason) body = { reason };
      }
      if (action === 'validate') setValidation(await api.get(`/admin/lessons/${selected.content_id}/validation`));
      else if (action === 'events') setEvents(rowsOf(await api.get(`/admin/lessons/${selected.content_id}/events`)));
      else { await api.post(`/admin/lessons/${selected.content_id}/${action}`, body); await refreshSelected(); load(); }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const upload = async (file?: File) => {
    const assetId = selected?.lesson?.listening?.audio_asset_id;
    if (!file || !selected?.content_id || !assetId || !selected.entry_id || selected.status !== 'draft') return;
    const fd = new FormData(); fd.append('file', file);
    setBusy(true); setError(''); setValidation(null); setUploadState('queued'); setUploadStatus('Đang tải WAV lên…');
    try {
      const queued = await api.post<AudioJob>(`/admin/lessons/${selected.content_id}/audio-assets/${encodeURIComponent(assetId)}/upload`, fd);
      setUploadStatus('Đã tải file. Backend đang kiểm tra và lưu audio…');
      let job = queued;
      for (let i = 0; i < 90 && job.status !== 'succeeded' && job.status !== 'failed'; i++) {
        await new Promise(resolve => window.setTimeout(resolve, 2000));
        job = await api.get<AudioJob>(`/admin/audio-upload-jobs/${encodeURIComponent(queued.job_id)}`);
        setUploadState(job.status);
        setUploadStatus(job.status === 'queued' ? 'Đang chờ xử lý WAV…' : 'Đang kiểm tra WAV và đọc thời lượng/sample rate…');
      }
      if (job.status === 'failed') { setUploadState('failed'); throw new Error(`Backend xử lý WAV thất bại${job.error_code ? ` (${job.error_code})` : ''}.`); }
      if (job.status !== 'succeeded') { setUploadState('processing'); throw new Error('WAV vẫn đang được xử lý sau 3 phút. Có thể kiểm tra lại trạng thái job.'); }
      setUploadState('succeeded'); setUploadStatus('WAV đã được kiểm tra và gắn vào bản nháp. Nghe thử rồi duyệt để xuất bản.');
      await refreshSelected();
    } catch (e) { setError((e as Error).message); if (!uploadStatus) setUploadStatus('Upload chưa hoàn tất hoặc chưa kiểm tra được trạng thái job.'); }
    finally { setBusy(false); }
  };
  const preview = async () => {
    const assetId = selected?.lesson?.listening?.audio_asset_id;
    if (!selected?.content_id || !assetId) return;
    try { const blob = await api.audio(selected.content_id, assetId); const url = URL.createObjectURL(blob); const audio = new Audio(url); audio.onended = () => URL.revokeObjectURL(url); await audio.play(); }
    catch (e) { setError((e as Error).message); }
  };
  const uploadVocabularyAudio = async (asset: string, file?: File) => {
    if (!file || !selected?.content_id || !canManageDraft) return;
    const fd = new FormData(); fd.append('file', file);
    setBusy(true); setError('');
    setVocabularyAudioStatus(current => ({ ...current, [asset]: 'Đang tải WAV lên…' }));
    try {
      const queued = await api.post<AudioJob>(`/admin/lessons/${selected.content_id}/audio-assets/${encodeURIComponent(asset)}/upload`, fd);
      let job = queued;
      for (let i = 0; i < 90 && job.status !== 'succeeded' && job.status !== 'failed'; i++) {
        await new Promise(resolve => window.setTimeout(resolve, 2000));
        job = await api.get<AudioJob>(`/admin/audio-upload-jobs/${encodeURIComponent(queued.job_id)}`);
        setVocabularyAudioStatus(current => ({ ...current, [asset]: job.status === 'queued' ? 'Đang chờ xử lý WAV…' : 'Đang kiểm tra WAV…' }));
      }
      if (job.status !== 'succeeded') throw new Error(job.status === 'failed' ? `Backend xử lý WAV thất bại${job.error_code ? ` (${job.error_code})` : ''}.` : 'WAV vẫn đang được xử lý.');
      setVocabularyAudioStatus(current => ({ ...current, [asset]: 'Đã tải WAV; nghe thử rồi duyệt.' }));
      await refreshSelected();
    } catch (e) {
      setError((e as Error).message);
      setVocabularyAudioStatus(current => ({ ...current, [asset]: 'Tải WAV chưa hoàn tất.' }));
    } finally { setBusy(false); }
  };
  const previewAsset = async (asset: string) => {
    if (!selected?.content_id) return;
    try { const blob = await api.audio(selected.content_id, asset); const url = URL.createObjectURL(blob); const audio = new Audio(url); audio.onended = () => URL.revokeObjectURL(url); await audio.play(); }
    catch (e) { setError((e as Error).message); }
  };
  const approveAsset = async (asset: string) => {
    if (!selected?.content_id || !canManageDraft) return;
    setBusy(true); setError('');
    try { await api.post(`/admin/lessons/${selected.content_id}/audio-assets/${encodeURIComponent(asset)}/approve`); await refreshSelected(); setVocabularyAudioStatus(current => ({ ...current, [asset]: 'WAV đã được duyệt.' })); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const approve = async () => {
    const assetId = selected?.lesson?.listening?.audio_asset_id;
    if (!selected?.content_id || !assetId || !selected.entry_id || selected.status !== 'draft') return;
    setBusy(true); setError('');
    try { await api.post(`/admin/lessons/${selected.content_id}/audio-assets/${encodeURIComponent(assetId)}/approve`); setUploadStatus('WAV đã được duyệt. Có thể xuất bản bài học.'); await refreshSelected(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const filtered = useMemo(() => lessons.filter(l => JSON.stringify(l).toLowerCase().includes(query.toLowerCase())), [lessons, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / LESSON_PAGE_SIZE));
  const visibleLessons = filtered.slice(page * LESSON_PAGE_SIZE, (page + 1) * LESSON_PAGE_SIZE);
  const canManageDraft = Boolean(selected?.content_id && selected.entry_id && selected.status === 'draft');
  const listeningAsset = rowsOf(selected?.lesson?.audio_assets).find((x: AnyRecord) => x.asset_id === selected?.lesson?.listening?.audio_asset_id);
  const hasAudio = Boolean(listeningAsset?.file_name);
  const audioApproved = (listeningAsset?.approval_status || listeningAsset?.status) === 'approved';
  return <>
    <PageHead eyebrow="THƯ VIỆN HỌC TẬP" title="Bài học" description="Nhập nội dung, tải WAV, duyệt và xuất bản." action={<Button onClick={create}><Plus size={16}/> Tạo bài học</Button>}/>
    {error && <ErrorBox message={error}/>}
    <Panel title="Tất cả bài học" subtitle="Bản nháp, đã xuất bản và nội dung đang ẩn">
      <div className="toolbar lesson-toolbar"><SearchBox value={query} onChange={setQuery} placeholder="Tìm tên bài, chủ đề hoặc band…"/><div className="filter-tabs"><button className={!status ? 'selected' : ''} onClick={() => setStatus('')}>Tất cả</button>{[['draft','Bản nháp'],['published','Đã xuất bản'],['hidden','Đã ẩn'],['revoked','Đã thu hồi']].map(([value,label]) => <button className={status === value ? 'selected' : ''} key={value} onClick={() => setStatus(value)}>{label}</button>)}</div></div>
      <div className="lesson-list-meta"><span>{query ? `${filtered.length} kết quả khớp` : `${totalElements} bài học`}</span><span>{filtered.length ? `Trang ${page + 1}/${pageCount}` : 'Không có kết quả'}</span></div>
      <div className="table-wrap"><table><thead><tr><th>Bài học</th><th>Chủ đề</th><th>Band</th><th>Phiên bản</th><th>Trạng thái</th><th></th></tr></thead><tbody>{loading ? <tr><td colSpan={6}><Loading/></td></tr> : visibleLessons.map((l, i) => <tr key={l.content_id || i}><td><strong>{l.title || l.lesson_id || 'Bài học chưa đặt tên'}</strong><small className="cell-sub">{l.content_id || l.lesson_id || '—'}</small></td><td>{l.topic_label || l.topic_id || '—'}</td><td>{l.band_label || l.band_id || '—'}</td><td>{l.version ? `v${l.version}` : '—'}</td><td><Status value={l.status}/></td><td><Button variant="ghost" onClick={() => open(l)}>Mở <ChevronRight size={15}/></Button></td></tr>)}</tbody></table>{!loading && !filtered.length && <Empty>Không tìm thấy bài học phù hợp.</Empty>}</div>
      {!loading && pageCount > 1 && <div className="lesson-pagination"><span>{page * LESSON_PAGE_SIZE + 1}–{Math.min((page + 1) * LESSON_PAGE_SIZE, filtered.length)} / {filtered.length}</span><div><Button variant="ghost" disabled={page === 0} onClick={() => setPage(value => Math.max(0, value - 1))}>Trước</Button><Button variant="soft" disabled={page + 1 >= pageCount} onClick={() => setPage(value => Math.min(pageCount - 1, value + 1))}>Tiếp</Button></div></div>}
    </Panel>
    {selected && <div className="modal-backdrop"><div className="modal modal-wide lesson-modal">
      <div className="modal-head"><div><div className="eyebrow">{selected.content_id ? 'CHỈNH SỬA NỘI DUNG' : 'BÀI HỌC MỚI'}</div><h2>{selected.lesson?.title || 'Tạo bài học'}</h2><p>{selected.content_id ? `${selected.status || 'draft'} · ${selected.lesson_id}` : 'Nhập nội dung bài học rồi lưu nháp để tải WAV.'}</p></div><Button variant="ghost" onClick={() => setSelected(null)}>Đóng</Button></div>
      {error && <ErrorBox message={error}/>}
      {selected.content_id && !selected.entry_id && <div className="workflow-note" role="status"><strong>Bài được import từ dataset</strong><span>Lưu bài một lần để tạo bản nháp quản trị. Sau đó mới có thể duyệt WAV và xuất bản.</span></div>}
      <LessonForm key={selected.content_id || 'new-lesson'} initial={selected.lesson} bands={bands} topics={topics} busy={busy} onSave={save} audioAssets={rowsOf(selected.lesson?.audio_assets)} canManageAudio={canManageDraft} audioStatus={vocabularyAudioStatus} onUploadAudio={uploadVocabularyAudio} onPreviewAudio={previewAsset} onApproveAudio={approveAsset} />
      {selected.content_id && <div className="lesson-workflow">
        <section className="lesson-section"><div className="lesson-section-heading"><div><span>BƯỚC 2</span><h3>Tải WAV bài nghe</h3><p>Backend kiểm tra file, đọc thời lượng và sample rate, rồi gắn vào bản nháp.</p></div><FileAudio2 size={20}/></div>
          <label className={`upload-button lesson-upload${!canManageDraft ? ' is-disabled' : ''}`} aria-disabled={!canManageDraft}><Upload size={15}/> {!canManageDraft ? 'Lưu nháp để quản lý WAV' : hasAudio ? 'Thay file WAV' : 'Chọn file WAV'}<input type="file" accept="audio/wav,.wav" disabled={busy || !canManageDraft} onChange={e => { upload(e.target.files?.[0]); e.currentTarget.value = ''; }}/></label>
          {uploadStatus && <p className="lesson-upload-status" role="status">{uploadStatus}</p>}
          {hasAudio && <div className="lesson-audio-meta"><span>File đã gắn: {String(listeningAsset.file_name).split('/').pop()}</span><span>{listeningAsset.duration_seconds ? `${listeningAsset.duration_seconds}s` : 'Thời lượng chưa rõ'} · {listeningAsset.sample_rate_hz ? `${listeningAsset.sample_rate_hz} Hz` : 'Sample rate chưa rõ'}</span><Status value={listeningAsset.approval_status || listeningAsset.status}/></div>}
          <div className="row-actions lesson-audio-actions"><Button variant="soft" onClick={preview} disabled={!hasAudio || busy}>Nghe thử</Button><Button variant="ghost" onClick={approve} disabled={!hasAudio || !canManageDraft || busy || audioApproved}><Check size={14}/> Duyệt WAV</Button></div>
        </section>
        <section className="lesson-section"><div className="lesson-section-heading"><div><span>BƯỚC 3</span><h3>Kiểm tra và xuất bản</h3><p>Bài xuất hiện trong danh mục Android sau khi xuất bản thành công.</p></div></div>
          <div className="lesson-flow-actions"><Button variant="soft" onClick={() => perform('validate')} disabled={busy}><RefreshCw size={15}/> Kiểm tra bài</Button><Button onClick={() => perform('publish')} disabled={busy || !canManageDraft}><Check size={15}/> Xuất bản</Button><Button variant="soft" onClick={() => perform('hide')} disabled={busy || selected.status !== 'published'}>Ẩn</Button><Button variant="danger" onClick={() => perform('revoke')} disabled={busy || selected.status === 'revoked'}>Thu hồi</Button><Button variant="ghost" onClick={() => perform('events')} disabled={busy || !selected.entry_id}>Lịch sử</Button></div>
          {validation && <div className={`validation-box ${validation.valid === false ? 'invalid' : ''}`}><strong><CircleAlert size={16}/> Kết quả kiểm tra</strong>{validation.message && <p>{validation.message}</p>}{validation.valid !== undefined && <p>{validation.valid ? 'Nội dung đạt yêu cầu.' : 'Cần sửa các mục được liệt kê bên dưới.'}</p>}<ValidationItems title="Lỗi" list={validation.errors || []}/><ValidationItems title="Cảnh báo" list={validation.warnings || []}/></div>}
          {events.length > 0 && <div className="validation-box"><strong>Lịch sử hoạt động</strong>{events.map((e, i) => <p key={i}>{e.action || e.event_type} · {e.actor || 'Admin'} · {e.created_at || e.timestamp}</p>)}</div>}
        </section>
      </div>}
    </div></div>}
  </>;
}

function LessonForm({ initial, bands, topics, busy, onSave, audioAssets, canManageAudio, audioStatus, onUploadAudio, onPreviewAudio, onApproveAudio }: { initial?: AnyRecord; bands: Option[]; topics: Option[]; busy: boolean; onSave: (form: LessonForm) => void; audioAssets: AnyRecord[]; canManageAudio: boolean; audioStatus: Record<string, string>; onUploadAudio: (assetId: string, file?: File) => void; onPreviewAudio: (assetId: string) => void; onApproveAudio: (assetId: string) => void }) {
  const [form, setForm] = useState(() => toForm(initial));
  useEffect(() => setForm(toForm(initial)), [initial]);
  const setTop = (field: 'title' | 'objective' | 'band_id' | 'topic_id', value: string) => setForm(current => ({ ...current, [field]: value }));
  const updateVocabulary = (index: number, patch: Partial<VocabularyForm>) => setForm(current => ({ ...current, vocabulary: current.vocabulary.map((v, i) => i === index ? { ...v, ...patch } : v) }));
  const addVocabulary = () => setForm(current => {
    const vocabulary = [...current.vocabulary, blankVocabulary()];
    return { ...current, vocabulary, writing: matchWritingCount(current.writing, vocabulary.length) };
  });
  const removeVocabulary = (index: number) => setForm(current => {
    const vocabulary = current.vocabulary.filter((_, i) => i !== index);
    const nextVocabulary = vocabulary.length ? vocabulary : [blankVocabulary()];
    return { ...current, vocabulary: nextVocabulary, writing: matchWritingCount(current.writing, nextVocabulary.length) };
  });
  const updateQuestion = (index: number, patch: Partial<QuestionForm>) => setForm(current => ({ ...current, listening: { ...current.listening, questions: current.listening.questions.map((q, i) => i === index ? { ...q, ...patch } : q) } }));
  const updateWriting = (index: number, patch: Partial<WritingForm>) => setForm(current => ({ ...current, writing: current.writing.map((p, i) => i === index ? { ...p, ...patch } : p) }));
  const submit = (event: FormEvent) => { event.preventDefault(); onSave(form); };
  return <form className="lesson-form" onSubmit={submit}>
    <section className="lesson-section"><div className="lesson-section-heading"><div><span>BƯỚC 1</span><h3>Thông tin bài học</h3><p>Chọn band và chủ đề từ danh mục đang bật.</p></div></div>
      <div className="lesson-form-grid"><Field label="Tên bài học"><input required maxLength={300} value={form.title} onChange={e => setTop('title', e.target.value)} placeholder="Ví dụ: Feelings & Emotions"/></Field><Field label="Band"><select required value={form.band_id} onChange={e => setTop('band_id', e.target.value)}><option value="">Chọn band</option>{bands.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select></Field><Field label="Chủ đề"><select required value={form.topic_id} onChange={e => setTop('topic_id', e.target.value)}><option value="">Chọn chủ đề</option>{topics.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select></Field><Field label="Mục tiêu bài học" wide><textarea required maxLength={2000} value={form.objective} onChange={e => setTop('objective', e.target.value)} placeholder="Sau bài học, người học có thể…"/></Field></div>
    </section>
    <section className="lesson-section"><div className="lesson-section-heading"><div><span>NỘI DUNG</span><h3>Từ vựng</h3><p>Bắt đầu với một từ, có thể thêm tối đa 8. Mỗi từ có WAV riêng.</p></div><Button type="button" variant="soft" disabled={form.vocabulary.length >= 8} onClick={addVocabulary}><Plus size={14}/> Thêm từ</Button></div>
      <div className="lesson-card-list">{form.vocabulary.map((item, i) => {
        const audio = audioAssets.find(asset => asset.asset_id === item.audio_asset_id);
        const approved = (audio?.approval_status || audio?.status) === 'approved';
        return <div className="lesson-item-card" key={item.key}>
          <div className="lesson-item-heading"><strong>Từ vựng {i + 1}</strong>{form.vocabulary.length > 1 && <button type="button" className="lesson-remove" aria-label={`Xóa từ vựng ${i + 1}`} onClick={() => removeVocabulary(i)}><Trash2 size={15}/></button>}</div>
          <div className="lesson-form-grid"><Field label="Từ chính"><input value={item.headword} onChange={e => updateVocabulary(i, { headword: e.target.value })} placeholder="headword"/></Field><Field label="IPA"><input value={item.ipa} onChange={e => updateVocabulary(i, { ipa: e.target.value })} placeholder="/ˈ.../"/></Field><Field label="Nghĩa tiếng Việt"><textarea value={item.description_vi} onChange={e => updateVocabulary(i, { description_vi: e.target.value })}/></Field><Field label="Giải thích tiếng Anh"><textarea value={item.explanation_en} onChange={e => updateVocabulary(i, { explanation_en: e.target.value })}/></Field><Field label="Ví dụ"><textarea value={item.example} onChange={e => updateVocabulary(i, { example: e.target.value })}/></Field><Field label="Ngữ cảnh sử dụng"><textarea value={item.usage_situation} onChange={e => updateVocabulary(i, { usage_situation: e.target.value })}/></Field><Field label="Hội thoại · A"><textarea value={item.dialogue_a} onChange={e => updateVocabulary(i, { dialogue_a: e.target.value })}/></Field><Field label="Hội thoại · B"><textarea value={item.dialogue_b} onChange={e => updateVocabulary(i, { dialogue_b: e.target.value })}/></Field><Field label="Dạng từ được chấp nhận · mỗi dòng một dạng" wide><textarea value={item.accepted_forms} onChange={e => updateVocabulary(i, { accepted_forms: e.target.value })} placeholder={`Mặc định: ${item.headword || 'từ chính'}`}/></Field></div>
          <div className="vocabulary-audio"><div className="vocabulary-audio-info"><strong>Audio phát âm</strong><span>{audio?.file_name ? `${String(audio.file_name).split('/').pop()} · ${audio.duration_seconds || '?'}s` : 'Chưa có file WAV'}</span></div><label className={`upload-button${!canManageAudio ? ' is-disabled' : ''}`} aria-disabled={!canManageAudio} title={!canManageAudio ? 'Lưu nháp để bật tải WAV' : ''}><Upload size={14}/>{!canManageAudio ? 'Lưu nháp trước' : audio?.file_name ? 'Thay WAV' : 'Chọn WAV'}<input type="file" accept="audio/wav,.wav" disabled={busy || !canManageAudio} onChange={e => { onUploadAudio(item.audio_asset_id, e.target.files?.[0]); e.currentTarget.value = ''; }}/></label><Button type="button" variant="soft" disabled={!audio?.file_name || busy} onClick={() => onPreviewAudio(item.audio_asset_id)}>Nghe thử</Button><Button type="button" variant="ghost" disabled={!audio?.file_name || !canManageAudio || busy || approved} onClick={() => onApproveAudio(item.audio_asset_id)}><Check size={14}/>{approved ? 'Đã duyệt' : 'Duyệt WAV'}</Button>{audioStatus[item.audio_asset_id] && <small role="status">{audioStatus[item.audio_asset_id]}</small>}</div>
        </div>;
      })}</div>
    </section>
    <section className="lesson-section"><div className="lesson-section-heading"><div><span>NỘI DUNG</span><h3>Bài nghe</h3><p>Nhập lời thoại của bài nghe và soạn câu hỏi để kiểm tra người học.</p></div></div>
      <Field label="Transcript"><textarea className="lesson-transcript" value={form.listening.transcript} onChange={e => setForm(current => ({ ...current, listening: { ...current.listening, transcript: e.target.value } }))} placeholder="Nội dung lời thoại của file nghe"/></Field>
      <div className="lesson-section-heading lesson-subheading"><div><h4>Câu hỏi nghe</h4><p>Cần ít nhất một câu hiểu nội dung và một câu điền khuyết.</p></div><Button type="button" variant="soft" onClick={() => setForm(current => ({ ...current, listening: { ...current.listening, questions: [...current.listening.questions, blankQuestion('fill_blank')] } }))}><Plus size={14}/> Thêm câu hỏi</Button></div>
      <div className="lesson-card-list">{form.listening.questions.map((question, i) => <div className="lesson-item-card" key={question.key}><div className="lesson-item-heading"><strong>Câu hỏi {i + 1}</strong>{form.listening.questions.length > 2 && <button type="button" className="lesson-remove" aria-label={`Xóa câu hỏi ${i + 1}`} onClick={() => setForm(current => ({ ...current, listening: { ...current.listening, questions: current.listening.questions.filter((_, n) => n !== i) } }))}><Trash2 size={15}/></button>}</div><div className="lesson-form-grid"><Field label="Loại câu hỏi"><select value={question.type} onChange={e => updateQuestion(i, { type: e.target.value })}><option value="multiple_choice">Trắc nghiệm</option><option value="fill_blank">Điền khuyết</option><option value="comprehension">Câu hiểu nội dung</option></select></Field><Field label="Câu hỏi"><textarea value={question.question} onChange={e => updateQuestion(i, { question: e.target.value })}/></Field>{question.type === 'multiple_choice' && <Field label="Các lựa chọn · mỗi dòng một lựa chọn"><textarea value={question.options} onChange={e => updateQuestion(i, { options: e.target.value })}/></Field>}<Field label="Đáp án đúng"><input value={question.correct_answer} onChange={e => updateQuestion(i, { correct_answer: e.target.value })}/></Field><Field label="Đáp án thay thế · mỗi dòng một đáp án"><textarea value={question.accepted_answers} onChange={e => updateQuestion(i, { accepted_answers: e.target.value })}/></Field><Field label="Giải thích"><textarea value={question.explanation} onChange={e => updateQuestion(i, { explanation: e.target.value })}/></Field></div></div>)}</div>
    </section>
    <section className="lesson-section"><div className="lesson-section-heading"><div><span>NỘI DUNG</span><h3>Bài viết</h3><p>Số đề tự điều chỉnh theo số từ vựng, tối đa 3 đề. Mỗi đề chọn một từ mục tiêu khác nhau.</p></div></div>
      <div className="lesson-card-list">{form.writing.map((prompt, i) => <div className="lesson-item-card" key={prompt.key}><div className="lesson-item-heading"><strong>Đề viết {i + 1}</strong></div><div className="lesson-form-grid"><Field label="Từ mục tiêu"><select value={prompt.target_headword} onChange={e => updateWriting(i, { target_headword: e.target.value })}><option value="">Chọn từ vựng</option>{form.vocabulary.filter(v => v.headword.trim()).map(v => <option key={v.key} value={v.headword}>{v.headword}</option>)}</select></Field><Field label="Vai trò"><input value={prompt.role} onChange={e => updateWriting(i, { role: e.target.value })} placeholder="Bạn là…"/></Field><Field label="Ngữ cảnh"><textarea value={prompt.context} onChange={e => updateWriting(i, { context: e.target.value })}/></Field><Field label="Mục tiêu giao tiếp"><textarea value={prompt.communicative_goal} onChange={e => updateWriting(i, { communicative_goal: e.target.value })}/></Field><Field label="Hướng dẫn viết" wide><textarea value={prompt.instruction} onChange={e => updateWriting(i, { instruction: e.target.value })}/></Field></div></div>)}</div>
    </section>
    <div className="lesson-form-submit"><span>Lưu nháp ban đầu cần Tên, Band, Chủ đề và Mục tiêu; các nội dung khác có thể bổ sung sau.</span><Button type="submit" disabled={busy}><Save size={15}/> {busy ? 'Đang lưu…' : 'Lưu nháp'}</Button></div>
  </form>;
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) { return <label className={`field${wide ? ' lesson-field-wide' : ''}`}><span>{label}</span>{children}</label>; }
function ValidationItems({ title, list }: { title: string; list: any[] }) {
  if (!Array.isArray(list) || !list.length) return null;
  return <div className="validation-items"><b>{title}</b>{list.map((item, i) => {
    if (typeof item === 'string') return <div key={i}>{item}</div>;
    const field = String(item.field || '');
    const vocab = field.match(/^vocabulary\[(\d+)\](?:\.(.*))?$/);
    const writing = field.match(/^writing\[(\d+)\](?:\.(.*))?$/);
    const label = vocab ? `Từ vựng ${Number(vocab[1]) + 1}${vocab[2] ? ` · ${vocab[2]}` : ''}`
      : writing ? `Đề viết ${Number(writing[1]) + 1}${writing[2] ? ` · ${writing[2]}` : ''}`
      : field === 'listening.audio_asset_id' ? 'Audio bài nghe'
      : field === 'listening.questions' ? 'Câu hỏi nghe'
      : field || '';
    return <div key={i}>{label && <strong>{label}: </strong>}{item.message || item.field || JSON.stringify(item)}</div>;
  })}</div>;
}
