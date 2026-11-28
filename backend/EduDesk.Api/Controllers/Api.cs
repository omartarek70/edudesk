using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using EduDesk.Api.Data;
using EduDesk.Api.Models;
using EduDesk.Api.Services;

namespace EduDesk.Api.Controllers;

public record LoginRequest(string Email, string Password);
public record UserDto(int Id, string Email, string FullName, string Role);
public record LoginResponse(string Token, UserDto User);
public record CourseRequest(string Code, string Title, decimal Fee, int Capacity, DateTime Start, DateTime End, int Weekday, string StartTime, int DurationMin, int InstructorId);
public record StudentRequest(string Name, string? Phone, string Email);
public record EnrollRequest(int CourseId, int StudentId, decimal? Payment);
public record PayRequest(decimal Amount, string? Method);
public record Mark(int EnrollmentId, bool Present);
public record AttendanceRequest(DateTime Date, List<Mark> Marks);

public abstract class Base(AppDbContext db) : ControllerBase
{
    protected AppDbContext Db => db;
    protected object Msg(string m) => new { message = m };
    protected static DateTime Today => DateTime.UtcNow.Date;
    protected async Task<decimal> Paid(int enrollmentId) => (await Db.Payments.Where(p => p.EnrollmentId == enrollmentId).Select(p => p.Amount).ToListAsync()).Sum();
    protected bool Mine(Course c) => User.IsInRole("Admin") || c.InstructorId == User.UserId();
}

[ApiController, Route("api/auth")]
public class AuthController(AppDbContext db, TokenService tokens) : ControllerBase
{
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest r)
    {
        var email = r.Email.Trim().ToLowerInvariant(); var u = await db.Users.FirstOrDefaultAsync(x => x.Email == email);
        if (u == null || !PasswordService.Verify(r.Password, u.PasswordHash)) return Unauthorized(new { message = "Wrong email or password." });
        return new LoginResponse(tokens.Create(u), new UserDto(u.Id, u.Email, u.FullName, u.Role));
    }
}

[ApiController, Authorize, Route("api")]
public class CoursesController(AppDbContext db) : Base(db)
{
    async Task<object> CourseDto(Course c)
    {
        var enrolled = await Db.Enrollments.CountAsync(e => e.CourseId == c.Id && e.Status == "Active"); var ins = await Db.Users.FindAsync(c.InstructorId);
        return new { c.Id, c.Code, c.Title, c.Fee, c.Capacity, Enrolled = enrolled, c.Start, c.End, c.Weekday, c.StartTime, c.DurationMin, c.InstructorId, Instructor = ins?.FullName, Status = Rules.Status(c.Start, c.End, Today) };
    }

    [HttpGet("courses")]
    public async Task<IActionResult> Courses()
    {
        var list = await Db.Courses.ToListAsync(); var res = new List<object>(); foreach (var c in list.Where(Mine).OrderBy(c => c.Start)) res.Add(await CourseDto(c)); return Ok(res);
    }

    [Authorize(Roles = "Admin"), HttpGet("instructors")]
    public async Task<IActionResult> Instructors() => Ok((await Db.Users.Where(u => u.Role == "Instructor").ToListAsync()).Select(u => new { u.Id, Name = u.FullName }));

