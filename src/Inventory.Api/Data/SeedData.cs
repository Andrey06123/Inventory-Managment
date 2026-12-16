using Inventory.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Data;

public static class SeedData
{
    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        await db.Database.MigrateAsync();

        if (await db.Products.AnyAsync())
            return;

        var products = new List<Product>
        {
            P("Wireless Mouse", "EL-1001", "Electronics", 24.99m, 120, 20),
            P("Mechanical Keyboard", "EL-1002", "Electronics", 89.90m, 45, 10),
            P("27\" 4K Monitor", "EL-1003", "Electronics", 329.00m, 8, 10),
            P("USB-C Hub 7-in-1", "EL-1004", "Electronics", 39.50m, 64, 15),
            P("Noise Cancelling Headphones", "EL-1005", "Electronics", 199.00m, 4, 5),
            P("1080p Webcam", "EL-1006", "Electronics", 59.99m, 27, 8),
            P("A4 Copy Paper (500 sheets)", "OF-2001", "Office", 6.49m, 300, 50),
            P("Gel Pens (12 pack)", "OF-2002", "Office", 8.99m, 140, 30),
            P("Spiral Notebook A5", "OF-2003", "Office", 3.75m, 22, 25),
            P("Desk Organizer", "OF-2004", "Office", 18.00m, 35, 10),
            P("Ergonomic Office Chair", "FU-3001", "Furniture", 249.00m, 12, 5),
            P("Standing Desk Frame", "FU-3002", "Furniture", 399.00m, 2, 3),
            P("Monitor Arm", "FU-3003", "Furniture", 74.90m, 18, 6),
            P("Wi-Fi 6 Router", "NE-4001", "Networking", 129.00m, 15, 5),
            P("Cat6 Ethernet Cable 5m", "NE-4002", "Networking", 7.90m, 1, 20),
            P("8-Port Gigabit Switch", "NE-4003", "Networking", 34.99m, 40, 10)
        };

        var customers = new List<Customer>
        {
            C("Anna Novak", "anna.novak@example.com", 60),
            C("James Carter", "james.carter@example.com", 45),
            C("Maria Lopez", "maria.lopez@example.com", 30),
            C("Liam O'Brien", "liam.obrien@example.com", 20),
            C("Sofia Rossi", "sofia.rossi@example.com", 10)
        };

        var now = DateTime.UtcNow;
        var byName = products.ToDictionary(p => p.Name);

        var orders = new List<Order>
        {
            O(customers[0], OrderStatus.Shipped, now.AddDays(-40), (byName["Wi-Fi 6 Router"], 1), (byName["8-Port Gigabit Switch"], 1)),
            O(customers[0], OrderStatus.Shipped, now.AddDays(-9), (byName["Wireless Mouse"], 2), (byName["Mechanical Keyboard"], 1)),
            O(customers[1], OrderStatus.Paid, now.AddDays(-4), (byName["Ergonomic Office Chair"], 1), (byName["Monitor Arm"], 1)),
            O(customers[3], OrderStatus.Cancelled, now.AddDays(-2), (byName["Noise Cancelling Headphones"], 1)),
            O(customers[2], OrderStatus.Pending, now.AddHours(-3), (byName["A4 Copy Paper (500 sheets)"], 5), (byName["Gel Pens (12 pack)"], 2)),
            O(customers[4], OrderStatus.Paid, now.AddHours(-1), (byName["27\" 4K Monitor"], 2), (byName["USB-C Hub 7-in-1"], 1))
        };

        db.Products.AddRange(products);
        db.Customers.AddRange(customers);
        db.Orders.AddRange(orders);
        await db.SaveChangesAsync();
    }

    private static Product P(string name, string sku, string category, decimal price, int stock, int threshold) =>
        new()
        {
            Name = name,
            Sku = sku,
            Category = category,
            Price = price,
            StockQuantity = stock,
            LowStockThreshold = threshold
        };

    private static Customer C(string name, string email, int daysAgo) =>
        new() { Name = name, Email = email, CreatedAt = DateTime.UtcNow.AddDays(-daysAgo) };

    // Builds an order the same way OrderService does: price snapshot + stock reduction.
    private static Order O(Customer customer, OrderStatus status, DateTime createdAt, params (Product Product, int Qty)[] lines)
    {
        var order = new Order { Customer = customer, Status = status, CreatedAt = createdAt };

        foreach (var (product, qty) in lines)
        {
            order.Lines.Add(new OrderLine
            {
                Product = product,
                ProductName = product.Name,
                UnitPrice = product.Price,
                Quantity = qty
            });

            if (status != OrderStatus.Cancelled)
                product.StockQuantity -= qty;
        }

        order.Total = order.Lines.Sum(l => l.LineTotal);
        return order;
    }
}
