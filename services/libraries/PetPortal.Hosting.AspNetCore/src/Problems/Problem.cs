using Microsoft.AspNetCore.Mvc;

namespace PetPortal.Hosting.AspNetCore.Problems;

public static class Problem
{
    public const string CodeKey = "code";
    public const string ErrorsKey = "errors";

    public static ProblemDetails Of(int status, string detail) => new() { Status = status, Detail = detail };

    public static ProblemDetails Invalid(IReadOnlyDictionary<string, string[]> errors)
    {
        ArgumentNullException.ThrowIfNull(errors);
        var fields = errors.SelectMany(pair => pair.Value.Select(message => new FieldError(pair.Key, message))).ToList();
        var problem = Of(StatusCodes.Status400BadRequest, fields.FirstOrDefault()?.Message ?? "The request is not valid.");
        problem.Extensions[ErrorsKey] = fields;
        return problem;
    }

    public static string CodeFor(int status) => status switch
    {
        StatusCodes.Status400BadRequest => "VALIDATION_ERROR",
        StatusCodes.Status401Unauthorized => "UNAUTHORIZED",
        StatusCodes.Status403Forbidden => "FORBIDDEN",
        StatusCodes.Status404NotFound => "NOT_FOUND",
        StatusCodes.Status405MethodNotAllowed => "METHOD_NOT_ALLOWED",
        StatusCodes.Status409Conflict => "CONFLICT",
        StatusCodes.Status413PayloadTooLarge => "PAYLOAD_TOO_LARGE",
        StatusCodes.Status415UnsupportedMediaType => "UNSUPPORTED_MEDIA_TYPE",
        StatusCodes.Status422UnprocessableEntity => "UNPROCESSABLE",
        StatusCodes.Status429TooManyRequests => "RATE_LIMITED",
        StatusCodes.Status500InternalServerError => "INTERNAL_ERROR",
        StatusCodes.Status502BadGateway => "UPSTREAM_ERROR",
        StatusCodes.Status503ServiceUnavailable => "SERVICE_UNAVAILABLE",
        _ => "ERROR",
    };
}
