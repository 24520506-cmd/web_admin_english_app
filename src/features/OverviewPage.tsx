import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, Headphones, Lightbulb, Tags, UsersRound } from 'lucide-react';
import { api } from '../api/client';
import { Button, Empty, ErrorBox, Loading, PageHead, Panel, rowsOf, Status } from '../components/ui';

type DailyPoint = { date: string; api_requests: number; api_client_errors: number; api_server_errors: number };
type Overview = { from: string; to: string; totals: Record<string, number>; daily: DailyPoint[] };

export default function OverviewPage({ navigate }: { navigate: (p: string) => void }) {
  const [range, setRange] = useState(30);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [lessons, setLessons] = useState<unknown>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const today = new Intl.DateTimeFormat('en-CA').format(new Date());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const from = new Date();
    from.setDate(from.getDate() - range + 1);
    const fromDate = new Intl.DateTimeFormat('en-CA').format(from);
    Promise.all([api.get(`/admin/statistics/overview?from=${fromDate}&to=${today}`), api.get('/admin/lessons?size=5')])
      .then(([stats, recentLessons]) => {
        if (!active) return;
        setOverview(stats as Overview);
        setLessons(recentLessons);
      })
      .catch(e => { if (active) setError((e as Error).message || 'Không tải được thống kê.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range, today]);

  const totals = overview?.totals;
  const todayLabel = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: 'long' }).format(new Date()).toUpperCase();
  return <>
    <PageHead eyebrow={todayLabel} title="Tổng quan" description="Hoạt động học tập và tình trạng nội dung trên English App."
      action={<Button onClick={() => navigate('/lessons')}>Tạo bài học mới <ArrowUpRight size={16}/></Button>} />
    {error && <ErrorBox message={error}/>}
    <div className="stat-grid">
      <Stat icon={UsersRound} label="Học viên" value={loading ? '—' : totals?.learner_count ?? 0} trend={`${totals?.new_learners ?? 0} tài khoản mới trong kỳ`} tint="blue"/>
      <Stat icon={UsersRound} label="Học viên hoạt động" value={loading ? '—' : totals?.active_learners ?? 0} trend={`Trong ${range} ngày qua`} tint="violet"/>
      <Stat icon={BookOpen} label="Lượt học hoàn tất" value={loading ? '—' : totals?.attempts_completed ?? 0} trend={`${totals?.completion_rate ?? 0}% lượt bắt đầu đã hoàn tất`} tint="green"/>
    </div>
    <Panel title="Lưu lượng API" subtitle="Số request và lỗi HTTP ghi nhận theo ngày"
      action={<select className="range-select" value={range} onChange={e => setRange(Number(e.target.value))} aria-label="Khoảng thời gian thống kê">
        <option value={7}>7 ngày</option><option value={30}>30 ngày</option><option value={90}>90 ngày</option>
      </select>}>
      {loading ? <Loading/> : overview?.daily?.length ? <TrafficChart points={overview.daily}/> : <Empty>Chưa có dữ liệu lưu lượng trong khoảng thời gian này.</Empty>}
      <div className="stats-summary">
        <span><b>{totals?.api_requests ?? 0}</b> request</span>
        <span><b>{totals?.api_client_errors ?? 0}</b> lỗi 4xx</span>
        <span><b>{totals?.api_server_errors ?? 0}</b> lỗi 5xx</span>
        <span><b>{totals?.api_avg_duration_ms ?? 0} ms</b> phản hồi trung bình</span>
      </div>
    </Panel>
    <div className="overview-grid">
      <Panel title="Truy cập nhanh" subtitle="Các khu vực quản trị thường dùng">
        <div className="quick-links">
          <Quick icon={BookOpen} title="Quản lý bài học" desc="Soạn thảo, kiểm tra và xuất bản nội dung" onClick={() => navigate('/lessons')}/>
          <Quick icon={Tags} title="Chủ đề học tập" desc="Sắp xếp danh mục hiển thị cho học viên" onClick={() => navigate('/topics')}/>
        </div>
      </Panel>
      <Panel title="Tình trạng hệ thống" subtitle="Kết nối dữ liệu quản trị">
        <div className="system-list">
          <div><span className={`system-indicator ${error ? 'offline' : 'good'}`}/> API quản trị <strong>{error ? 'Cần kiểm tra' : loading ? 'Đang kết nối' : 'Đang hoạt động'}</strong></div>
          <div><span className="system-indicator good"/> Phiên đăng nhập <strong>Đã xác thực</strong></div>
          <div><Headphones size={17}/> Âm thanh bài học <strong>WAV cập nhật trong từng bài</strong></div>
        </div>
        <div className="tip-card"><div className="tip-icon"><Lightbulb size={15}/></div><div><b>Mẹo quản trị</b><p>Chạy kiểm tra nội dung trước khi xuất bản để phát hiện mục còn thiếu.</p></div></div>
      </Panel>
    </div>
    <Panel title="Bài học gần đây" subtitle={`${rowsOf(lessons).length} bài gần đây`}>
      <div className="table-wrap"><table><thead><tr><th>Tên bài học</th><th>Chủ đề</th><th>Band</th><th>Trạng thái</th></tr></thead><tbody>
        {loading ? <tr><td colSpan={4}><Loading/></td></tr> : rowsOf(lessons).slice(0, 5).map((x: any, i: number) => <tr key={x.content_id || i}><td><strong>{x.title || x.lesson_id || x.content_id || 'Bài học chưa đặt tên'}</strong></td><td>{x.topic || x.topic_id || '—'}</td><td>{x.band || x.band_id || '—'}</td><td><Status value={x.status}/></td></tr>)}
      </tbody></table>{!loading && !rowsOf(lessons).length && <Empty>Chưa có bài học trong danh sách.</Empty>}</div>
    </Panel>
  </>;
}

function TrafficChart({ points }: { points: DailyPoint[] }) {
  const width = 900, height = 220, padX = 12, padY = 14;
  const peak = Math.max(1, ...points.map(point => point.api_requests));
  const coords = points.map((point, index) => ({
    x: points.length < 2 ? width / 2 : padX + index * (width - padX * 2) / (points.length - 1),
    y: height - padY - point.api_requests / peak * (height - padY * 2), point,
  }));
  const line = coords.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' ');
  const area = `${line} L${coords.at(-1)?.x ?? width},${height - padY} L${coords[0]?.x ?? 0},${height - padY} Z`;
  const labelStep = Math.max(1, Math.ceil(points.length / 7));
  return <div className="traffic-chart">
    <div className="traffic-chart-top"><span className="traffic-legend"><i/> Requests / ngày</span><strong>Đỉnh {peak.toLocaleString('vi-VN')}</strong></div>
    <div className="traffic-plot">
      <div className="traffic-y-labels"><span>{peak.toLocaleString('vi-VN')}</span><span>{Math.round(peak / 2).toLocaleString('vi-VN')}</span><span>0</span></div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Lưu lượng request API theo ngày">
        <defs><linearGradient id="traffic-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#328b78" stopOpacity=".25"/><stop offset="100%" stopColor="#328b78" stopOpacity=".015"/></linearGradient></defs>
        <path d={area} fill="url(#traffic-fill)"/><path d={line} fill="none" stroke="#287d6c" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"/>
        {coords.filter((_, index) => index % labelStep === 0 || index === coords.length - 1).map(({ x, y, point }) => <circle key={point.date} cx={x} cy={y} r="4" fill="#fff" stroke="#287d6c" strokeWidth="2" vectorEffect="non-scaling-stroke"><title>{point.date}: {point.api_requests} requests · {point.api_client_errors} lỗi 4xx · {point.api_server_errors} lỗi 5xx</title></circle>)}
      </svg>
    </div>
    <div className="traffic-x-labels">{points.map((point, index) => <span key={point.date}>{index % labelStep === 0 || index === points.length - 1 ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(new Date(`${point.date}T00:00:00`)) : ''}</span>)}</div>
  </div>;
}

function Stat({ icon: Icon, label, value, trend, tint }: { icon: any; label: string; value: number | string; trend: string; tint: string }) {
  return <div className="stat-card"><div className={`stat-icon ${tint}`}><Icon size={18}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-foot">{trend}</div></div>;
}

function Quick({ icon: Icon, title, desc, onClick }: { icon: any; title: string; desc: string; onClick: () => void }) {
  return <button className="quick-link" onClick={onClick}><div className="quick-icon"><Icon size={18}/></div><div><strong>{title}</strong><small>{desc}</small></div><ArrowUpRight size={16}/></button>;
}
