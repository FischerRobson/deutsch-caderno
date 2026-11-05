package br.com.deutsch.dto;

import java.time.Instant;
import java.util.List;

public record Mistake(
        String itemId,
        String exerciseId,
        String scope,
        List<String> tags,
        List<String> given,
        List<String> expected,
        List<String> reasons,
        long count,
        Instant lastSeen) {
}
