package br.com.deutsch.dto;

import java.time.Instant;

/** Stored FSRS state of one flashcard, plus when it was first reviewed (to count new cards per day). */
public record CardView(
        String cardId,
        Instant due,
        double stability,
        double difficulty,
        int scheduledDays,
        int learningSteps,
        int reps,
        int lapses,
        int state,
        Instant lastReview,
        Instant firstReview) {
}
