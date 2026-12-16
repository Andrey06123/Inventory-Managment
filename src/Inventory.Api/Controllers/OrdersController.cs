using Inventory.Api.Dtos;
using Inventory.Api.Models;
using Inventory.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Inventory.Api.Controllers;

[ApiController]
[Route("api/orders")]
public class OrdersController(OrderService orders) : ControllerBase
{
    [HttpGet]
    public Task<List<OrderDto>> List([FromQuery] OrderStatus? status, CancellationToken ct) =>
        orders.ListAsync(status, ct);

    [HttpGet("{id:int}")]
    public Task<OrderDto> Get(int id, CancellationToken ct) => orders.GetAsync(id, ct);

    [HttpPost]
    public async Task<ActionResult<OrderDto>> Create(CreateOrderRequest request, CancellationToken ct)
    {
        var order = await orders.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = order.Id }, order);
    }

    [HttpPatch("{id:int}/status")]
    public Task<OrderDto> UpdateStatus(int id, UpdateOrderStatusRequest request, CancellationToken ct) =>
        orders.UpdateStatusAsync(id, request.Status!.Value, ct);
}
