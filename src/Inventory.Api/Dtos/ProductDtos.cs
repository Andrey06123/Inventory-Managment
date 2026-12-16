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
    [Required(ErrorMessage = "Name is required.")]
    [StringLength(200, MinimumLength = 2, ErrorMessage = "Name must be 2 to 200 characters.")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "SKU is required.")]
    [StringLength(50, MinimumLength = 2, ErrorMessage = "SKU must be 2 to 50 characters.")]
    public string Sku { get; set; } = string.Empty;

    [Required(ErrorMessage = "Category is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Category must be 2 to 100 characters.")]
    public string Category { get; set; } = string.Empty;

    [Range(0.01, 1_000_000, ErrorMessage = "Price must be greater than zero.")]
    public decimal Price { get; set; }

    [Range(0, 1_000_000, ErrorMessage = "Stock cannot be negative.")]
    public int StockQuantity { get; set; }

    [Range(0, 1_000_000, ErrorMessage = "Threshold cannot be negative.")]
    public int LowStockThreshold { get; set; }
}

public class ProductQuery
{
    public string? Search { get; set; }
    public string? Category { get; set; }
    public bool LowStock { get; set; }
}
