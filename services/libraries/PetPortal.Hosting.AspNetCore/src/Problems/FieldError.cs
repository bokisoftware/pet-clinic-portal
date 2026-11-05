namespace PetPortal.Hosting.AspNetCore.Problems;

public sealed record FieldError(string Path, string Message);
