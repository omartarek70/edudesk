namespace EduDesk.Api.Models;
public class User { public int Id { get; set; } public string Email { get; set; } = ""; public string FullName { get; set; } = ""; public string Role { get; set; } = "Instructor"; public string PasswordHash { get; set; } = ""; }
public class Course
{
    public int Id { get; set; } public string Code { get; set; } = ""; public string Title { get; set; } = ""; public decimal Fee { get; set; } public int Capacity { get; set; }
    public DateTime Start { get; set; } public DateTime End { get; set; } public int Weekday { get; set; } public string StartTime { get; set; } = "18:00"; public int DurationMin { get; set; } = 120; public int InstructorId { get; set; }
}
public class Student { public int Id { get; set; } public string Name { get; set; } = ""; public string Phone { get; set; } = ""; public string Email { get; set; } = ""; }
public class Enrollment { public int Id { get; set; } public int CourseId { get; set; } public int StudentId { get; set; } public string Status { get; set; } = "Active"; public DateTime EnrolledOn { get; set; } public decimal Fee { get; set; } public decimal Refunded { get; set; } }
public class Payment { public int Id { get; set; } public int EnrollmentId { get; set; } public decimal Amount { get; set; } public DateTime Date { get; set; } public string Method { get; set; } = "Cash"; }
public class AttendanceMark { public int Id { get; set; } public int EnrollmentId { get; set; } public DateTime Date { get; set; } public bool Present { get; set; } }
