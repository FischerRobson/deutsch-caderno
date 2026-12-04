package br.com.deutsch.store;

import br.com.deutsch.config.DeutschConfig;
import br.com.deutsch.dto.Unlocks;
import jakarta.enterprise.context.ApplicationScoped;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/** The lessons the admin released for one user: {@code USER#<sub> / UNLOCKS}. */
@ApplicationScoped
public class UnlockStore {

    private final DynamoDbClient client;
    private final DeutschConfig config;

    public UnlockStore(DynamoDbClient client, DeutschConfig config) {
        this.client = client;
        this.config = config;
    }

    public Unlocks get(String userId) {
        var response = client.getItem(r -> r.tableName(table()).key(key(userId)));
        if (!response.hasItem() || response.item().isEmpty()) {
            return Unlocks.NONE;
        }
        var item = response.item();
        boolean all = item.containsKey("all") && Boolean.TRUE.equals(item.get("all").bool());
        List<String> lessons = item.containsKey("lessons") ? item.get("lessons").l().stream().map(AttributeValue::s).toList() : List.of();
        return new Unlocks(all, lessons);
    }

    /** Replaces the user's unlocks; nothing released removes the item. Returns what was stored, sorted. */
    public Unlocks set(String userId, Unlocks unlocks, String by, Instant at) {
        List<String> lessons = List.copyOf(new TreeSet<>(unlocks.lessons()));
        if (!unlocks.all() && lessons.isEmpty()) {
            client.deleteItem(r -> r.tableName(table()).key(key(userId)));
            return Unlocks.NONE;
        }
        Map<String, AttributeValue> item = new HashMap<>(key(userId));
        item.put("all", AttributeValue.fromBool(unlocks.all()));
        item.put("lessons", AttributeValue.fromL(lessons.stream().map(AttributeValue::fromS).toList()));
        item.put("updatedBy", AttributeValue.fromS(by));
        item.put("updatedAt", AttributeValue.fromS(at.toString()));
        client.putItem(r -> r.tableName(table()).item(item));
        return new Unlocks(unlocks.all(), lessons);
    }

    private Map<String, AttributeValue> key(String userId) {
        return Map.of(Keys.PK, AttributeValue.fromS(Keys.user(userId)), Keys.SK, AttributeValue.fromS(Keys.UNLOCKS));
    }

    private String table() {
        return config.storage().table();
    }
}
