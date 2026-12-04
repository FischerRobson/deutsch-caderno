package br.com.deutsch.dto.admin;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** Cost of the whole AWS account per month and service. {@code fetchedAt}: when Cost Explorer was asked. */
public record CostReport(List<Month> months, Instant fetchedAt) {

    /** {@code month}: yyyy-MM. {@code estimated}: the month is not closed yet. */
    public record Month(String month, BigDecimal total, String currency, boolean estimated, List<Service> services) {
    }

    public record Service(String service, BigDecimal amount) {
    }
}
