using Inventory.Api.Dtos;
using Inventory.Api.Errors;
using Inventory.Api.Models;
using Inventory.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Tests;

public class OrderServiceTests : IDisposable
{
    private readonly TestDatabase _database = new();

    public void Dispose() => _database.Dispose();

    // Each call gets its own DbContext, like a separate HTTP request would.
    private OrderService NewService() => new(_database.CreateContext());

    private static CreateOrderRequest Order(int customerId, params (int ProductId, int Quantity)[] lines) => new()
    {
        CustomerId = customerId,
        Lines = lines.Select(l => new OrderLineRequest { ProductId = l.ProductId, Quantity = l.Quantity }).ToList()
    };

    [Fact]
    public async Task CreateOrder_NotEnoughStock_ThrowsWithProductName_AndChangesNothing()
    {
        var customer = await _database.AddCustomerAsync();
        var mouse = await _database.AddProductAsync("Mouse", stock: 10);
        var monitor = await _database.AddProductAsync("Monitor", stock: 2);

        var ex = await Assert.ThrowsAsync<InsufficientStockException>(() =>
            NewService().CreateAsync(Order(customer.Id, (mouse.Id, 1), (monitor.Id, 3))));

        Assert.Contains("Monitor", ex.Message);
        Assert.Equal(10, await _database.GetStockAsync(mouse.Id));
        Assert.Equal(2, await _database.GetStockAsync(monitor.Id));

        await using var db = _database.CreateContext();
        Assert.Equal(0, await db.Orders.CountAsync());
    }

    [Fact]
    public async Task CreateOrder_ReducesStock()
    {
        var customer = await _database.AddCustomerAsync();
        var mouse = await _database.AddProductAsync("Mouse", stock: 10, price: 25m);
        var cable = await _database.AddProductAsync("Cable", stock: 5, price: 4m);

        var order = await NewService().CreateAsync(Order(customer.Id, (mouse.Id, 3), (cable.Id, 5)));

        Assert.Equal(OrderStatus.Pending, order.Status);
        Assert.Equal(95m, order.Total);
        Assert.Equal(7, await _database.GetStockAsync(mouse.Id));
        Assert.Equal(0, await _database.GetStockAsync(cable.Id));
    }

    [Fact]
    public async Task CancelOrder_RestoresStock()
    {
        var customer = await _database.AddCustomerAsync();
        var mouse = await _database.AddProductAsync("Mouse", stock: 10);
        var order = await NewService().CreateAsync(Order(customer.Id, (mouse.Id, 4)));
        Assert.Equal(6, await _database.GetStockAsync(mouse.Id));

        var cancelled = await NewService().UpdateStatusAsync(order.Id, OrderStatus.Cancelled);

        Assert.Equal(OrderStatus.Cancelled, cancelled.Status);
        Assert.Equal(10, await _database.GetStockAsync(mouse.Id));
    }

    [Fact]
    public async Task ShippedOrder_CannotBeCancelled()
    {
        var customer = await _database.AddCustomerAsync();
        var mouse = await _database.AddProductAsync("Mouse", stock: 10);
        var order = await NewService().CreateAsync(Order(customer.Id, (mouse.Id, 2)));
        await NewService().UpdateStatusAsync(order.Id, OrderStatus.Paid);
        await NewService().UpdateStatusAsync(order.Id, OrderStatus.Shipped);

        var ex = await Assert.ThrowsAsync<ConflictException>(() =>
            NewService().UpdateStatusAsync(order.Id, OrderStatus.Cancelled));

        Assert.Equal("invalid_status_change", ex.Code);
        Assert.Equal(OrderStatus.Shipped, (await NewService().GetAsync(order.Id)).Status);
        Assert.Equal(8, await _database.GetStockAsync(mouse.Id));
    }

    [Fact]
    public async Task ChangingProductPrice_DoesNotChangeExistingOrder()
    {
        var customer = await _database.AddCustomerAsync();
        var mouse = await _database.AddProductAsync("Mouse", stock: 10, price: 20m);
        var order = await NewService().CreateAsync(Order(customer.Id, (mouse.Id, 2)));

        await using (var db = _database.CreateContext())
        {
            var product = await db.Products.FirstAsync(p => p.Id == mouse.Id);
            product.Price = 99m;
            await db.SaveChangesAsync();
        }

        var saved = await NewService().GetAsync(order.Id);
        Assert.Equal(20m, saved.Lines.Single().UnitPrice);
        Assert.Equal(40m, saved.Total);
    }

    [Fact]
    public async Task SameProductOnTwoLines_IsCheckedAsOneQuantity()
    {
        var customer = await _database.AddCustomerAsync();
        var mouse = await _database.AddProductAsync("Mouse", stock: 5);

        await Assert.ThrowsAsync<InsufficientStockException>(() =>
            NewService().CreateAsync(Order(customer.Id, (mouse.Id, 3), (mouse.Id, 3))));

        Assert.Equal(5, await _database.GetStockAsync(mouse.Id));
    }
}
