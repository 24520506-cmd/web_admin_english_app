import type { ReactNode } from 'react';
import { LoaderCircle, Search } from 'lucide-react';
export function Button({children,variant='primary',...props}:{children:ReactNode;variant?:'primary'|'ghost'|'danger'|'soft';onClick?:()=>void;type?:'button'|'submit';disabled?:boolean;title?:string}){return <button className={`button ${variant}`} {...props}>{children}</button>}
export function PageHead({eyebrow,title,description,action}:{eyebrow:string;title:string;description:string;action?:ReactNode}){return <div className="page-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action&&<div className="head-action">{action}</div>}</div>}
export function Panel({title,subtitle,action,children}:{title:string;subtitle?:string;action?:ReactNode;children:ReactNode}){return <section className="panel"><div className="panel-head"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>{children}</section>}
export function Loading(){return <div className="loading"><LoaderCircle size={18} className="spin"/> Đang tải dữ liệu…</div>}
export function Empty({children='Chưa có dữ liệu'}:{children?:ReactNode}){return <div className="empty">{children}</div>}
export function ErrorBox({message}:{message:string}){return <div className="error-box">{message}</div>}
export function SearchBox({value,onChange,placeholder='Tìm kiếm…'}:{value:string;onChange:(value:string)=>void;placeholder?:string}){return <label className="searchbox"><Search size={16}/><input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/></label>}
export function Status({value}:{value?:string}){
 const raw=(value||'').trim();
 const state=raw.toLowerCase().replace(/\s+/g,'_');
 const labels:Record<string,string>={published:'Đã xuất bản',active:'Đang hoạt động',inactive:'Đã tắt',draft:'Bản nháp',hidden:'Đã ẩn',revoked:'Đã thu hồi',open:'Đang mở',resolved:'Đã xử lý',dismissed:'Đã bỏ qua',pending:'Đang chờ',approved:'Đã duyệt',rejected:'Bị từ chối',blocked:'Đã chặn',archived:'Đã lưu trữ'};
 return <span className={`status ${state||'unknown'}`}>{labels[state]||raw||'Chưa rõ'}</span>
}
export function rowsOf(data:unknown):any[]{if(Array.isArray(data))return data;if(data&&typeof data==='object'){const d=data as Record<string,unknown>;for(const k of ['items','bands','topics','lessons','reports','terms','anomalies','flags','events','results','data'])if(Array.isArray(d[k]))return d[k] as any[];}return []}
export function pretty(value:unknown){return JSON.stringify(value,null,2)}
