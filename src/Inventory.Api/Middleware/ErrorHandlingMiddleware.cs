using Inventory.Api.Errors;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Middleware;

public class ErrorHandlingMiddleware(RequestDelegate next, ILogger<ErrorHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (AppException ex)
        {
            await WriteAsync(context, new ErrorResponse(ex.StatusCode, ex.Code, ex.Message));
        }
        catch (DbUpdateConcurrencyException)
        {
            await WriteAsync(context, new ErrorResponse(409, "concurrency_conflict",
                "The data was changed by another request. Please refresh and try again."));
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // Client went away, nothing to send.
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled error on {Method} {Path}", context.Request.Method, context.Request.Path);
            await WriteAsync(context, new ErrorResponse(500, "server_error", "Something went wrong on the server."));
        }
    }

    private static async Task WriteAsync(HttpContext context, ErrorResponse error)
    {
        if (context.Response.HasStarted)
            return;

        context.Response.Clear();
        context.Response.StatusCode = error.Status;
        await context.Response.WriteAsJsonAsync(error);
    }
}
