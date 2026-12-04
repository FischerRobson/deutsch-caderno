package br.com.deutsch.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;

/**
 * One flashcard review: the FSRS card state after the review (computed in the browser with ts-fsrs) and the rating.
 * The API only stores it; scheduling happens in the frontend.
 */
public record CardInput(
        @NotNull Instant due,
        @DecimalMin("0") @DecimalMax("100000") double stability,
        @DecimalMin("0") @DecimalMax("10") double difficulty,
        @Min(0) @Max(100000) int scheduledDays,
        @Min(0) @Max(100) int learningSteps,
        @Min(0) @Max(100000) int reps,
        @Min(0) @Max(100000) int lapses,
        @Min(0) @Max(3) int state,
        @NotNull Instant lastReview,
        @Min(1) @Max(4) int rating) {
}
