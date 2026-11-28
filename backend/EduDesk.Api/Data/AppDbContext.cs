using Microsoft.EntityFrameworkCore;
using EduDesk.Api.Models;
namespace EduDesk.Api.Data;
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>(); public DbSet<Course> Courses => Set<Course>(); public DbSet<Student> Students => Set<Student>(); public DbSet<Enrollment> Enrollments => Set<Enrollment>(); public DbSet<Payment> Payments => Set<Payment>(); public DbSet<AttendanceMark> Marks => Set<AttendanceMark>();
    protected override void OnModelCreating(ModelBuilder b) { b.Entity<User>().HasIndex(u => u.Email).IsUnique(); b.Entity<Course>().HasIndex(c => c.Code).IsUnique(); b.Entity<Student>().HasIndex(s => s.Email).IsUnique(); b.Entity<AttendanceMark>().HasIndex(m => new { m.EnrollmentId, m.Date }).IsUnique(); }
}
