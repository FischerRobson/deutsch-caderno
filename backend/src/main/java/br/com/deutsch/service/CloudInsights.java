package br.com.deutsch.service;

import br.com.deutsch.config.DeutschConfig;
import br.com.deutsch.dto.admin.CostReport;
import br.com.deutsch.dto.admin.MetricValue;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.WebApplicationException;
import org.jboss.logging.Logger;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.services.cloudwatch.CloudWatchClient;
import software.amazon.awssdk.services.cloudwatch.model.Dimension;
import software.amazon.awssdk.services.cloudwatch.model.MetricDataQuery;
import software.amazon.awssdk.services.cloudwatch.model.MetricDataResult;
import software.amazon.awssdk.services.cloudwatch.model.MetricStat;
import software.amazon.awssdk.services.costexplorer.CostExplorerClient;
import software.amazon.awssdk.services.costexplorer.model.Granularity;
import software.amazon.awssdk.services.costexplorer.model.GroupDefinitionType;
import software.amazon.awssdk.services.costexplorer.model.ResultByTime;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/** CloudWatch metrics of this app's Lambda and table, and the AWS account's costs from Cost Explorer. */
@ApplicationScoped
public class CloudInsights {

    private static final Logger LOG = Logger.getLogger(CloudInsights.class);

    /** id, label, namespace, metric, dimension, statistic, unit. The dimension value comes from the config. */
    private record Spec(String id, String label, String namespace, String metric, String dimension, String stat, String unit) {
    }

    private static final List<Spec> SPECS = List.of(
            new Spec("invocations", "Chamadas da API (Lambda)", "AWS/Lambda", "Invocations", "FunctionName", "Sum", "count"),
            new Spec("errors", "Erros da API", "AWS/Lambda", "Errors", "FunctionName", "Sum", "count"),
            new Spec("throttles", "Chamadas recusadas por limite", "AWS/Lambda", "Throttles", "FunctionName", "Sum", "count"),
            new Spec("durationAvg", "Tempo médio de resposta", "AWS/Lambda", "Duration", "FunctionName", "Average", "ms"),
            new Spec("durationMax", "Tempo máximo de resposta", "AWS/Lambda", "Duration", "FunctionName", "Maximum", "ms"),
            new Spec("reads", "Leituras no DynamoDB", "AWS/DynamoDB", "ConsumedReadCapacityUnits", "TableName", "Sum", "units"),
            new Spec("writes", "Gravações no DynamoDB", "AWS/DynamoDB", "ConsumedWriteCapacityUnits", "TableName", "Sum", "units"));

    private final DeutschConfig config;
    private volatile CloudWatchClient cloudWatch;
    private volatile CostExplorerClient costExplorer;
    Clock clock = Clock.systemUTC();

    public CloudInsights(DeutschConfig config) {
        this.config = config;
    }

    /** Totals over the last {@code days} days. A metric without data points is 0. */
    public List<MetricValue> metrics(int days) {
        String function = config.admin().functionName()
                .orElseThrow(() -> new WebApplicationException("Métricas indisponíveis: a função Lambda não está configurada neste ambiente.", 503));
        Map<String, String> dimensionValues = Map.of("FunctionName", function, "TableName", config.storage().table());
        Instant end = clock.instant();
        Instant start = end.minusSeconds(days * 86_400L);
        int period = days * 86_400;
        List<MetricDataQuery> queries = SPECS.stream().map(spec -> MetricDataQuery.builder()
                .id(spec.id())
                .metricStat(MetricStat.builder()
                        .metric(m -> m.namespace(spec.namespace()).metricName(spec.metric())
                                .dimensions(Dimension.builder().name(spec.dimension()).value(dimensionValues.get(spec.dimension())).build()))
                        .period(period)
                        .stat(spec.stat())
                        .build())
                .build()).toList();
        List<MetricDataResult> results = call(() -> {
            List<MetricDataResult> all = new ArrayList<>();
            cloudWatch().getMetricDataPaginator(r -> r.metricDataQueries(queries).startTime(start).endTime(end))
                    .forEach(page -> all.addAll(page.metricDataResults()));
            return all;
        });
        return SPECS.stream().map(spec -> {
            List<Double> values = results.stream().filter(r -> r.id().equals(spec.id()))
                    .flatMap(r -> r.values().stream()).toList();
            double value = switch (spec.stat()) {
                case "Average" -> values.stream().mapToDouble(Double::doubleValue).average().orElse(0);
                case "Maximum" -> values.stream().mapToDouble(Double::doubleValue).max().orElse(0);
                default -> values.stream().mapToDouble(Double::doubleValue).sum();
            };
            return new MetricValue(spec.id(), spec.label(), Math.round(value * 10) / 10.0, spec.unit());
        }).toList();
    }

