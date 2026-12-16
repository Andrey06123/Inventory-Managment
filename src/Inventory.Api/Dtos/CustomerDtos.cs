using System.ComponentModel.DataAnnotations;

namespace Inventory.Api.Dtos;

public record CustomerDto(int Id, string Name, string Email, DateTime CreatedAt, int OrderCount);

public class CreateCustomerRequest
{
    [Required, StringLength(200, MinimumLength = 2)]
    public string Name { get; set; } = string.Empty;

    [Required, EmailAddress, StringLength(200)]
    public string Email { get; set; } = string.Empty;
}
