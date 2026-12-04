package br.com.deutsch.dto.admin;

/** One CloudWatch metric over the chosen period. {@code unit}: count, ms or units. */
public record MetricValue(String id, String label, double value, String unit) {
}
