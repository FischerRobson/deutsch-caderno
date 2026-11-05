package br.com.deutsch;

import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;

@QuarkusTest
@QuarkusTestResource(DynamoLocalResource.class)
class AttemptApiTest {

    private static Map<String, Object> answer(String itemId, String exerciseId, String verdict, double score, List<String> tags, boolean track) {
        return Map.of(
                "itemId", itemId,
                "exerciseId", exerciseId,
                "tags", tags,
                "given", List.of("x"),
                "expected", List.of("y"),
                "verdict", verdict,
                "reasons", List.of(),
                "score", score,
                "trackMistake", track);
    }

    private static Map<String, Object> attempt(String scope, List<Map<String, Object>> answers) {
        return Map.of(
                "scope", scope,
                "title", "Test",
                "startedAt", "2026-11-04T20:00:00Z",
                "finishedAt", "2026-11-04T20:10:00Z",
                "answers", answers);
    }

    private static String post(Map<String, Object> body) {
        return given().contentType(ContentType.JSON).body(body)
                .when().post("/api/attempts")
                .then().statusCode(201)
                .extract().path("id");
    }

    @Test
    void versionMatchesPom() {
        given().when().get("/api/version").then().statusCode(200).body("version", notNullValue());
    }

    @Test
    void summarizesScoresPerExercise() {
        String scope = "lesson:" + unique();
        given().contentType(ContentType.JSON)
                .body(attempt(scope, List.of(
                        answer("a.1", "a", "correct", 1, List.of("t1"), true),
                        answer("a.2", "a", "almost", 0.5, List.of("t1"), true),
                        answer("b.1", "b", "wrong", 0, List.of("t2"), true),
                        answer("b.2", "b", "correct", 1, List.of(), true))))
                .when().post("/api/attempts")
                .then().statusCode(201)
                .body("items", equalTo(4))
                .body("score", equalTo(2.5f))
                .body("percent", equalTo(62.5f))
                .body("exercises.exerciseId", contains("a", "b"))
                .body("exercises.percent", contains(75.0f, 50.0f));
    }

    @Test
    void listsAttemptsOfAScopeNewestFirstAndKeepsAnswers() throws InterruptedException {
        String scope = "lesson:" + unique();
        String first = post(attempt(scope, List.of(answer("a.1", "a", "wrong", 0, List.of(), true))));
        Thread.sleep(5);
        String second = post(attempt(scope, List.of(answer("a.1", "a", "correct", 1, List.of(), true))));

        given().queryParam("scope", scope).when().get("/api/attempts")
                .then().statusCode(200)
                .body("id", contains(second, first))
                .body("percent", contains(100.0f, 0.0f))
                .body("[0].answers", equalTo(null));

        given().when().get("/api/attempts/" + first)
                .then().statusCode(200)
                .body("answers", hasSize(1))
                .body("answers[0].verdict", equalTo("wrong"));

        given().queryParam("scope", scope).when().get("/api/progress/timeline")
                .then().statusCode(200)
                .body("attemptId", contains(first, second));
    }

    @Test
    void tracksTagStatsAndMistakes() {
        String tag = "tag-" + unique();
        String item = "item-" + unique();
        post(attempt("lesson:l01", List.of(
                answer(item, "x", "wrong", 0, List.of(tag), true),
                answer(item + "-n", "numbers.to-words", "wrong", 0, List.of(tag), false))));

        given().when().get("/api/stats/tags")
                .then().statusCode(200)
                .body("find { it.tag == '" + tag + "' }.seen", equalTo(2))
                .body("find { it.tag == '" + tag + "' }.wrong", equalTo(2))
                .body("find { it.tag == '" + tag + "' }.errorRate", equalTo(100.0f));

        given().queryParam("tag", tag).when().get("/api/mistakes")
                .then().statusCode(200)
                .body("itemId", contains(item));

        post(attempt("lesson:l01", List.of(answer(item, "x", "correct", 1, List.of(tag), true))));

        given().queryParam("tag", tag).when().get("/api/mistakes")
                .then().statusCode(200)
                .body("itemId", not(hasItem(item)));
    }

    @Test
    void rejectsInvalidAttempts() {
        given().contentType(ContentType.JSON).body(attempt("lesson:l01", List.of()))
                .when().post("/api/attempts")
                .then().statusCode(400)
                .body("message", containsString("answers"));

        given().contentType(ContentType.JSON)
                .body(attempt("Not A Scope", List.of(answer("a", "a", "correct", 1, List.of(), true))))
                .when().post("/api/attempts")
                .then().statusCode(400);

        given().contentType(ContentType.JSON)
                .body(attempt("lesson:l01", List.of(answer("a", "a", "maybe", 1, List.of(), true))))
                .when().post("/api/attempts")
                .then().statusCode(400);
    }

    @Test
    void returns404ForUnknownAttempt() {
        given().when().get("/api/attempts/does-not-exist").then().statusCode(404);
    }

    private static String unique() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}