    [Authorize(Roles = "Admin"), HttpPost("courses")]
    public async Task<IActionResult> AddCourse(CourseRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Code) || string.IsNullOrWhiteSpace(r.Title)) return BadRequest(Msg("Code and title are required."));
        if (r.Fee <= 0 || r.Capacity <= 0) return BadRequest(Msg("Fee and capacity must be positive."));
        if (r.End.Date < r.Start.Date) return BadRequest(Msg("The end date is before the start date."));
        if (r.Weekday < 0 || r.Weekday > 6) return BadRequest(Msg("Weekday must be 0 (Sunday) to 6."));
        if (!System.Text.RegularExpressions.Regex.IsMatch(r.StartTime ?? "", @"^([01]\d|2[0-3]):[0-5]\d$")) return BadRequest(Msg("Start time must look like 18:00."));
        if (!Rules.ClassDays(new Course { Start = r.Start, End = r.End, Weekday = r.Weekday }, r.End).Any()) return BadRequest(Msg("The date range has no class on that weekday."));
        if (!await Db.Users.AnyAsync(u => u.Id == r.InstructorId && u.Role == "Instructor")) return BadRequest(Msg("Unknown instructor."));
        if (await Db.Courses.AnyAsync(c => c.Code == r.Code.Trim())) return Conflict(Msg("Course code already exists."));
        var cand = new Course { Code = r.Code.Trim(), Title = r.Title.Trim(), Fee = r.Fee, Capacity = r.Capacity, Start = r.Start.Date, End = r.End.Date, Weekday = r.Weekday, StartTime = r.StartTime!, DurationMin = r.DurationMin <= 0 ? 120 : r.DurationMin, InstructorId = r.InstructorId };
        var other = (await Db.Courses.Where(c => c.InstructorId == r.InstructorId).ToListAsync()).FirstOrDefault(c => Rules.Clash(c, cand));
        if (other != null) return BadRequest(Msg($"The instructor already teaches {other.Code} at that time."));
        Db.Courses.Add(cand); await Db.SaveChangesAsync(); return Ok(await CourseDto(cand));
    }

    [HttpGet("courses/{id:int}")]
    public async Task<IActionResult> Course(int id)
    {
        var c = await Db.Courses.FindAsync(id); if (c == null) return NotFound(); if (!Mine(c)) return Forbid();
        var days = Rules.ClassDays(c, Today.AddDays(-1)); var ens = await Db.Enrollments.Where(e => e.CourseId == id).ToListAsync(); var marks = await Db.Marks.Where(m => ens.Select(e => e.Id).Contains(m.EnrollmentId)).ToListAsync(); var roster = new List<object>();
        foreach (var e in ens.OrderBy(e => e.Id))
        {
            var s = await Db.Students.FindAsync(e.StudentId); var paid = await Paid(e.Id); var mine = marks.Where(m => m.EnrollmentId == e.Id).ToList();
            roster.Add(new { EnrollmentId = e.Id, e.StudentId, Student = s!.Name, e.Status, e.Fee, Paid = paid, Balance = e.Status == "Active" ? e.Fee - paid : 0m, e.Refunded, Sessions = mine.Count, Present = mine.Count(m => m.Present), AttendanceRate = mine.Count == 0 ? (double?)null : Math.Round(100.0 * mine.Count(m => m.Present) / mine.Count, 0) });
        }
        return Ok(new { course = await CourseDto(c), classDays = days.Select(d => d.ToString("yyyy-MM-dd")), roster });
    }

    [HttpGet("courses/{id:int}/attendance")]
    public async Task<IActionResult> GetAttendance(int id, [FromQuery] DateTime date)
    {
        var c = await Db.Courses.FindAsync(id); if (c == null) return NotFound(); if (!Mine(c)) return Forbid();
        var ids = await Db.Enrollments.Where(e => e.CourseId == id).Select(e => e.Id).ToListAsync(); return Ok(await Db.Marks.Where(m => ids.Contains(m.EnrollmentId) && m.Date == date.Date).Select(m => new { m.EnrollmentId, m.Present }).ToListAsync());
    }

    [HttpPost("courses/{id:int}/attendance")]
    public async Task<IActionResult> Attendance(int id, AttendanceRequest r)
    {
        var c = await Db.Courses.FindAsync(id); if (c == null) return NotFound(); if (!Mine(c)) return Forbid();
        if (!Rules.IsClassDay(c.Start, c.End, c.Weekday, r.Date)) return BadRequest(Msg("That date is not a class day for this course."));
        if (r.Date.Date > Today) return BadRequest(Msg("Attendance cannot be taken for a future class."));
        var active = await Db.Enrollments.Where(e => e.CourseId == id && e.Status == "Active").Select(e => e.Id).ToListAsync();
        if (r.Marks.Any(m => !active.Contains(m.EnrollmentId))) return BadRequest(Msg("A mark refers to a student who is not actively enrolled in this course."));
        foreach (var m in r.Marks) { var ex = await Db.Marks.FirstOrDefaultAsync(x => x.EnrollmentId == m.EnrollmentId && x.Date == r.Date.Date); if (ex != null) ex.Present = m.Present; else Db.Marks.Add(new AttendanceMark { EnrollmentId = m.EnrollmentId, Date = r.Date.Date, Present = m.Present }); }
        await Db.SaveChangesAsync(); return Ok(new { saved = r.Marks.Count });
    }

    [HttpGet("students")]
    public async Task<IActionResult> Students()
    {
        var all = await Db.Students.ToListAsync(); var ens = await Db.Enrollments.Where(e => e.Status == "Active").ToListAsync();
        return Ok(all.OrderBy(s => s.Name).Select(s => new { s.Id, s.Name, s.Phone, s.Email, Courses = ens.Count(e => e.StudentId == s.Id) }));
    }

    [Authorize(Roles = "Admin"), HttpPost("students")]
    public async Task<IActionResult> AddStudent(StudentRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Name) || string.IsNullOrWhiteSpace(r.Email) || !r.Email.Contains('@')) return BadRequest(Msg("Name and a valid email are required."));
        if (await Db.Students.AnyAsync(s => s.Email == r.Email.Trim().ToLower())) return Conflict(Msg("A student with this email already exists."));
        var s = new Student { Name = r.Name.Trim(), Phone = r.Phone ?? "", Email = r.Email.Trim().ToLower() }; Db.Students.Add(s); await Db.SaveChangesAsync(); return Ok(s);
    }

    [Authorize(Roles = "Admin"), HttpPost("enrollments")]
    public async Task<IActionResult> Enroll(EnrollRequest r)
    {
        var c = await Db.Courses.FindAsync(r.CourseId); var s = await Db.Students.FindAsync(r.StudentId); if (c == null || s == null) return BadRequest(Msg("Unknown course or student."));
        if (Today > c.End.Date) return BadRequest(Msg("This course has already finished."));
        if (await Db.Enrollments.AnyAsync(e => e.CourseId == c.Id && e.StudentId == s.Id && e.Status == "Active")) return Conflict(Msg("The student is already enrolled in this course."));
        if (await Db.Enrollments.CountAsync(e => e.CourseId == c.Id && e.Status == "Active") >= c.Capacity) return BadRequest(Msg("The course is full."));
        var mine = await Db.Enrollments.Where(e => e.StudentId == s.Id && e.Status == "Active").Select(e => e.CourseId).ToListAsync();
        var clash = (await Db.Courses.Where(x => mine.Contains(x.Id)).ToListAsync()).FirstOrDefault(x => Rules.Clash(x, c)); if (clash != null) return BadRequest(Msg($"Schedule clash with {clash.Code} ({clash.Title})."));
        if (r.Payment is < 0 || r.Payment > c.Fee) return BadRequest(Msg("The first payment cannot be negative or above the course fee."));
        var e2 = new Enrollment { CourseId = c.Id, StudentId = s.Id, EnrolledOn = Today, Fee = c.Fee }; Db.Enrollments.Add(e2); await Db.SaveChangesAsync();
        if (r.Payment > 0) { Db.Payments.Add(new Payment { EnrollmentId = e2.Id, Amount = r.Payment.Value, Date = Today, Method = "Cash" }); await Db.SaveChangesAsync(); }
        return Ok(new { e2.Id, e2.Status, Fee = e2.Fee, Paid = r.Payment ?? 0 });
    }

    [Authorize(Roles = "Admin"), HttpPost("enrollments/{id:int}/payments")]
    public async Task<IActionResult> Pay(int id, PayRequest r)
    {
        var e = await Db.Enrollments.FindAsync(id); if (e == null) return NotFound(); if (e.Status != "Active") return BadRequest(Msg("Payments can only be added to active enrollments."));
        if (r.Amount <= 0) return BadRequest(Msg("The amount must be positive.")); var paid = await Paid(id); if (paid + r.Amount > e.Fee) return BadRequest(Msg($"That is more than the balance ({e.Fee - paid} EGP)."));
        Db.Payments.Add(new Payment { EnrollmentId = id, Amount = r.Amount, Date = Today, Method = r.Method ?? "Cash" }); await Db.SaveChangesAsync(); return Ok(new { Paid = paid + r.Amount, Balance = e.Fee - paid - r.Amount });
    }

    [Authorize(Roles = "Admin"), HttpPost("enrollments/{id:int}/withdraw")]
    public async Task<IActionResult> Withdraw(int id)
    {
        var e = await Db.Enrollments.FindAsync(id); if (e == null) return NotFound(); if (e.Status != "Active") return BadRequest(Msg("This enrollment is already withdrawn."));
        var c = (await Db.Courses.FindAsync(e.CourseId))!; var paid = await Paid(id); e.Refunded = Math.Round(paid * Rules.RefundRate(c.Start, Today), 2); e.Status = "Withdrawn"; await Db.SaveChangesAsync(); return Ok(new { e.Status, Paid = paid, e.Refunded });
    }

    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard()
    {
        var t = Today; var courses = (await Db.Courses.ToListAsync()).Where(Mine).ToList(); var ids = courses.Select(c => c.Id).ToList();
        var ens = await Db.Enrollments.Where(e => ids.Contains(e.CourseId) && e.Status == "Active").ToListAsync(); var running = courses.Where(c => Rules.Status(c.Start, c.End, t) == "Running").ToList();
        var pays = await Db.Payments.ToListAsync(); var unpaid = ens.Count(e => pays.Where(p => p.EnrollmentId == e.Id).Sum(p => p.Amount) < e.Fee);
        var marks = await Db.Marks.ToListAsync(); var low = 0; foreach (var e in ens) { var m = marks.Where(x => x.EnrollmentId == e.Id).ToList(); if (m.Count >= 3 && 100.0 * m.Count(x => x.Present) / m.Count < 70) low++; }
        var allEns = await Db.Enrollments.ToListAsync();
        return Ok(new { courses = courses.Count, running = running.Count, students = ens.Select(e => e.StudentId).Distinct().Count(), seatsFilled = running.Sum(c => ens.Count(e => e.CourseId == c.Id)), seatsTotal = running.Sum(c => c.Capacity), withBalance = User.IsInRole("Admin") ? (int?)unpaid : null, lowAttendance = low,
            collected = User.IsInRole("Admin") ? (decimal?)pays.Sum(p => p.Amount) - allEns.Sum(e => e.Refunded) : null,
            outstanding = User.IsInRole("Admin") ? (decimal?)ens.Sum(e => e.Fee - pays.Where(p => p.EnrollmentId == e.Id).Sum(p => p.Amount)) : null });
    }
}
