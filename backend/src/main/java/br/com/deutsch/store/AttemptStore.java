package br.com.deutsch.store;

import br.com.deutsch.config.DeutschConfig;
import br.com.deutsch.dto.AnswerInput;
import br.com.deutsch.dto.AttemptSummary;
import br.com.deutsch.dto.ExerciseSummary;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.QueryRequest;

import java.io.UncheckedIOException;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@ApplicationScoped
public class AttemptStore {

    private static final String SUMMARY_PROJECTION = "#id, #scope, #title, #startedAt, #finishedAt, #items, #score, #percent, #exercises";
    private static final Map<String, String> SUMMARY_NAMES = Map.of(
            "#id", "id", "#scope", "scope", "#title", "title", "#startedAt", "startedAt", "#finishedAt", "finishedAt",
            "#items", "items", "#score", "score", "#percent", "percent", "#exercises", "exercises");
    private static final TypeReference<List<ExerciseSummary>> EXERCISES = new TypeReference<>() {
    };
    private static final TypeReference<List<AnswerInput>> ANSWERS = new TypeReference<>() {
    };

    private final DynamoDbClient client;
    private final DeutschConfig config;
    private final ObjectMapper mapper;

    public AttemptStore(DynamoDbClient client, DeutschConfig config, ObjectMapper mapper) {
        this.client = client;
        this.config = config;
        this.mapper = mapper;
    }

    public void save(String userId, AttemptSummary summary, List<AnswerInput> answers) {
        Map<String, AttributeValue> item = new HashMap<>();
        item.put(Keys.PK, s(Keys.user(userId)));
        item.put(Keys.SK, s(Keys.ATTEMPT + summary.id()));
        item.put(Keys.GSI1_PK, s(Keys.scope(userId, summary.scope())));
        item.put(Keys.GSI1_SK, s(summary.id()));
        item.put("id", s(summary.id()));
        item.put("scope", s(summary.scope()));
        item.put("title", s(summary.title()));
        item.put("startedAt", s(summary.startedAt().toString()));
        item.put("finishedAt", s(summary.finishedAt().toString()));
        item.put("items", n(summary.items()));
        item.put("score", n(summary.score()));
        item.put("percent", n(summary.percent()));
        item.put("exercises", s(json(summary.exercises())));
        item.put("answers", s(json(answers)));
        client.putItem(r -> r.tableName(table()).item(item).conditionExpression("attribute_not_exists(#sk)")
                .expressionAttributeNames(Map.of("#sk", Keys.SK)));
    }

    public List<AttemptSummary> list(String userId, String scope, int limit, boolean newestFirst) {
        var request = QueryRequest.builder()
                .tableName(table())
                .projectionExpression(SUMMARY_PROJECTION)
                .scanIndexForward(!newestFirst)
                .limit(limit);
        Map<String, String> names = new HashMap<>(SUMMARY_NAMES);
        if (scope == null) {
            names.put("#pk", Keys.PK);
            names.put("#sk", Keys.SK);
            request.keyConditionExpression("#pk = :pk AND begins_with(#sk, :prefix)")
                    .expressionAttributeValues(Map.of(":pk", s(Keys.user(userId)), ":prefix", s(Keys.ATTEMPT)));
        } else {
            names.put("#pk", Keys.GSI1_PK);
            request.indexName(Keys.GSI1)
                    .keyConditionExpression("#pk = :pk")
                    .expressionAttributeValues(Map.of(":pk", s(Keys.scope(userId, scope))));
        }
        request.expressionAttributeNames(names);
        return client.queryPaginator(request.build()).items().stream().limit(limit).map(this::summary).toList();
    }

    public Optional<Map.Entry<AttemptSummary, List<AnswerInput>>> find(String userId, String id) {
        var response = client.getItem(r -> r.tableName(table())
                .key(Map.of(Keys.PK, s(Keys.user(userId)), Keys.SK, s(Keys.ATTEMPT + id))));
        if (!response.hasItem() || response.item().isEmpty()) {
            return Optional.empty();
        }
        var item = response.item();
        return Optional.of(Map.entry(summary(item), parse(item.get("answers").s(), ANSWERS)));
    }

    private AttemptSummary summary(Map<String, AttributeValue> item) {
        return new AttemptSummary(
                item.get("id").s(),
                item.get("scope").s(),
                item.get("title").s(),
                Instant.parse(item.get("startedAt").s()),
                Instant.parse(item.get("finishedAt").s()),
                Integer.parseInt(item.get("items").n()),
                Double.parseDouble(item.get("score").n()),
                Double.parseDouble(item.get("percent").n()),
                parse(item.get("exercises").s(), EXERCISES));
    }

    private String table() {
        return config.storage().table();
    }

    private String json(Object value) {
        try {
            return mapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new UncheckedIOException(e);
        }
    }

    private <T> T parse(String json, TypeReference<T> type) {
        try {
            return mapper.readValue(json, type);
        } catch (JsonProcessingException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static AttributeValue s(String value) {
        return AttributeValue.fromS(value);
    }

    private static AttributeValue n(Number value) {
        return AttributeValue.fromN(value.toString());
    }
}
