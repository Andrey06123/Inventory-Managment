using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Errors;
using Inventory.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Services;

public class ProductService(AppDbContext db)
{
    public async Task<List<ProductDto>> ListAsync(ProductQuery query, CancellationToken ct = default)
    {
        var products = db.Products.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            products = products.Where(p => p.Name.ToLower().Contains(term) || p.Sku.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(query.Category))
            products = products.Where(p => p.Category == query.Category);

        if (query.LowStock)
            products = products.Where(p => p.StockQuantity <= p.LowStockThreshold);

        var list = await products.OrderBy(p => p.Name).ToListAsync(ct);
        return list.Select(p => p.ToDto()).ToList();
    }

    public Task<List<string>> GetCategoriesAsync(CancellationToken ct = default) =>
        db.Products.Select(p => p.Category).Distinct().OrderBy(c => c).ToListAsync(ct);

    public async Task<ProductDto> GetAsync(int id, CancellationToken ct = default)
    {
        var product = await db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new NotFoundException($"Product {id} was not found.");
        return product.ToDto();
    }

    public async Task<ProductDto> CreateAsync(ProductRequest request, CancellationToken ct = default)
    {
        var sku = NormalizeSku(request.Sku);
        await EnsureSkuIsFreeAsync(sku, null, ct);

        var product = new Product();
        Apply(product, request, sku);
        db.Products.Add(product);
        await db.SaveChangesAsync(ct);

        return product.ToDto();
    }

    public async Task<ProductDto> UpdateAsync(int id, ProductRequest request, CancellationToken ct = default)
    {
        var product = await db.Products.FindAsync([id], ct)
            ?? throw new NotFoundException($"Product {id} was not found.");

        var sku = NormalizeSku(request.Sku);
        await EnsureSkuIsFreeAsync(sku, id, ct);

        Apply(product, request, sku);
        await db.SaveChangesAsync(ct);

        return product.ToDto();
    }

    public async Task DeleteAsync(int id, CancellationToken ct = default)
    {
        var product = await db.Products.FindAsync([id], ct)
            ?? throw new NotFoundException($"Product {id} was not found.");

        if (await db.OrderLines.AnyAsync(l => l.ProductId == id, ct))
            throw new ConflictException("product_in_use",
                $"'{product.Name}' is used in existing orders and cannot be deleted.");

        db.Products.Remove(product);
        await db.SaveChangesAsync(ct);
    }

    private async Task EnsureSkuIsFreeAsync(string sku, int? exceptId, CancellationToken ct)
    {
        var taken = await db.Products.AnyAsync(p => p.Sku == sku && p.Id != exceptId, ct);
        if (taken)
            throw new ConflictException("duplicate_sku", $"A product with SKU '{sku}' already exists.");
    }

    private static string NormalizeSku(string sku) => sku.Trim().ToUpperInvariant();

    private static void Apply(Product product, ProductRequest request, string sku)
    {
        product.Name = request.Name.Trim();
        product.Sku = sku;
        product.Category = request.Category.Trim();
        product.Price = request.Price;
        product.StockQuantity = request.StockQuantity;
        product.LowStockThreshold = request.LowStockThreshold;
    }
}
