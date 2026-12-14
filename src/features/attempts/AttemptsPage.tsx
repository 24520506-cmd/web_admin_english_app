import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, RefreshCw } from 'lucide-react';
import { api } from '../../api/client';
import { Button, Empty, ErrorBox, Loading, PageHead, Panel, rowsOf, Status } from '../../components/ui';

type Attempt = Record<string, any>;
type PageMeta = { page: number; size: number; total_elements: number; total_pages: number };

export default function AttemptsPage() {
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<Attempt[]>([]);
  const [pagination, setPagination] = useState<PageMeta>({ page: 0, size: 20, total_elements: 0, total_pages: 0 });
  const [selected, setSelected] = useState<Attempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get(`/admin/learning/attempts?status=${status}&page=${page}&size=20`)
      .then((data: any) => {
        setItems(rowsOf(data));
        setPagination(data.pagination || { page, size: 20, total_elements: rowsOf(data).length, total_pages: 1 });
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, [status, page]);

  const openAttempt = async (attemptId: string) => {
    setSelected(null);
    setDetailLoading(true);
    setError('');
    try { setSelected(await api.get(`/admin/learning/attempts/${encodeURIComponent(attemptId)}`) as Attempt); }
    catch (e) { setError((e as Error).message); }
    finally { setDetailLoading(false); }
  };

  return <>
    <PageHead eyebrow="THEO DÕI TIẾN ĐỘ" title="Lượt làm bài" description="Xem các lượt học gần đây và câu trả lời người học đã nộp." action={<Button variant="soft" onClick={load} disabled={loading}><RefreshCw size={15}/> Làm mới</Button>}/>
    {error && <ErrorBox message={error}/>}
    <Panel title="Lượt học gần đây" subtitle={`${pagination.total_elements} lượt học`}>
      <div className="toolbar"><div className="filter-tabs">{[['all','Tất cả'],['in_progress','Đang làm'],['completed','Đã hoàn tất']].map(([value,label]) => <button key={value} className={status===value?'selected':''} onClick={() => { setPage(0); setStatus(value); }}>{label}</button>)}</div></div>
      <div className="table-wrap"><table><thead><tr><th>Học viên</th><th>Attempt ID</th><th>Bài học</th><th>Trạng thái</th><th>Thời gian làm</th><th>Thời điểm bắt đầu</th><th></th></tr></thead><tbody>
        {loading ? <tr><td colSpan={7}><Loading/></td></tr> : items.map((attempt: Attempt) => <tr key={attempt.attempt_id}>
          <td><strong>{attempt.username}</strong><small className="cell-sub">User ID · {attempt.user_id}</small></td>
          <td><code>{attempt.attempt_id}</code></td>
          <td><strong>{attempt.lesson_title}</strong><small className="cell-sub">{attempt.lesson_id} · v{attempt.lesson_version}</small></td>
          <td><Status value={attempt.status}/>{attempt.completion_too_fast && <small className="cell-sub anomaly-type">Hoàn thành nhanh · {attempt.observed_seconds}s / {attempt.threshold_seconds}s</small>}</td>
          <td>{formatDuration(attempt.elapsed_seconds)}</td><td>{formatDate(attempt.started_at)}</td>
          <td><Button variant="ghost" onClick={() => openAttempt(attempt.attempt_id)}><Eye size={14}/> Xem lượt</Button></td>
        </tr>)}
      </tbody></table>{!loading && !items.length && <Empty>Chưa có lượt học phù hợp.</Empty>}</div>
      {!loading && <div className="lesson-pagination"><span>Trang {pagination.total_pages ? page + 1 : 0}/{pagination.total_pages}</span><div><Button variant="ghost" disabled={page===0} onClick={() => setPage(p => p - 1)}><ChevronLeft size={15}/> Trước</Button><Button variant="soft" disabled={page+1>=pagination.total_pages} onClick={() => setPage(p => p + 1)}>Sau <ChevronRight size={15}/></Button></div></div>}
    </Panel>
    {detailLoading && <Panel title="Chi tiết lượt làm bài"><Loading/></Panel>}
    {selected && <AttemptDetails data={selected}/>}
  </>;
}

function AttemptDetails({ data }: { data: Attempt }) {
  const attempt = data.attempt || data;
  const lesson = data.lesson || {};
  const submissions = rowsOf(data.submissions);
  const drafts = rowsOf(data.drafts);
  const listeningQuestions = rowsOf(lesson.listening?.questions);
  const writingPrompts = rowsOf(lesson.writing);
  return <Panel title={`Chi tiết lượt · ${attempt.username}`} subtitle={`${attempt.lesson_title} · ${attempt.attempt_id}`}>
    <div className="stats-summary"><span>User ID <b>{attempt.user_id}</b></span><span>Attempt ID <b>{attempt.attempt_id}</b></span><span>Trạng thái <b>{attempt.status}</b></span><span>Bắt đầu <b>{formatDate(attempt.started_at)}</b></span></div>
    {attempt.completion_too_fast && <div className="validation-box invalid"><strong>Được gắn cờ hoàn thành quá nhanh</strong><p>Thời gian: {attempt.observed_seconds}s · Ngưỡng: {attempt.threshold_seconds}s</p></div>}
    {submissions.map((submission: Attempt, index: number) => <section className="lesson-section" key={`${submission.kind}-${index}`}>
      <div className="lesson-section-heading"><div><span>ĐÃ NỘP</span><h3>{submission.kind === 'listening' ? 'Câu trả lời bài nghe' : 'Câu trả lời bài viết'}</h3><p>{formatDate(submission.submitted_at)}</p></div></div>
      {submission.kind === 'listening' ? <ListeningAnswers answers={rowsOf(submission.result?.results).length ? rowsOf(submission.result.results) : rowsOf(submission.answers)} questions={listeningQuestions}/> : <WritingAnswers answers={rowsOf(submission.result?.answers).length ? rowsOf(submission.result.answers) : rowsOf(submission.answers)} prompts={writingPrompts}/>}
    </section>)}
    {drafts.length > 0 && <section className="lesson-section"><div className="lesson-section-heading"><div><span>CHƯA NỘP</span><h3>Câu trả lời nháp</h3></div></div>{drafts.map((draft: Attempt, i: number) => <p key={i}><strong>{draft.kind} · {draft.item_id}</strong> — {draft.answer?.answer || draft.answer?.text || JSON.stringify(draft.answer)}</p>)}</section>}
    {!submissions.length && !drafts.length && <Empty>Lượt này chưa có câu trả lời được lưu.</Empty>}
  </Panel>;
}

function ListeningAnswers({ answers, questions }: { answers: Attempt[]; questions: Attempt[] }) {
  return <div className="lesson-card-list">{answers.map((answer, i) => {
    const question = questions.find((item: Attempt) => item.question_id === answer.question_id);
    return <div className="lesson-item-card" key={answer.question_id || i}><strong>{question?.question || `Câu hỏi ${i + 1}`}</strong><p>Người học trả lời: <b>{answer.answer || '—'}</b></p>{answer.correct_answer && <p>Đáp án đúng: {answer.correct_answer}</p>}{answer.correct !== undefined && <Status value={answer.correct ? 'correct' : 'incorrect'}/>}</div>;
  })}</div>;
}

function WritingAnswers({ answers, prompts }: { answers: Attempt[]; prompts: Attempt[] }) {
  return <div className="lesson-card-list">{answers.map((answer, i) => {
    const prompt = prompts.find((item: Attempt) => item.prompt_id === answer.prompt_id);
    return <div className="lesson-item-card" key={answer.prompt_id || i}><strong>{prompt?.context || prompt?.instruction || `Đề viết ${i + 1}`}</strong><p>{answer.text || '—'}</p>{rowsOf(answer.missing_target).length > 0 && <small>Thiếu từ mục tiêu: {rowsOf(answer.missing_target).join(', ')}</small>}</div>;
  })}</div>;
}

function formatDate(value?: string) { return value ? new Date(value).toLocaleString('vi-VN') : '—'; }
function formatDuration(seconds?: number) { if (seconds == null) return '—'; const minutes = Math.floor(seconds / 60); return minutes ? `${minutes} phút ${seconds % 60} giây` : `${seconds} giây`; }
