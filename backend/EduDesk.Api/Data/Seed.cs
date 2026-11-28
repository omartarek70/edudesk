using Microsoft.EntityFrameworkCore;
using EduDesk.Api.Models;
using EduDesk.Api.Services;
namespace EduDesk.Api.Data;
public static class Seed
{
    public static async Task RunAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync()) return;
        var pw = PasswordService.Hash("Demo@12345"); var T = DateTime.UtcNow.Date; var rnd = new Random(9);
        db.Users.AddRange(new User { Email = "admin@edudesk.demo", FullName = "Mona Gaber", Role = "Admin", PasswordHash = pw }, new User { Email = "instructor@edudesk.demo", FullName = "Karim Adel", Role = "Instructor", PasswordHash = pw }, new User { Email = "instructor2@edudesk.demo", FullName = "Dina Farouk", Role = "Instructor", PasswordHash = pw });
        await db.SaveChangesAsync();
        // code, title, fee, capacity, start offset, length weeks, weekday, time, minutes, instructor (2 or 3)
        (string c, string t, decimal f, int cap, int s, int w, int wd, string tm, int min, int ins)[] cs = [
            ("ENG-B1", "English B1 Conversation", 2400, 12, -30, 12, 0, "18:00", 120, 3), ("PY-101", "Python for Beginners", 3200, 10, -21, 8, 2, "19:00", 120, 2), ("EXC-201", "Excel for Accountants", 1800, 14, -14, 6, 4, "17:00", 90, 3),
            ("DS-301", "Data Analysis with SQL", 3600, 8, -7, 8, 3, "19:30", 120, 2), ("MATH-9", "Grade 9 Math Revision", 1500, 15, 2, 6, 1, "16:00", 90, 3), ("UX-110", "UX Design Basics", 2800, 10, 9, 6, 5, "18:00", 120, 2),
            ("ENG-A2", "English A2 Foundations", 2200, 12, -80, 8, 3, "17:30", 90, 3), ("WEB-210", "Web Development Bootcamp", 5200, 10, 16, 10, 6, "19:00", 150, 2)];
        foreach (var c in cs) db.Courses.Add(new Course { Code = c.c, Title = c.t, Fee = c.f, Capacity = c.cap, Start = T.AddDays(c.s), End = T.AddDays(c.s + c.w * 7 - 1), Weekday = c.wd, StartTime = c.tm, DurationMin = c.min, InstructorId = c.ins });
        string[] n = ["Ali Hassan", "Farida Nabil", "Mazen Sherif", "Jana Wael", "Hamza Ayman", "Lina Osama", "Seif Mamdouh", "Aya Tamer", "Bassel Yehia", "Nada Ragab", "Zeina Kamal", "Adham Rashad", "Malak Ezzat", "Ibrahim Saad", "Rahma Lotfy", "Yassin Fekry"];
        for (int i = 0; i < n.Length; i++) db.Students.Add(new Student { Name = n[i], Phone = $"+20 11{i % 4} 70{i} 1{i}{i}0", Email = $"{n[i].Split(' ')[0].ToLower()}{i}@example.com" });
        await db.SaveChangesAsync();
        var courses = await db.Courses.ToListAsync(); var students = await db.Students.ToListAsync();
        int[][] roster = [[0, 1, 2, 3, 4, 5, 6, 7], [2, 3, 8, 9, 10, 11, 12, 13, 14, 15], [0, 4, 6, 9, 11, 13], [1, 5, 8, 10, 12, 14], [3, 7, 15], [1, 2, 9], [0, 2, 4, 5, 6, 8, 10, 11, 12, 13, 14, 15], [3]];
        for (int ci = 0; ci < courses.Count; ci++)
            foreach (var si in roster[ci])
            {
                var c = courses[ci]; var e = new Enrollment { CourseId = c.Id, StudentId = students[si].Id, EnrolledOn = c.Start.AddDays(-rnd.Next(2, 12)), Fee = c.Fee }; db.Enrollments.Add(e); await db.SaveChangesAsync();
                var mode = rnd.Next(10); var paid = mode < 5 ? c.Fee : mode < 8 ? Math.Round(c.Fee / 2) : 0m;
                if (si == 4 && ci == 0) paid = 0;
                if (paid > 0) db.Payments.Add(new Payment { EnrollmentId = e.Id, Amount = paid, Date = e.EnrolledOn.AddDays(1), Method = rnd.Next(2) == 0 ? "Cash" : "Card" });
                foreach (var d in Rules.ClassDays(c, T.AddDays(-1))) db.Marks.Add(new AttendanceMark { EnrollmentId = e.Id, Date = d, Present = (si == 6 || si == 4 ? rnd.Next(10) < 5 : rnd.Next(10) < 9) });
            }
        var w = db.Enrollments.First(x => x.CourseId == courses[1].Id && x.StudentId == students[15].Id); w.Status = "Withdrawn"; w.Refunded = 0;
        await db.SaveChangesAsync();
    }
}
