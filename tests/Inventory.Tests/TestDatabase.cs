using Inventory.Api.Data;
using Inventory.Api.Models;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Tests;

// SQLite in-memory database that lives as long as the connection is open.
// Unlike the EF InMemory provider it supports real transactions and constraints.
public sealed class TestDatabase : IDisposable
{
    private readonly SqliteConnection _connection;

    public TestDatabase()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        using var db = CreateContext();
        db.Database.EnsureCreated();
    }

    public AppDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);

    public async Task<Customer> AddCustomerAsync(string name = "Test Customer")
    {
        await using var db = CreateContext();
        var customer = new Customer { Name = name, Email = $"{Guid.NewGuid():N}@example.com" };
        db.Customers.Add(customer);
        await db.SaveChangesAsync();
        return customer;
    }

    public async Task<Product> AddProductAsync(string name, int stock, decimal price = 10m)
    {
        await using var db = CreateContext();
        var product = new Product
        {
            Name = name,
            Sku = $"SKU-{Guid.NewGuid():N}"[..12],
            Category = "Test",
            Price = price,
            StockQuantity = stock,
            LowStockThreshold = 1
        };
        db.Products.Add(product);
        await db.SaveChangesAsync();
        return product;
    }

    public async Task<int> GetStockAsync(int productId)
    {
        await using var db = CreateContext();
        return (await db.Products.AsNoTracking().FirstAsync(p => p.Id == productId)).StockQuantity;
    }

    public void Dispose() => _connection.Dispose();
}
