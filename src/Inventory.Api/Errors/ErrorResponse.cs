using Microsoft.AspNetCore.Mvc;

namespace Inventory.Api.Errors;

public record ErrorResponse(
    int Status,
    string Code,
    string Message,
    IDictionary<string, string[]>? Errors = null)
{
    // Used for [ApiController] model validation so it returns the same shape as other errors.
    public static IActionResult FromModelState(ActionContext context)
    {
        var errors = context.ModelState
            .Where(e => e.Value is { Errors.Count: > 0 })
            .ToDictionary(
                e => ToCamelCase(e.Key),
                e => e.Value!.Errors
                    .Select(x => string.IsNullOrEmpty(x.ErrorMessage) ? "Invalid value." : x.ErrorMessage)
                    .ToArray());

        var body = new ErrorResponse(400, "validation_failed", "One or more fields are invalid.", errors);
        return new BadRequestObjectResult(body);
    }

    // "Lines[0].Quantity" -> "lines[0].quantity"
    private static string ToCamelCase(string key) =>
        string.Join('.', key.Split('.')
            .Select(part => part.Length == 0 ? part : char.ToLowerInvariant(part[0]) + part[1..]));
}
