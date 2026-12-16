using System.ComponentModel.DataAnnotations;

namespace Inventory.Api.Dtos;

public record ProductDto(
    int Id,
    string Name,
    string Sku,
    string Category,
    decimal Price,
    int StockQuantity,
    int LowStockThreshold,
    bool IsLowStock);

public class ProductRequest
{
    [Required, StringLength(200, MinimumLength = 2)]
    public string Name { get; set; } = string.Empty;

    [Required, StringLength(50, MinimumLength = 2)]
    public string Sku { get; set; } = string.Empty;

    [Required, StringLength(100, MinimumLength = 2)]
    public string Category { get; set; } = string.Empty;

    [Range(0.01, 1_000_000)]
    public decimal Price { get; set; }

    [Range(0, 1_000_000)]
    public int StockQuantity { get; set; }

    [Range(0, 1_000_000)]
    public int LowStockThreshold { get; set; }
}

public class ProductQuery
{
    public string? Search { get; set; }
    public string? Category { get; set; }
    public bool LowStock { get; set; }
}
