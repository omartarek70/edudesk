// In-browser demo API. Mirrors the rules of the ASP.NET Core backend in /backend (capacity, duplicate and schedule-clash
// checks, payment limits, withdrawal refunds, class-day attendance rules, instructor scoping, admin-only money)
// so the hosted demo works without a server. Seeded on load, kept in sessionStorage (resets when the tab closes).
type D = any;
class Err extends Error { constructor(public status: number, m: string) { super(m); } }
const bad = (m: string) => new Err(400, m), forbid = () => new Err(403, 'Not allowed for your role.'), nf = () => new Err(404, 'Not found.');
const USERS = [
  { id: 1, email: 'admin@edudesk.demo', fullName: 'Mona Gaber', role: 'Admin' },
  { id: 2, email: 'instructor@edudesk.demo', fullName: 'Karim Adel', role: 'Instructor' },
  { id: 3, email: 'instructor2@edudesk.demo', fullName: 'Dina Farouk', role: 'Instructor' },
];
const dstr = (d: Date) => d.toISOString().slice(0, 10), dt = (s: string) => new Date(s + 'T00:00:00Z');
const addDays = (s: string, n: number) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return dstr(d); };
const diff = (a: string, b: string) => Math.round((dt(a).getTime() - dt(b).getTime()) / 86400000);
const r2 = (n: number) => Math.round(n * 100) / 100;
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const status = (c: D, today: string) => today < c.start ? 'Upcoming' : today > c.end ? 'Finished' : 'Running';
const classDays = (c: D, upTo: string) => { const l: string[] = []; for (let d = c.start; d <= c.end && d <= upTo; d = addDays(d, 1)) if (dt(d).getUTCDay() === c.weekday) l.push(d); return l; };
const clash = (a: D, b: D) => a.weekday === b.weekday && a.start <= b.end && b.start <= a.end && mins(a.startTime) < mins(b.startTime) + b.durationMin && mins(b.startTime) < mins(a.startTime) + a.durationMin;
const refundRate = (start: string, today: string) => today < start ? 1 : diff(today, start) < 14 ? 0.5 : 0;
function seed(): D {
  const today = dstr(new Date()); let s = 9; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const CS: [string, string, number, number, number, number, number, string, number, number][] = [
    ['ENG-B1', 'English B1 Conversation', 2400, 12, -30, 12, 0, '18:00', 120, 3], ['PY-101', 'Python for Beginners', 3200, 10, -21, 8, 2, '19:00', 120, 2], ['EXC-201', 'Excel for Accountants', 1800, 14, -14, 6, 4, '17:00', 90, 3],
    ['DS-301', 'Data Analysis with SQL', 3600, 8, -7, 8, 3, '19:30', 120, 2], ['MATH-9', 'Grade 9 Math Revision', 1500, 15, 2, 6, 1, '16:00', 90, 3], ['UX-110', 'UX Design Basics', 2800, 10, 9, 6, 5, '18:00', 120, 2],
    ['ENG-A2', 'English A2 Foundations', 2200, 12, -80, 8, 3, '17:30', 90, 3], ['WEB-210', 'Web Development Bootcamp', 5200, 10, 16, 10, 6, '19:00', 150, 2]];
  const courses = CS.map((c, i) => ({ id: i + 1, code: c[0], title: c[1], fee: c[2], capacity: c[3], start: addDays(today, c[4]), end: addDays(today, c[4] + c[5] * 7 - 1), weekday: c[6], startTime: c[7], durationMin: c[8], instructorId: c[9] }));
  const N = ['Ali Hassan', 'Farida Nabil', 'Mazen Sherif', 'Jana Wael', 'Hamza Ayman', 'Lina Osama', 'Seif Mamdouh', 'Aya Tamer', 'Bassel Yehia', 'Nada Ragab', 'Zeina Kamal', 'Adham Rashad', 'Malak Ezzat', 'Ibrahim Saad', 'Rahma Lotfy', 'Yassin Fekry'];
  const students = N.map((n, i) => ({ id: i + 1, name: n, phone: `+20 11${i % 4} 70${i} 1${i}${i}0`, email: `${n.split(' ')[0].toLowerCase()}${i}@example.com` }));
  const roster = [[0, 1, 2, 3, 4, 5, 6, 7], [2, 3, 8, 9, 10, 11, 12, 13, 14, 15], [0, 4, 6, 9, 11, 13], [1, 5, 8, 10, 12, 14], [3, 7, 15], [1, 2, 9], [0, 2, 4, 5, 6, 8, 10, 11, 12, 13, 14, 15], [3]];
  const enrollments: D[] = [], payments: D[] = [], marks: D[] = [];
  roster.forEach((r, ci) => r.forEach(si => {
    const c = courses[ci]; const e = { id: enrollments.length + 1, courseId: c.id, studentId: si + 1, status: 'Active', enrolledOn: addDays(c.start, -(2 + Math.floor(rnd() * 10))), fee: c.fee, refunded: 0 }; enrollments.push(e);
    const mode = Math.floor(rnd() * 10); let paid = mode < 5 ? c.fee : mode < 8 ? Math.round(c.fee / 2) : 0; if (si === 4 && ci === 0) paid = 0;
    if (paid > 0) payments.push({ id: payments.length + 1, enrollmentId: e.id, amount: paid, date: addDays(e.enrolledOn, 1), method: rnd() < 0.5 ? 'Cash' : 'Card' });
    for (const d of classDays(c, addDays(today, -1))) marks.push({ enrollmentId: e.id, date: d, present: (si === 6 || si === 4) ? rnd() < 0.5 : rnd() < 0.9 });
  }));
  const w = enrollments.find(e => e.courseId === 2 && e.studentId === 16); if (w) w.status = 'Withdrawn';
  return { courses, students, enrollments, payments, marks };
}
const KEY = 'ed.mockdb.v1'; let db: D | null = null;
const load = (): D => { if (db) return db; try { const s = sessionStorage.getItem(KEY); if (s) return (db = JSON.parse(s)); } catch {} return (db = seed()); };
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(db)); } catch {} };

