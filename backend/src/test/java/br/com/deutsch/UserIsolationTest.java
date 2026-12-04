package br.com.deutsch;

import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;

import java.util.List;
import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasSize;

@QuarkusTest
@QuarkusTestResource(DynamoLocalResource.class)
@TestMethodOrder(MethodOrderer.MethodName.class)
class UserIsolationTest {

    private static final String SCOPE = "lesson:isolation";

    private static Map<String, Object> attempt() {
        return Map.of(
                "scope", SCOPE,
                "title", "Isolation",
                "startedAt", "2026-11-04T20:00:00Z",
                "finishedAt", "2026-11-04T20:10:00Z",
                "answers", List.of(Map.of(
                        "itemId", "i.1", "exerciseId", "i", "tags", List.of(), "given", List.of("a"),
                        "expected", List.of("a"), "verdict", "correct", "reasons", List.of(), "score", 1,
                        "trackMistake", true)));
    }

    @Test
    @TestSecurity(user = "alice")
    void aliceSavesHerAttempt() {
        given().contentType(ContentType.JSON).body(attempt()).when().post("/api/attempts").then().statusCode(201);
        given().queryParam("scope", SCOPE).when().get("/api/attempts").then().statusCode(200).body("$", hasSize(1));
    }

    @Test
    @TestSecurity(user = "alice")
    void aliceSeesHerBestScorePerScope() {
        given().contentType(ContentType.JSON).body(attempt()).when().post("/api/attempts").then().statusCode(201);
        given().when().get("/api/progress/scopes").then().statusCode(200)
                .body("find { it.scope == 'lesson:isolation' }.attempts", org.hamcrest.Matchers.greaterThanOrEqualTo(2))
                .body("find { it.scope == 'lesson:isolation' }.bestPercent", org.hamcrest.Matchers.equalTo(100.0f));
    }

    @Test
    @TestSecurity(user = "bob")
    void bobDoesNotSeeOtherUsersAttempts() {
        given().queryParam("scope", SCOPE).when().get("/api/attempts").then().statusCode(200).body("$", empty());
        given().when().get("/api/progress/scopes").then().statusCode(200).body("scope", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem(SCOPE)));
    }
}
