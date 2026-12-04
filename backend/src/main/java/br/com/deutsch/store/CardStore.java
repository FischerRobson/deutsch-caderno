package br.com.deutsch.store;

import br.com.deutsch.config.DeutschConfig;
import br.com.deutsch.dto.CardInput;
import br.com.deutsch.dto.CardView;
import jakarta.enterprise.context.ApplicationScoped;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.Put;
import software.amazon.awssdk.services.dynamodb.model.QueryRequest;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;
import software.amazon.awssdk.services.dynamodb.model.Update;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class CardStore {

    private final DynamoDbClient client;
    private final DeutschConfig config;

    public CardStore(DynamoDbClient client, DeutschConfig config) {
        this.client = client;
        this.config = config;
    }

    /** Writes the new card state and appends the review to the log, in one transaction. */
    public CardView save(String userId, String cardId, CardInput card, Instant now) {
        Map<String, AttributeValue> values = new HashMap<>();
        values.put(":cardId", s(cardId));
        values.put(":due", s(card.due().toString()));
        values.put(":stability", n(card.stability()));
        values.put(":difficulty", n(card.difficulty()));
        values.put(":scheduledDays", n(card.scheduledDays()));
        values.put(":learningSteps", n(card.learningSteps()));
        values.put(":reps", n(card.reps()));
        values.put(":lapses", n(card.lapses()));
        values.put(":state", n(card.state()));
        values.put(":lastReview", s(card.lastReview().toString()));
        values.put(":now", s(now.toString()));
        Update update = Update.builder()
                .tableName(table())
                .key(key(userId, Keys.CARD + cardId))
                .updateExpression("SET cardId = :cardId, due = :due, stability = :stability, difficulty = :difficulty, "
                        + "scheduledDays = :scheduledDays, learningSteps = :learningSteps, reps = :reps, lapses = :lapses, "
                        + "#state = :state, lastReview = :lastReview, firstReview = if_not_exists(firstReview, :now)")
                .expressionAttributeNames(Map.of("#state", "state"))
                .expressionAttributeValues(values)
                .build();

        Map<String, AttributeValue> log = new HashMap<>(key(userId, Keys.REVIEW + now + "#" + cardId));
        log.put("cardId", s(cardId));
        log.put("rating", n(card.rating()));
        log.put("state", n(card.state()));
        log.put("due", s(card.due().toString()));
        log.put("stability", n(card.stability()));
        log.put("difficulty", n(card.difficulty()));
        log.put("scheduledDays", n(card.scheduledDays()));
        log.put("reviewedAt", s(now.toString()));
        Put put = Put.builder().tableName(table()).item(log).build();

        client.transactWriteItems(r -> r.transactItems(
                TransactWriteItem.builder().update(update).build(),
                TransactWriteItem.builder().put(put).build()));
        return find(userId, cardId);
    }

    public List<CardView> list(String userId) {
        var request = QueryRequest.builder()
                .tableName(table())
                .keyConditionExpression("#pk = :pk AND begins_with(#sk, :prefix)")
                .expressionAttributeNames(Map.of("#pk", Keys.PK, "#sk", Keys.SK))
                .expressionAttributeValues(Map.of(":pk", s(Keys.user(userId)), ":prefix", s(Keys.CARD)))
                .build();
        return client.queryPaginator(request).items().stream().map(CardStore::view).toList();
    }

    public void delete(String userId, String cardId) {
        client.deleteItem(r -> r.tableName(table()).key(key(userId, Keys.CARD + cardId)));
    }

    private CardView find(String userId, String cardId) {
        var item = client.getItem(r -> r.tableName(table()).key(key(userId, Keys.CARD + cardId)).consistentRead(true)).item();
        return view(item);
    }

    private static CardView view(Map<String, AttributeValue> item) {
        return new CardView(
                item.get("cardId").s(),
                Instant.parse(item.get("due").s()),
                Double.parseDouble(item.get("stability").n()),
                Double.parseDouble(item.get("difficulty").n()),
                integer(item, "scheduledDays"),
                integer(item, "learningSteps"),
                integer(item, "reps"),
                integer(item, "lapses"),
                integer(item, "state"),
                Instant.parse(item.get("lastReview").s()),
                Instant.parse(item.get("firstReview").s()));
    }

    private Map<String, AttributeValue> key(String userId, String sk) {
        return Map.of(Keys.PK, s(Keys.user(userId)), Keys.SK, s(sk));
    }

    private String table() {
        return config.storage().table();
    }

    private static AttributeValue s(String value) {
        return AttributeValue.fromS(value);
    }

    private static AttributeValue n(double value) {
        return AttributeValue.fromN(Double.toString(value));
    }

    private static AttributeValue n(long value) {
        return AttributeValue.fromN(Long.toString(value));
    }

    private static int integer(Map<String, AttributeValue> item, String name) {
        var value = item.get(name);
        return value == null ? 0 : Integer.parseInt(value.n());
    }
}
