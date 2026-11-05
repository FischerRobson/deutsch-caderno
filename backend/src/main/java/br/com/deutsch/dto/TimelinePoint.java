package br.com.deutsch.dto;

import java.time.Instant;

public record TimelinePoint(String attemptId, String scope, String title, Instant finishedAt, double percent) {
}
