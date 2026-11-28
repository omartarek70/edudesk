import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, egp, session } from '../api';
export default function Dashboard() {
  const [d, setD] = useState<any>(null); const u = session()!.user;
  useEffect(() => { api('dashboard').then(setD); }, []);
  if (!d) return <div className="muted">Loading...</div>;
  const fill = d.seatsTotal ? Math.round(100 * d.seatsFilled / d.seatsTotal) : 0;
  return (<><div className="page-head"><div><h1>Dashboard</h1><div className="muted">{u.role === 'Admin' ? 'The whole center' : 'Your courses'}</div></div></div>
    <div className="kpis">
      <div className="card pad kpi"><span className="kpi-label">Running courses</span><span className="kpi-value">{d.running}</span><span className="muted small">{d.courses} courses in total</span></div>
      <div className="card pad kpi"><span className="kpi-label">Active students</span><span className="kpi-value">{d.students}</span></div>
      <div className="card pad kpi"><span className="kpi-label">Seats filled (running)</span><span className="kpi-value">{fill}%</span><span className="muted small">{d.seatsFilled} of {d.seatsTotal}</span></div>
      <div className="card pad kpi"><span className="kpi-label">Low attendance</span><span className="kpi-value" style={{ color: d.lowAttendance ? 'var(--amber)' : undefined }}>{d.lowAttendance}</span><span className="muted small">students under 70%</span></div>
    </div>
    {u.role === 'Admin' ? <div className="two"><div className="card pad"><b>Fees collected</b><div className="kpi-value" style={{ marginTop: 10 }}>{egp(d.collected)}</div><p className="muted small">Payments received minus refunds.</p></div>
      <div className="card pad"><b>Outstanding balances</b><div className="kpi-value" style={{ marginTop: 10 }}>{egp(d.outstanding)}</div><p className="muted small">{d.withBalance} active enrollments still owe fees. <Link to="/courses" style={{ color: 'var(--brand)' }}>Open courses</Link></p></div></div>
      : <div className="card pad"><b>Your classes</b><p className="muted">Open a course to take attendance for any past class day. Fees and payments are handled by the admin.</p><Link to="/courses" style={{ color: 'var(--brand)' }}>Open courses</Link></div>}</>);
}
