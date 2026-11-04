using System.Collections.Concurrent;

namespace Billing.Domain.Clinics;

public static class ClinicTimeZone
{
    public const int MaxIdLength = 64;

    private static readonly ConcurrentDictionary<string, TimeZoneInfo?> Zones = new(StringComparer.Ordinal);

    public static string? Normalize(string? timezoneId)
    {
        var trimmed = timezoneId?.Trim();
        return Find(trimmed) is null ? null : trimmed;
    }

    public static TimeZoneInfo Resolve(string? timezoneId) => Find(timezoneId) ?? TimeZoneInfo.Utc;

    public static DateOnly LocalDate(DateTimeOffset moment, string? timezoneId) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(moment, Resolve(timezoneId)).DateTime);

    public static DateTimeOffset StartOfDay(DateOnly day, string? timezoneId)
    {
        var zone = Resolve(timezoneId);
        var localStart = day.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        while (zone.IsInvalidTime(localStart))
        {
            localStart = localStart.AddMinutes(30);
        }

        return new DateTimeOffset(TimeZoneInfo.ConvertTimeToUtc(localStart, zone), TimeSpan.Zero);
    }

    private static TimeZoneInfo? Find(string? timezoneId)
    {
        if (string.IsNullOrWhiteSpace(timezoneId))
        {
            return null;
        }

        return Zones.GetOrAdd(timezoneId, static id =>
            TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone) ? zone : null);
    }
}
