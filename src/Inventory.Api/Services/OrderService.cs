using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Errors;
using Inventory.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Services;

public class OrderService(AppDbContext db)
{
    private static readonly Dictionary<OrderStatus, OrderStatus[]> AllowedTransitions = new()
    {
        [OrderStatus.Pending] = [OrderStatus.Paid, OrderStatus.Cancelled],
        [OrderStatus.Paid] = [OrderStatus.Shipped, OrderStatus.Cancelled],
        [OrderStatus.Shipped] = [],
        [OrderStatus.Cancelled] = []
    };

    public async Task<List<OrderDto>> ListAsync(OrderStatus? status, CancellationToken ct = default)
    {
        IQueryable<Order> query = db.Orders
            .AsNoTracking()
            .Include(o => o.Customer)
            .Include(o => o.Lines);

        if (status is not null)
            query = query.Where(o => o.Status == status);

        var orders = await query.OrderByDescending(o => o.CreatedAt).ToListAsync(ct);
        return orders.Select(o => o.ToDto()).ToList();
    }

    public async Task<OrderDto> GetAsync(int id, CancellationToken ct = default)
    {
        var order = await db.Orders
            .AsNoTracking()
            .Include(o => o.Customer)
            .Include(o => o.Lines)
            .FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new NotFoundException($"Order {id} was not found.");

        return order.ToDto();
    }

    public async Task<OrderDto> CreateAsync(CreateOrderRequest request, CancellationToken ct = default)
    {
        if (request.Lines.Count == 0)
            throw new BadRequestException("An order needs at least one product line.");

        var customer = await db.Customers.FindAsync([request.CustomerId], ct)
            ?? throw new NotFoundException($"Customer {request.CustomerId} was not found.");

        // The same product can be added on two lines in the form, so merge them.
        var requested = request.Lines
            .GroupBy(l => l.ProductId)
            .Select(g => (ProductId: g.Key, Quantity: g.Sum(l => l.Quantity)))
            .ToList();

        var ids = requested.Select(r => r.ProductId).ToList();
        var products = await db.Products
            .Where(p => ids.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, ct);

        foreach (var (productId, quantity) in requested)
        {
            if (!products.TryGetValue(productId, out var product))
                throw new NotFoundException($"Product {productId} was not found.");

            if (product.StockQuantity < quantity)
                throw new InsufficientStockException(product.Name, quantity, product.StockQuantity);
        }

        var order = new Order
        {
            Customer = customer,
            Status = OrderStatus.Pending,
            CreatedAt = DateTime.UtcNow
        };

        foreach (var (productId, quantity) in requested)
        {
            var product = products[productId];
            product.StockQuantity -= quantity;

            order.Lines.Add(new OrderLine
            {
                Product = product,
                ProductName = product.Name,
                UnitPrice = product.Price,
                Quantity = quantity
            });
        }

        order.Total = order.Lines.Sum(l => l.LineTotal);
        db.Orders.Add(order);

        await SaveInTransactionAsync(ct);
        return order.ToDto();
    }

    public async Task<OrderDto> UpdateStatusAsync(int id, OrderStatus newStatus, CancellationToken ct = default)
    {
        var order = await db.Orders
            .Include(o => o.Customer)
            .Include(o => o.Lines).ThenInclude(l => l.Product)
            .FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new NotFoundException($"Order {id} was not found.");

        if (order.Status == OrderStatus.Shipped && newStatus == OrderStatus.Cancelled)
            throw new ConflictException("invalid_status_change", "A shipped order cannot be cancelled.");

        if (!AllowedTransitions[order.Status].Contains(newStatus))
            throw new ConflictException("invalid_status_change",
                $"Cannot change order status from {order.Status} to {newStatus}.");

        if (newStatus == OrderStatus.Cancelled)
        {
            foreach (var line in order.Lines)
                line.Product!.StockQuantity += line.Quantity;
        }

        order.Status = newStatus;

        await SaveInTransactionAsync(ct);
        return order.ToDto();
    }

    // Order rows and stock changes are written together: either everything is saved or nothing.
    // If another request changed one of the products since we loaded it, the row version check
    // fails, the transaction is rolled back and the caller gets a 409.
    private async Task SaveInTransactionAsync(CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        try
        {
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            var names = ex.Entries
                .Select(e => e.Entity)
                .OfType<Product>()
                .Select(p => $"'{p.Name}'");

            throw new ConflictException("concurrency_conflict",
                $"Stock for {string.Join(", ", names)} was changed by another order at the same time. " +
                "Please refresh and try again.");
        }
    }
}
