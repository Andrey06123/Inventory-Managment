using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Services;

public class DashboardService(AppDbContext db)
{
    public async Task<DashboardDto> GetAsync(CancellationToken ct = default)
    {
        // Days and months are counted in UTC.
        var now = DateTime.UtcNow;
        var todayStart = now.Date;
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);

        var totalProducts = await db.Products.CountAsync(ct);
        var lowStockCount = await db.Products.CountAsync(p => p.StockQuantity <= p.LowStockThreshold, ct);
        var ordersToday = await db.Orders.CountAsync(o => o.CreatedAt >= todayStart, ct);
        var pendingOrders = await db.Orders.CountAsync(o => o.Status == OrderStatus.Pending, ct);

        // Only money we actually received: paid or shipped orders.
        var revenue = await db.Orders
            .Where(o => o.CreatedAt >= monthStart
                        && (o.Status == OrderStatus.Paid || o.Status == OrderStatus.Shipped))
            .SumAsync(o => o.Total, ct);

        var lowStock = await db.Products
            .AsNoTracking()
            .Where(p => p.StockQuantity <= p.LowStockThreshold)
            .OrderBy(p => p.StockQuantity)
            .Take(5)
            .ToListAsync(ct);

        var recentOrders = await db.Orders
            .AsNoTracking()
            .Include(o => o.Customer)
            .Include(o => o.Lines)
            .OrderByDescending(o => o.CreatedAt)
            .Take(5)
            .ToListAsync(ct);

        return new DashboardDto(
            totalProducts,
            lowStockCount,
            ordersToday,
            revenue,
            pendingOrders,
            lowStock.Select(p => p.ToDto()).ToList(),
            recentOrders.Select(o => o.ToDto()).ToList());
    }
}
