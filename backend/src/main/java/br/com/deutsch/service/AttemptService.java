package br.com.deutsch.service;

import br.com.deutsch.dto.AnswerInput;
import br.com.deutsch.dto.AttemptInput;
import br.com.deutsch.dto.AttemptSummary;
import br.com.deutsch.dto.AttemptView;
import br.com.deutsch.dto.ExerciseSummary;
import br.com.deutsch.dto.Mistake;
import br.com.deutsch.dto.ScopeProgress;
import br.com.deutsch.dto.TagStat;
import br.com.deutsch.dto.TimelinePoint;
import br.com.deutsch.store.AttemptStore;
import br.com.deutsch.store.StatsStore;
import br.com.deutsch.store.StatsStore.TagDelta;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.BadRequestException;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

@ApplicationScoped
public class AttemptService {

    public static final int MAX_LIMIT = 500;

    private static final DateTimeFormatter ID_TIME = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmssSSS'Z'").withZone(ZoneOffset.UTC);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AttemptStore attempts;
    private final StatsStore stats;
    private final Clock clock;

    public AttemptService(AttemptStore attempts, StatsStore stats) {
        this.attempts = attempts;
        this.stats = stats;
        this.clock = Clock.systemUTC();
    }

    public AttemptSummary save(String userId, AttemptInput input) {
        if (input.finishedAt().isBefore(input.startedAt())) {
            throw new BadRequestException("finishedAt must not be before startedAt");
        }
        Instant now = clock.instant();
        AttemptSummary summary = summarize(newId(now), input);
        attempts.save(userId, summary, input.answers());
        stats.addTagStats(userId, tagDeltas(input.answers()), now);
        for (AnswerInput answer : input.answers()) {
            if (!answer.trackMistake()) {
                continue;
            }
            switch (answer.verdict()) {
                case "wrong" -> stats.recordMistake(userId, input.scope(), answer, now);
                case "correct" -> stats.clearMistake(userId, answer.itemId());
                default -> {
                }
            }
        }
        return summary;
    }

    public List<AttemptSummary> list(String userId, String scope, int limit) {
        return attempts.list(userId, scope, clamp(limit), true);
    }

    public Optional<AttemptView> find(String userId, String id) {
        return attempts.find(userId, id).map(entry -> AttemptView.of(entry.getKey(), entry.getValue()));
    }

    public List<TimelinePoint> timeline(String userId, String scope) {
        return attempts.list(userId, scope, MAX_LIMIT, false).stream()
                .sorted(Comparator.comparing(AttemptSummary::finishedAt))
                .map(a -> new TimelinePoint(a.id(), a.scope(), a.title(), a.finishedAt(), a.percent()))
                .toList();
    }

    /** Every attempt of the user, grouped by scope: best percent, count and last finish. */
    public List<ScopeProgress> scopes(String userId) {
        Map<String, List<AttemptSummary>> byScope = new TreeMap<>();
        for (AttemptSummary a : attempts.list(userId, null, Integer.MAX_VALUE, false)) {
            byScope.computeIfAbsent(a.scope(), k -> new java.util.ArrayList<>()).add(a);
        }
        return byScope.entrySet().stream().map(e -> new ScopeProgress(
                e.getKey(),
                e.getValue().size(),
                e.getValue().stream().mapToDouble(AttemptSummary::percent).max().orElse(0),
                e.getValue().stream().map(AttemptSummary::finishedAt).max(Comparator.naturalOrder()).orElse(null))).toList();
    }

    public List<TagStat> tagStats(String userId) {
        return stats.tagStats(userId).stream()
                .sorted(Comparator.comparingDouble(TagStat::errorRate).reversed().thenComparing(TagStat::tag))
                .toList();
    }

    public List<Mistake> mistakes(String userId, String tag) {
        return stats.mistakes(userId).stream()
                .filter(m -> tag == null || m.tags().contains(tag))
                .sorted(Comparator.comparing(Mistake::lastSeen).reversed())
                .toList();
    }

    public void dismissMistake(String userId, String itemId) {
        stats.clearMistake(userId, itemId);
    }

    static AttemptSummary summarize(String id, AttemptInput input) {
        Map<String, double[]> perExercise = new LinkedHashMap<>();
        for (AnswerInput answer : input.answers()) {
            double[] totals = perExercise.computeIfAbsent(answer.exerciseId(), k -> new double[2]);
            totals[0]++;
            totals[1] += answer.score();
        }
        List<ExerciseSummary> exercises = perExercise.entrySet().stream()
                .map(e -> new ExerciseSummary(e.getKey(), (int) e.getValue()[0], round(e.getValue()[1]), percent(e.getValue()[1], e.getValue()[0])))
                .toList();
        int items = input.answers().size();
        double score = input.answers().stream().mapToDouble(AnswerInput::score).sum();
        return new AttemptSummary(id, input.scope(), input.title(), input.startedAt(), input.finishedAt(), items,
                round(score), percent(score, items), exercises);
    }

    static Map<String, TagDelta> tagDeltas(List<AnswerInput> answers) {
        Map<String, long[]> counts = new TreeMap<>();
        for (AnswerInput answer : answers) {
            for (String tag : answer.tags().stream().distinct().toList()) {
                long[] c = counts.computeIfAbsent(tag, k -> new long[3]);
                c[0]++;
                if ("wrong".equals(answer.verdict())) {
                    c[1]++;
                } else if ("almost".equals(answer.verdict())) {
                    c[2]++;
                }
            }
        }
        Map<String, TagDelta> deltas = new LinkedHashMap<>();
        counts.forEach((tag, c) -> deltas.put(tag, new TagDelta(c[0], c[1], c[2])));
        return deltas;
    }

    private static String newId(Instant now) {
        byte[] suffix = new byte[3];
        RANDOM.nextBytes(suffix);
        return ID_TIME.format(now) + "-" + HexFormat.of().formatHex(suffix);
    }

    private static int clamp(int limit) {
        return Math.max(1, Math.min(limit, MAX_LIMIT));
    }

    private static double percent(double score, double items) {
        return items == 0 ? 0 : Math.round(score * 1000.0 / items) / 10.0;
    }

    private static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
