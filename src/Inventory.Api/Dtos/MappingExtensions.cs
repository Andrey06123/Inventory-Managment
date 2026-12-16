using Inventory.Api.Models;

namespace Inventory.Api.Dtos;

public static class MappingExtensions
{
    public static ProductDto ToDto(this Product p) => new(
        p.Id, p.Name, p.Sku, p.Category, p.Price, p.StockQuantity, p.LowStockThreshold,
        p.StockQuantity <= p.LowStockThreshold);

    public static OrderDto ToDto(this Order o) => new(
        o.Id,
        o.CustomerId,
        o.Customer?.Name ?? string.Empty,
        o.Status,
        o.CreatedAt,
        o.Total,
        o.Lines
            .Select(l => new OrderLineDto(l.ProductId, l.ProductName, l.UnitPrice, l.Quantity, l.LineTotal))
            .ToList());
}
