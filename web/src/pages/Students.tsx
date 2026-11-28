import { useEffect, useState } from 'react';
import { api, session } from '../api';
export default function Students() {
  const u = session()!.user; const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useState(''); const [add, setAdd] = useState(false); const [err, setErr] = useState(''); const [f, setF] = useState({ name: '', phone: '', email: '' });
  const load = () => api('students').then(setRows).catch(x => setErr(x.message)); useEffect(() => { load(); }, []);
  async function create(ev: React.FormEvent) { ev.preventDefault(); setErr(''); try { await api('students', f); setAdd(false); setF({ name: '', phone: '', email: '' }); load(); } catch (x: any) { setErr(x.message); } }
  const shown = rows.filter(r => (r.name + r.email).toLowerCase().includes(q.toLowerCase()));
  return (<><div className="page-head"><div><h1>Students</h1><div className="muted">{shown.length} shown</div></div>{u.role === 'Admin' && <button className="btn" onClick={() => { setErr(''); setAdd(true); }}>Add student</button>}</div>
    <div className="row" style={{ marginBottom: 12 }}><input className="input" style={{ maxWidth: 260 }} placeholder="Search name or email" value={q} onChange={e => setQ(e.target.value)} /></div>
    <div className="card table-wrap"><table className="grid"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Active courses</th></tr></thead><tbody>
      {shown.map(s => <tr key={s.id}><td><b>{s.name}</b></td><td>{s.email}</td><td className="muted">{s.phone}</td><td>{s.courses}</td></tr>)}</tbody></table></div>
    {add && <div className="modal-bg" onClick={() => setAdd(false)}><form className="modal" onClick={x => x.stopPropagation()} onSubmit={create} style={{ width: 420 }}><header><b>New student</b><button type="button" className="btn ghost small" onClick={() => setAdd(false)}>Close</button></header>
      <div className="body">{(['name', 'email', 'phone'] as const).map(k => <div className="field" key={k}><label>{k[0].toUpperCase() + k.slice(1)}</label><input className="input" value={f[k]} onChange={x => setF({ ...f, [k]: x.target.value })} /></div>)}{err && <div className="error">{err}</div>}</div><footer><button className="btn">Create</button></footer></form></div>}</>);
}
