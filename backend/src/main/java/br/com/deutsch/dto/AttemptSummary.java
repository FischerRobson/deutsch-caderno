package br.com.deutsch.dto;

import java.time.Instant;
import java.util.List;

public record AttemptSummary(
        String id,
        String scope,
        String title,
        Instant startedAt,
        Instant finishedAt,
        int items,
        double score,
        double percent,
        List<ExerciseSummary> exercises) {
}
