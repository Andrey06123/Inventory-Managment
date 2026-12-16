namespace Inventory.Api.Dtos;

public record DashboardDto(
    int TotalProducts,
    int LowStockCount,
    int OrdersToday,
    decimal RevenueThisMonth,
    int PendingOrders,
    List<ProductDto> LowStockProducts,
    List<OrderDto> RecentOrders);
