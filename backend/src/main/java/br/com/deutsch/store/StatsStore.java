package br.com.deutsch.store;

import br.com.deutsch.config.DeutschConfig;
import br.com.deutsch.dto.AnswerInput;
import br.com.deutsch.dto.Mistake;
import br.com.deutsch.dto.TagStat;
import jakarta.enterprise.context.ApplicationScoped;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.QueryRequest;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class StatsStore {

    public record TagDelta(long seen, long wrong, long almost) {
    }

    private final DynamoDbClient client;
    private final DeutschConfig config;

    public StatsStore(DynamoDbClient client, DeutschConfig config) {
        this.client = client;
        this.config = config;
    }

    public void addTagStats(String userId, Map<String, TagDelta> deltas, Instant at) {
        deltas.forEach((tag, delta) -> client.updateItem(r -> r.tableName(table())
                .key(key(userId, Keys.TAG_STAT + tag))
                .updateExpression("SET #tag = :tag, #lastSeen = :at ADD #seen :seen, #wrong :wrong, #almost :almost")
                .expressionAttributeNames(Map.of("#tag", "tag", "#lastSeen", "lastSeen", "#seen", "seen", "#wrong", "wrong", "#almost", "almost"))
                .expressionAttributeValues(Map.of(
                        ":tag", AttributeValue.fromS(tag),
                        ":at", AttributeValue.fromS(at.toString()),
                        ":seen", n(delta.seen()),
                        ":wrong", n(delta.wrong()),
                        ":almost", n(delta.almost())))));
    }

    public void recordMistake(String userId, String scope, AnswerInput answer, Instant at) {
        Map<String, AttributeValue> values = new HashMap<>();
        values.put(":itemId", AttributeValue.fromS(answer.itemId()));
        values.put(":exerciseId", AttributeValue.fromS(answer.exerciseId()));
        values.put(":scope", AttributeValue.fromS(scope));
        values.put(":tags", list(answer.tags()));
        values.put(":given", list(answer.given()));
        values.put(":expected", list(answer.expected()));
        values.put(":reasons", list(answer.reasons()));
        values.put(":at", AttributeValue.fromS(at.toString()));
        values.put(":one", n(1));
        client.updateItem(r -> r.tableName(table())
                .key(key(userId, Keys.MISTAKE + answer.itemId()))
                .updateExpression("SET #itemId = :itemId, #exerciseId = :exerciseId, #scope = :scope, #tags = :tags, "
                        + "#given = :given, #expected = :expected, #reasons = :reasons, #lastSeen = :at ADD #count :one")
                .expressionAttributeNames(Map.of(
                        "#itemId", "itemId", "#exerciseId", "exerciseId", "#scope", "scope", "#tags", "tags",
                        "#given", "given", "#expected", "expected", "#reasons", "reasons", "#lastSeen", "lastSeen",
                        "#count", "count"))
                .expressionAttributeValues(values));
    }

    public void clearMistake(String userId, String itemId) {
        client.deleteItem(r -> r.tableName(table()).key(key(userId, Keys.MISTAKE + itemId)));
    }

    public List<TagStat> tagStats(String userId) {
        return query(userId, Keys.TAG_STAT).stream().map(item -> {
            long seen = number(item, "seen");
            long wrong = number(item, "wrong");
            long almost = number(item, "almost");
            double rate = seen == 0 ? 0 : Math.round((wrong + almost * 0.5) * 1000.0 / seen) / 10.0;
            return new TagStat(item.get("tag").s(), seen, wrong, almost, rate, Instant.parse(item.get("lastSeen").s()));
        }).toList();
    }

    public List<Mistake> mistakes(String userId) {
        return query(userId, Keys.MISTAKE).stream().map(item -> new Mistake(
                item.get("itemId").s(),
                item.get("exerciseId").s(),
                item.get("scope").s(),
                strings(item, "tags"),
                strings(item, "given"),
                strings(item, "expected"),
                strings(item, "reasons"),
                number(item, "count"),
                Instant.parse(item.get("lastSeen").s()))).toList();
    }

    private List<Map<String, AttributeValue>> query(String userId, String prefix) {
        var request = QueryRequest.builder()
                .tableName(table())
                .keyConditionExpression("#pk = :pk AND begins_with(#sk, :prefix)")
                .expressionAttributeNames(Map.of("#pk", Keys.PK, "#sk", Keys.SK))
                .expressionAttributeValues(Map.of(":pk", AttributeValue.fromS(Keys.user(userId)), ":prefix", AttributeValue.fromS(prefix)))
                .build();
        return client.queryPaginator(request).items().stream().toList();
    }

    private Map<String, AttributeValue> key(String userId, String sk) {
        return Map.of(Keys.PK, AttributeValue.fromS(Keys.user(userId)), Keys.SK, AttributeValue.fromS(sk));
    }

    private String table() {
        return config.storage().table();
    }

    private static AttributeValue n(long value) {
        return AttributeValue.fromN(Long.toString(value));
    }

    private static AttributeValue list(List<String> values) {
        return AttributeValue.fromL(values.stream().map(AttributeValue::fromS).toList());
    }

    private static long number(Map<String, AttributeValue> item, String name) {
        var value = item.get(name);
        return value == null ? 0 : Long.parseLong(value.n());
    }

    private static List<String> strings(Map<String, AttributeValue> item, String name) {
        var value = item.get(name);
        return value == null ? List.of() : value.l().stream().map(AttributeValue::s).toList();
    }
}
