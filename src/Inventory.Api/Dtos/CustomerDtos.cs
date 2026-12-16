using System.ComponentModel.DataAnnotations;

namespace Inventory.Api.Dtos;

public record CustomerDto(int Id, string Name, string Email, DateTime CreatedAt, int OrderCount);

public class CreateCustomerRequest
{
    [Required(ErrorMessage = "Name is required.")]
    [StringLength(200, MinimumLength = 2, ErrorMessage = "Name must be 2 to 200 characters.")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "Please enter a valid email address.")]
    [StringLength(200)]
    public string Email { get; set; } = string.Empty;
}
