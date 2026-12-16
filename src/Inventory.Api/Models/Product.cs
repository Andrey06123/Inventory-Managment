namespace Inventory.Api.Models;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Sku { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int StockQuantity { get; set; }
    public int LowStockThreshold { get; set; }

    // Concurrency token. On PostgreSQL this is mapped to the system column xmin,
    // which changes every time the row is updated.
    public uint RowVersion { get; set; }
}
