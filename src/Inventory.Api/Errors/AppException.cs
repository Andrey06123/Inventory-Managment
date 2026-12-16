namespace Inventory.Api.Errors;

// Base type for errors we expect and want to show to the client as-is.
public abstract class AppException(int statusCode, string code, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
    public string Code { get; } = code;
}

public class NotFoundException(string message)
    : AppException(StatusCodes.Status404NotFound, "not_found", message);

public class BadRequestException(string message)
    : AppException(StatusCodes.Status400BadRequest, "bad_request", message);

public class ConflictException(string code, string message)
    : AppException(StatusCodes.Status409Conflict, code, message);

public class InsufficientStockException(string productName, int requested, int available)
    : ConflictException("insufficient_stock",
        $"Not enough stock for '{productName}'. Requested {requested}, available {available}.");
