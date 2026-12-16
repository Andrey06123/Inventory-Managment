using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Errors;
using Inventory.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Services;

public class CustomerService(AppDbContext db)
{
    public Task<List<CustomerDto>> ListAsync(CancellationToken ct = default) =>
        db.Customers
            .OrderBy(c => c.Name)
            .Select(c => new CustomerDto(c.Id, c.Name, c.Email, c.CreatedAt, c.Orders.Count))
            .ToListAsync(ct);

    public async Task<CustomerDto> CreateAsync(CreateCustomerRequest request, CancellationToken ct = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        if (await db.Customers.AnyAsync(c => c.Email == email, ct))
            throw new ConflictException("duplicate_email", $"A customer with email '{email}' already exists.");

        var customer = new Customer
        {
            Name = request.Name.Trim(),
            Email = email,
            CreatedAt = DateTime.UtcNow
        };

        db.Customers.Add(customer);
        await db.SaveChangesAsync(ct);

        return new CustomerDto(customer.Id, customer.Name, customer.Email, customer.CreatedAt, 0);
    }
}
