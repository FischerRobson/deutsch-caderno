package br.com.deutsch.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public record AttemptInput(
        @NotBlank @Pattern(regexp = "[a-z]+(:[a-z0-9-]+)?") @Size(max = 40) String scope,
        @NotBlank @Size(max = 120) String title,
        @NotNull Instant startedAt,
        @NotNull Instant finishedAt,
        @NotEmpty @Size(max = 500) List<@Valid @NotNull AnswerInput> answers) {
}
