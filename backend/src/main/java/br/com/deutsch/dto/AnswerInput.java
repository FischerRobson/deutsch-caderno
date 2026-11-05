package br.com.deutsch.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record AnswerInput(
        @NotBlank @Size(max = 80) String itemId,
        @NotBlank @Size(max = 80) String exerciseId,
        @NotNull @Size(max = 20) List<@NotBlank @Size(max = 60) String> tags,
        @NotNull @Size(max = 10) List<@NotNull @Size(max = 500) String> given,
        @NotNull @Size(max = 10) List<@NotNull @Size(max = 500) String> expected,
        @NotNull @Pattern(regexp = "correct|almost|wrong") String verdict,
        @NotNull @Size(max = 10) List<@NotBlank @Size(max = 40) String> reasons,
        @DecimalMin("0") @DecimalMax("1") double score,
        boolean trackMistake) {
}
