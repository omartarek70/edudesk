import { NavLink, Outlet } from 'react-router-dom';
import { logout, session } from './api';
const NAV = [['/dashboard', 'Dashboard'], ['/courses', 'Courses'], ['/students', 'Students']] as const;
export default function Shell() {
  const u = session()!.user;
  return (<div className="shell"><aside className="side">
    <div className="logo"><span className="mark">ED</span> EduDesk</div>
    <nav className="nav">{NAV.map(n => <NavLink key={n[0]} to={n[0]}>{n[1]}</NavLink>)}</nav>
    <div className="side-foot"><div><b style={{ color: '#fff' }}>{u.fullName}</b><div className="small" style={{ color: '#a8a7c0' }}>{u.role}</div></div><button className="btn small" onClick={logout}>Sign out</button></div>
  </aside><main className="main"><Outlet /></main></div>);
}
