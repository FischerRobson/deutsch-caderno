package br.com.deutsch.store;

import br.com.deutsch.config.DeutschConfig;
import jakarta.enterprise.context.ApplicationScoped;
import org.jboss.logging.Logger;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.QueryRequest;
import software.amazon.awssdk.services.dynamodb.model.Select;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Who used the site and how much: one {@code ACTIVITY / <sub>} item per user, plus counts read from the user's own
 * items. Also keeps the admin area's cost cache.
 */
@ApplicationScoped
public class ActivityStore {

    private static final Logger LOG = Logger.getLogger(ActivityStore.class);

    /** A user's lastSeen is written at most this often per Lambda instance. */
    static final Duration TOUCH_EVERY = Duration.ofMinutes(5);

    public record Activity(String userId, Instant firstSeen, Instant lastSeen, long translations) {
    }

    public record Usage(long attempts, Instant lastAttempt, long cards, long reviews, Instant lastReview) {
    }

    private final DynamoDbClient client;
    private final DeutschConfig config;
    private final Map<String, Instant> lastTouch = new ConcurrentHashMap<>();
    Clock clock = Clock.systemUTC();

    public ActivityStore(DynamoDbClient client, DeutschConfig config) {
        this.client = client;
        this.config = config;
    }

    /** Records that the user was active now. Never fails the request. */
    public void touch(String userId) {
        Instant now = clock.instant();
        Instant previous = lastTouch.get(userId);
        if (previous != null && previous.plus(TOUCH_EVERY).isAfter(now)) {
            return;
        }
        lastTouch.put(userId, now);
        update(userId, now, false);
    }

    public void countTranslation(String userId) {
        update(userId, clock.instant(), true);
    }

    private void update(String userId, Instant now, boolean translation) {
        try {
            Map<String, AttributeValue> values = new HashMap<>();
            values.put(":userId", s(userId));
            values.put(":now", s(now.toString()));
            String set = "SET userId = :userId, lastSeen = :now, firstSeen = if_not_exists(firstSeen, :now)";
            if (translation) {
                values.put(":one", AttributeValue.fromN("1"));
            }
            String expression = translation ? set + " ADD translations :one" : set;
            client.updateItem(r -> r.tableName(table())
                    .key(key(Keys.ACTIVITY, userId))
                    .updateExpression(expression)
                    .expressionAttributeValues(values));
        } catch (SdkException e) {
            LOG.warn("Could not record activity", e);
        }
    }

    public List<Activity> all() {
        return client.queryPaginator(QueryRequest.builder()
                        .tableName(table())
                        .keyConditionExpression("#pk = :pk")
                        .expressionAttributeNames(Map.of("#pk", Keys.PK))
                        .expressionAttributeValues(Map.of(":pk", s(Keys.ACTIVITY)))
                        .build())
                .items().stream()
                .map(item -> new Activity(
                        item.get(Keys.SK).s(),
                        instant(item, "firstSeen"),
                        instant(item, "lastSeen"),
                        item.containsKey("translations") ? Long.parseLong(item.get("translations").n()) : 0))
                .toList();
    }

    public Usage usage(String userId) {
        Optional<Map<String, AttributeValue>> lastAttempt = newest(userId, Keys.ATTEMPT);
        Optional<Map<String, AttributeValue>> lastReview = newest(userId, Keys.REVIEW);
        return new Usage(
                count(userId, Keys.ATTEMPT),
                lastAttempt.map(item -> instant(item, "finishedAt")).orElse(null),
                count(userId, Keys.CARD),
                count(userId, Keys.REVIEW),
                lastReview.map(item -> Instant.parse(item.get(Keys.SK).s().substring(Keys.REVIEW.length()).split("#")[0])).orElse(null));
    }

    public Optional<CachedJson> cached(String name) {
        var response = client.getItem(r -> r.tableName(table()).key(key(Keys.ADMIN, name)));
        if (!response.hasItem() || response.item().isEmpty()) {
            return Optional.empty();
        }
        var item = response.item();
        return Optional.of(new CachedJson(item.get("json").s(), Instant.parse(item.get("fetchedAt").s())));
    }

    public void cache(String name, String json, Instant fetchedAt) {
        Map<String, AttributeValue> item = new HashMap<>(key(Keys.ADMIN, name));
        item.put("json", s(json));
        item.put("fetchedAt", s(fetchedAt.toString()));
        client.putItem(r -> r.tableName(table()).item(item));
    }

    public record CachedJson(String json, Instant fetchedAt) {
    }

    private long count(String userId, String prefix) {
        return client.queryPaginator(prefixQuery(userId, prefix).select(Select.COUNT).build()).stream()
                .mapToLong(page -> page.count())
                .sum();
    }

    private Optional<Map<String, AttributeValue>> newest(String userId, String prefix) {
        return client.query(prefixQuery(userId, prefix).scanIndexForward(false).limit(1).build()).items().stream().findFirst();
    }

    private QueryRequest.Builder prefixQuery(String userId, String prefix) {
        return QueryRequest.builder()
                .tableName(table())
                .keyConditionExpression("#pk = :pk AND begins_with(#sk, :prefix)")
                .expressionAttributeNames(Map.of("#pk", Keys.PK, "#sk", Keys.SK))
                .expressionAttributeValues(Map.of(":pk", s(Keys.user(userId)), ":prefix", s(prefix)));
    }

    private static Instant instant(Map<String, AttributeValue> item, String name) {
        AttributeValue value = item.get(name);
        return value == null || value.s() == null ? null : Instant.parse(value.s());
    }

    private static Map<String, AttributeValue> key(String pk, String sk) {
        return Map.of(Keys.PK, s(pk), Keys.SK, s(sk));
    }

    private static AttributeValue s(String value) {
        return AttributeValue.fromS(value);
    }

    private String table() {
        return config.storage().table();
    }
}
