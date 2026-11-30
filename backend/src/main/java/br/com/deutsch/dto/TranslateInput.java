package br.com.deutsch.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TranslateInput(
        @NotBlank @Size(max = 1000, message = "at most 1000 characters") String text,
        @NotBlank @Pattern(regexp = "de|pt", message = "must be de or pt") String from,
        @NotBlank @Pattern(regexp = "de|pt", message = "must be de or pt") String to) {
}
