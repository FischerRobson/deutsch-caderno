package br.com.deutsch.dto.admin;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record InviteInput(@NotBlank @Email(message = "email inválido") @Size(max = 254) String email) {
}
