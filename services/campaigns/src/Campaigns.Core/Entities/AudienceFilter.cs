using PetPortal.Primitives;
namespace Campaigns.Core.Entities;

public sealed record AudienceFilter
{
    public const int MaxNoVisitForMonths = 120;

    public const int MaxChosenOwners = 500;

    public static readonly IReadOnlyList<string> KnownSpecies = ["dog", "cat", "rabbit", "bird", "reptile", "other"];

    public static AudienceFilter Everyone { get; } = new();

    public IReadOnlyList<string>? Species { get; init; }

    public bool? VaccinationDue { get; init; }

    public int? NoVisitForMonths { get; init; }

    public bool? UpcomingAppointment { get; init; }

    public IReadOnlyList<Guid>? OwnerUserIds { get; init; }

    public AudienceFilter Normalized()
    {
        var errors = new Dictionary<string, string[]>();
        IReadOnlyList<string>? species = null;
        if (Species is { } given)
        {
            var unknown = given.Where(name => !KnownSpecies.Contains(name, StringComparer.Ordinal)).ToList();
            if (unknown.Count > 0)
            {
                errors["audience.species"] = [$"Unknown species: {string.Join(", ", unknown)}. Use {string.Join(", ", KnownSpecies)}."];
            }

            species = given.Count == 0 ? null : KnownSpecies.Where(name => given.Contains(name, StringComparer.Ordinal)).ToList();
        }

        if (NoVisitForMonths is < 1 or > MaxNoVisitForMonths)
        {
            errors["audience.noVisitForMonths"] = [$"Use a number of months from 1 to {MaxNoVisitForMonths}."];
        }

        if (OwnerUserIds is { Count: > MaxChosenOwners })
        {
            errors["audience.ownerUserIds"] = [$"Choose at most {MaxChosenOwners} pet owners."];
        }

        if (errors.Count > 0)
        {
            throw new DomainValidationException(errors);
        }

        var chosen = OwnerUserIds is { Count: > 0 } ? OwnerUserIds.Distinct().Order().ToList() : null;
        return this with { Species = species, OwnerUserIds = chosen };
    }

    public bool SameAs(AudienceFilter? other) =>
        other is not null
        && (Species ?? []).SequenceEqual(other.Species ?? [], StringComparer.Ordinal)
        && VaccinationDue == other.VaccinationDue
        && NoVisitForMonths == other.NoVisitForMonths
        && UpcomingAppointment == other.UpcomingAppointment
        && (OwnerUserIds ?? []).SequenceEqual(other.OwnerUserIds ?? []);
}
