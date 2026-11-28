namespace EduDesk.Api.Services;
public static class Rules
{
    public static string Status(DateTime start, DateTime end, DateTime today) => today < start.Date ? "Upcoming" : today > end.Date ? "Finished" : "Running";
    public static bool IsClassDay(DateTime start, DateTime end, int weekday, DateTime d) => d.Date >= start.Date && d.Date <= end.Date && (int)d.DayOfWeek == weekday;
    public static int Minutes(string hhmm) { var p = hhmm.Split(':'); return int.Parse(p[0]) * 60 + int.Parse(p[1]); }
    // Two courses clash when they meet on the same weekday, their date ranges overlap and their time slots overlap.
    public static bool Clash(Models.Course a, Models.Course b) => a.Weekday == b.Weekday && a.Start.Date <= b.End.Date && b.Start.Date <= a.End.Date
        && Minutes(a.StartTime) < Minutes(b.StartTime) + b.DurationMin && Minutes(b.StartTime) < Minutes(a.StartTime) + a.DurationMin;
    // Withdrawal refund: all of it before the course starts, half in the first 14 days, nothing after.
    public static decimal RefundRate(DateTime start, DateTime today) => today < start.Date ? 1m : (today - start.Date).Days < 14 ? 0.5m : 0m;
    public static DateTime[] ClassDays(Models.Course c, DateTime upTo) { var l = new List<DateTime>(); for (var d = c.Start.Date; d <= c.End.Date && d <= upTo.Date; d = d.AddDays(1)) if ((int)d.DayOfWeek == c.Weekday) l.Add(d); return l.ToArray(); }
}