    /**
     * Cost of the whole AWS account per service, this month and last month (Cost Explorer, unblended). Each call costs
     * US$ 0.01, so the caller caches it.
     */
    public CostReport costs() {
        LocalDate today = LocalDate.now(clock.withZone(ZoneOffset.UTC));
        LocalDate start = today.withDayOfMonth(1).minusMonths(1);
        LocalDate end = today.plusDays(1);
        List<ResultByTime> results = call(() -> {
            List<ResultByTime> all = new ArrayList<>();
            String token = null;
            do {
                String pageToken = token;
                var page = costExplorer().getCostAndUsage(r -> r
                        .timePeriod(t -> t.start(start.toString()).end(end.toString()))
                        .granularity(Granularity.MONTHLY)
                        .metrics("UnblendedCost")
                        .groupBy(g -> g.type(GroupDefinitionType.DIMENSION).key("SERVICE"))
                        .nextPageToken(pageToken));
                all.addAll(page.resultsByTime());
                token = page.nextPageToken();
            } while (token != null && !token.isEmpty());
            return all;
        });
        List<CostReport.Month> months = results.stream().map(result -> {
            String currency = "USD";
            List<CostReport.Service> services = new ArrayList<>();
            for (var group : result.groups()) {
                var metric = group.metrics().get("UnblendedCost");
                if (metric == null) {
                    continue;
                }
                currency = metric.unit();
                BigDecimal amount = new BigDecimal(metric.amount()).setScale(2, RoundingMode.HALF_UP);
                if (amount.signum() != 0) {
                    services.add(new CostReport.Service(group.keys().getFirst(), amount));
                }
            }
            services.sort(Comparator.comparing(CostReport.Service::amount).reversed());
            BigDecimal total = services.stream().map(CostReport.Service::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
            return new CostReport.Month(result.timePeriod().start().substring(0, 7), total, currency,
                    Boolean.TRUE.equals(result.estimated()), services);
        }).toList();
        return new CostReport(months, clock.instant());
    }

    private <T> T call(Supplier<T> action) {
        try {
            return action.get();
        } catch (SdkException e) {
            LOG.warn("AWS call failed", e);
            throw new WebApplicationException("A AWS não respondeu. Tente de novo mais tarde.", 502);
        }
    }

    private CloudWatchClient cloudWatch() {
        if (cloudWatch == null) {
            synchronized (this) {
                if (cloudWatch == null) {
                    cloudWatch = CloudWatchClient.builder().httpClient(UrlConnectionHttpClient.create()).build();
                }
            }
        }
        return cloudWatch;
    }

    private CostExplorerClient costExplorer() {
        if (costExplorer == null) {
            synchronized (this) {
                if (costExplorer == null) {
                    // Cost Explorer only answers in us-east-1.
                    costExplorer = CostExplorerClient.builder()
                            .region(software.amazon.awssdk.regions.Region.US_EAST_1)
                            .httpClient(UrlConnectionHttpClient.create())
                            .build();
                }
            }
        }
        return costExplorer;
    }
}
