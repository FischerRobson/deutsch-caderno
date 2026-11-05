package br.com.deutsch.dto;

import java.time.Instant;
import java.util.List;

public record AttemptView(
        String id,
        String scope,
        String title,
        Instant startedAt,
        Instant finishedAt,
        int items,
        double score,
        double percent,
        List<ExerciseSummary> exercises,
        List<AnswerInput> answers) {

    public static AttemptView of(AttemptSummary summary, List<AnswerInput> answers) {
        return new AttemptView(summary.id(), summary.scope(), summary.title(), summary.startedAt(), summary.finishedAt(),
                summary.items(), summary.score(), summary.percent(), summary.exercises(), answers);
    }
}