export function mockHandle(method: string, path0: string, body: D, token: string | null): any {
  body = body ?? {}; const DB = load(), today = dstr(new Date());
  const [path, qs] = path0.split('?'); const q = new URLSearchParams(qs ?? ''); const seg = path.split('/');
  if (path === 'auth/login') {
    const u = USERS.find(x => x.email === String(body.email ?? '').trim().toLowerCase());
    if (!u || body.password !== 'Demo@12345') throw new Err(401, 'Wrong email or password.');
    return { token: 'mock.' + u.id, user: u };
  }
  const user = USERS.find(u => 'mock.' + u.id === token); if (!user) throw new Err(401, 'Sign in again.');
  const admin = user.role === 'Admin', needAdmin = () => { if (!admin) throw forbid(); };
  const mine = (c: D) => admin || c.instructorId === user.id;
  const paidOf = (id: number) => DB.payments.filter((p: D) => p.enrollmentId === id).reduce((s: number, p: D) => s + p.amount, 0);
  const active = (cid: number) => DB.enrollments.filter((e: D) => e.courseId === cid && e.status === 'Active');
  const cdto = (c: D) => ({ ...c, enrolled: active(c.id).length, instructor: USERS.find(u => u.id === c.instructorId)?.fullName, status: status(c, today) });
  if (path === 'courses' && method === 'GET') return DB.courses.filter(mine).sort((a: D, b: D) => a.start.localeCompare(b.start)).map(cdto);
  if (path === 'instructors') { needAdmin(); return USERS.filter(u => u.role === 'Instructor').map(u => ({ id: u.id, name: u.fullName })); }
  if (path === 'courses' && method === 'POST') {
    needAdmin(); const r = body;
    if (!String(r.code ?? '').trim() || !String(r.title ?? '').trim()) throw bad('Code and title are required.');
    if (!(r.fee > 0) || !(r.capacity > 0)) throw bad('Fee and capacity must be positive.'); if (r.end < r.start) throw bad('The end date is before the start date.');
    if (!(r.weekday >= 0 && r.weekday <= 6)) throw bad('Weekday must be 0 (Sunday) to 6.'); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.startTime ?? '')) throw bad('Start time must look like 18:00.');
    const cand = { code: String(r.code).trim(), title: String(r.title).trim(), fee: Number(r.fee), capacity: Number(r.capacity), start: r.start, end: r.end, weekday: Number(r.weekday), startTime: r.startTime, durationMin: r.durationMin > 0 ? Number(r.durationMin) : 120, instructorId: Number(r.instructorId) } as D;
    if (!classDays(cand, cand.end).length) throw bad('The date range has no class on that weekday.'); if (!USERS.some(u => u.id === cand.instructorId && u.role === 'Instructor')) throw bad('Unknown instructor.');
    if (DB.courses.some((c: D) => c.code === cand.code)) throw new Err(409, 'Course code already exists.');
    const other = DB.courses.find((c: D) => c.instructorId === cand.instructorId && clash(c, cand)); if (other) throw bad(`The instructor already teaches ${other.code} at that time.`);
    cand.id = DB.courses.length + 1; DB.courses.push(cand); save(); return cdto(cand);
  }
  if (seg[0] === 'courses' && seg[1]) {
    const c = DB.courses.find((x: D) => x.id === Number(seg[1])); if (!c) throw nf(); if (!mine(c)) throw forbid();
    if (seg[2] === 'attendance' && method === 'GET') { const ids = DB.enrollments.filter((e: D) => e.courseId === c.id).map((e: D) => e.id); return DB.marks.filter((m: D) => ids.includes(m.enrollmentId) && m.date === q.get('date')).map((m: D) => ({ enrollmentId: m.enrollmentId, present: m.present })); }
    if (seg[2] === 'attendance') {
      if (dt(body.date).getUTCDay() !== c.weekday || body.date < c.start || body.date > c.end) throw bad('That date is not a class day for this course.'); if (body.date > today) throw bad('Attendance cannot be taken for a future class.');
      const act = active(c.id).map((e: D) => e.id); const marks = body.marks ?? []; if (marks.some((m: D) => !act.includes(m.enrollmentId))) throw bad('A mark refers to a student who is not actively enrolled in this course.');
      for (const m of marks) { const ex = DB.marks.find((x: D) => x.enrollmentId === m.enrollmentId && x.date === body.date); if (ex) ex.present = !!m.present; else DB.marks.push({ enrollmentId: m.enrollmentId, date: body.date, present: !!m.present }); }
      save(); return { saved: marks.length };
    }
    const roster = DB.enrollments.filter((e: D) => e.courseId === c.id).map((e: D) => {
      const paid = paidOf(e.id), mk = DB.marks.filter((m: D) => m.enrollmentId === e.id), pr = mk.filter((m: D) => m.present).length;
      return { enrollmentId: e.id, studentId: e.studentId, student: DB.students.find((s: D) => s.id === e.studentId).name, status: e.status, fee: e.fee, paid, balance: e.status === 'Active' ? e.fee - paid : 0, refunded: e.refunded, sessions: mk.length, present: pr, attendanceRate: mk.length ? Math.round(100 * pr / mk.length) : null };
    });
    return { course: cdto(c), classDays: classDays(c, addDays(today, -1)), roster };
  }
  if (path === 'students' && method === 'GET') return [...DB.students].sort((a: D, b: D) => a.name.localeCompare(b.name)).map((s: D) => ({ ...s, courses: DB.enrollments.filter((e: D) => e.studentId === s.id && e.status === 'Active').length }));
  if (path === 'students') {
    needAdmin(); if (!String(body.name ?? '').trim() || !String(body.email ?? '').includes('@')) throw bad('Name and a valid email are required.');
    const em = String(body.email).trim().toLowerCase(); if (DB.students.some((s: D) => s.email === em)) throw new Err(409, 'A student with this email already exists.');
    const s = { id: DB.students.length + 1, name: String(body.name).trim(), phone: body.phone ?? '', email: em }; DB.students.push(s); save(); return s;
  }
  if (path === 'enrollments') {
    needAdmin(); const c = DB.courses.find((x: D) => x.id === Number(body.courseId)), st = DB.students.find((x: D) => x.id === Number(body.studentId)); if (!c || !st) throw bad('Unknown course or student.');
    if (today > c.end) throw bad('This course has already finished.'); if (DB.enrollments.some((e: D) => e.courseId === c.id && e.studentId === st.id && e.status === 'Active')) throw new Err(409, 'The student is already enrolled in this course.');
    if (active(c.id).length >= c.capacity) throw bad('The course is full.');
    const cl = DB.enrollments.filter((e: D) => e.studentId === st.id && e.status === 'Active').map((e: D) => DB.courses.find((x: D) => x.id === e.courseId)).find((x: D) => clash(x, c)); if (cl) throw bad(`Schedule clash with ${cl.code} (${cl.title}).`);
    const pay = body.payment == null ? 0 : Number(body.payment); if (pay < 0 || pay > c.fee) throw bad('The first payment cannot be negative or above the course fee.');
    const e = { id: DB.enrollments.length + 1, courseId: c.id, studentId: st.id, status: 'Active', enrolledOn: today, fee: c.fee, refunded: 0 }; DB.enrollments.push(e);
    if (pay > 0) DB.payments.push({ id: DB.payments.length + 1, enrollmentId: e.id, amount: pay, date: today, method: 'Cash' }); save(); return { id: e.id, status: e.status, fee: e.fee, paid: pay };
  }
  if (seg[0] === 'enrollments') {
    needAdmin(); const e = DB.enrollments.find((x: D) => x.id === Number(seg[1])); if (!e) throw nf();
    if (seg[2] === 'payments') {
      if (e.status !== 'Active') throw bad('Payments can only be added to active enrollments.'); const a = Number(body.amount); if (!(a > 0)) throw bad('The amount must be positive.');
      const paid = paidOf(e.id); if (paid + a > e.fee) throw bad(`That is more than the balance (${e.fee - paid} EGP).`);
      DB.payments.push({ id: DB.payments.length + 1, enrollmentId: e.id, amount: a, date: today, method: body.method ?? 'Cash' }); save(); return { paid: paid + a, balance: e.fee - paid - a };
    }
    if (seg[2] === 'withdraw') {
      if (e.status !== 'Active') throw bad('This enrollment is already withdrawn.'); const c = DB.courses.find((x: D) => x.id === e.courseId), paid = paidOf(e.id);
      e.refunded = r2(paid * refundRate(c.start, today)); e.status = 'Withdrawn'; save(); return { status: e.status, paid, refunded: e.refunded };
    }
  }
  if (path === 'dashboard') {
    const courses = DB.courses.filter(mine), ids = courses.map((c: D) => c.id), ens = DB.enrollments.filter((e: D) => ids.includes(e.courseId) && e.status === 'Active'), running = courses.filter((c: D) => status(c, today) === 'Running');
    const unpaid = ens.filter((e: D) => paidOf(e.id) < e.fee).length; let low = 0;
    for (const e of ens) { const m = DB.marks.filter((x: D) => x.enrollmentId === e.id); if (m.length >= 3 && 100 * m.filter((x: D) => x.present).length / m.length < 70) low++; }
    const sum = (a: D[], f: (x: D) => number) => a.reduce((s, x) => s + f(x), 0);
    return { courses: courses.length, running: running.length, students: new Set(ens.map((e: D) => e.studentId)).size, seatsFilled: sum(running, (c: D) => ens.filter((e: D) => e.courseId === c.id).length), seatsTotal: sum(running, (c: D) => c.capacity), withBalance: admin ? unpaid : null, lowAttendance: low,
      collected: admin ? sum(DB.payments, (p: D) => p.amount) - sum(DB.enrollments, (e: D) => e.refunded) : null, outstanding: admin ? sum(ens, (e: D) => e.fee - paidOf(e.id)) : null };
  }
  throw nf();
}
export const MOCK = !['localhost', '127.0.0.1'].includes(location.hostname);
export const mockCall = async (method: string, path: string, body: D, token: string | null) => {
  await new Promise(r => setTimeout(r, 60));
  try { return { ok: true, data: mockHandle(method, path, body, token) }; } catch (e: any) { return { ok: false, status: e.status ?? 500, message: e.message }; }
};
