using System.ComponentModel.DataAnnotations;
using Inventory.Api.Models;

namespace Inventory.Api.Dtos;

public record OrderLineDto(int ProductId, string ProductName, decimal UnitPrice, int Quantity, decimal LineTotal);

public record OrderDto(
    int Id,
    int CustomerId,
    string CustomerName,
    OrderStatus Status,
    DateTime CreatedAt,
    decimal Total,
    List<OrderLineDto> Lines);

public class CreateOrderRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Please choose a customer.")]
    public int CustomerId { get; set; }

    [Required, MinLength(1, ErrorMessage = "An order needs at least one product line.")]
    public List<OrderLineRequest> Lines { get; set; } = new();
}

public class OrderLineRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Please choose a product.")]
    public int ProductId { get; set; }

    [Range(1, 10_000, ErrorMessage = "Quantity must be between 1 and 10000.")]
    public int Quantity { get; set; }
}

public class UpdateOrderStatusRequest
{
    [Required]
    public OrderStatus? Status { get; set; }
}
