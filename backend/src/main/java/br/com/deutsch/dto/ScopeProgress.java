package br.com.deutsch.dto;

import java.time.Instant;

/** Best score and number of attempts in one scope (a lesson, the Treino...), used for the lesson progression. */
public record ScopeProgress(String scope, int attempts, double bestPercent, Instant lastFinishedAt) {
}
