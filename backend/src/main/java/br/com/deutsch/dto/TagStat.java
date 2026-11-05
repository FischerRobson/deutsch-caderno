package br.com.deutsch.dto;

import java.time.Instant;

public record TagStat(String tag, long seen, long wrong, long almost, double errorRate, Instant lastSeen) {
}
