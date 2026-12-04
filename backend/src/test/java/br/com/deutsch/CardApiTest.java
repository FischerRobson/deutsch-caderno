package br.com.deutsch;

import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;

@QuarkusTest
@QuarkusTestResource(DynamoLocalResource.class)
class CardApiTest {

    private static Map<String, Object> card(String due, int reps, int rating) {
        Map<String, Object> body = new HashMap<>();
        body.put("due", due);
        body.put("stability", 2.3065);
        body.put("difficulty", 2.118);
        body.put("scheduledDays", 0);
        body.put("learningSteps", 1);
        body.put("reps", reps);
        body.put("lapses", 0);
        body.put("state", 1);
        body.put("lastReview", "2026-12-03T20:00:00Z");
        body.put("rating", rating);
        return body;
    }

    private static List<String> ids() {
        return given().when().get("/api/cards").then().statusCode(200).extract().jsonPath().getList("cardId");
    }

    @Test
    void storesTheStateAndKeepsTheFirstReview() {
        String id = "l03.v.hand.fc-de-pt";
        String first = given().contentType(ContentType.JSON).body(card("2026-12-03T20:10:00Z", 1, 3))
                .when().put("/api/cards/" + id)
                .then().statusCode(200)
                .body("cardId", equalTo(id))
                .body("reps", equalTo(1))
                .body("firstReview", notNullValue())
                .extract().path("firstReview");

        given().contentType(ContentType.JSON).body(card("2026-12-15T20:00:00Z", 2, 4))
                .when().put("/api/cards/" + id)
                .then().statusCode(200)
                .body("reps", equalTo(2))
                .body("due", equalTo("2026-12-15T20:00:00Z"))
                .body("firstReview", equalTo(first));

        given().when().get("/api/cards").then().statusCode(200).body("cardId", hasItem(id));
    }

    @Test
    void glossaryIdsWithUmlautsAreAccepted() {
        given().contentType(ContentType.JSON).body(card("2026-12-03T20:10:00Z", 1, 3))
                .when().put("/api/cards/g.bäckerei.fc-pt-de")
                .then().statusCode(200);
    }

    @Test
    void resetForgetsTheCard() {
        String id = "l05.v.mutter.fc-pt-de";
        given().contentType(ContentType.JSON).body(card("2026-12-03T20:10:00Z", 1, 1)).when().put("/api/cards/" + id).then().statusCode(200);
        given().when().delete("/api/cards/" + id).then().statusCode(204);
        org.hamcrest.MatcherAssert.assertThat(ids(), not(hasItem(id)));
    }

    @Test
    void rejectsBadIdsAndRatings() {
        given().contentType(ContentType.JSON).body(card("2026-12-03T20:10:00Z", 1, 3))
                .when().put("/api/cards/not-a-card").then().statusCode(400);
        given().contentType(ContentType.JSON).body(card("2026-12-03T20:10:00Z", 1, 5))
                .when().put("/api/cards/l01.v.eins.fc-de-pt").then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "carol")
    void cardsBelongToTheUser() {
        given().contentType(ContentType.JSON).body(card("2026-12-03T20:10:00Z", 1, 3))
                .when().put("/api/cards/l02.v.carol.fc-de-pt").then().statusCode(200);
        org.hamcrest.MatcherAssert.assertThat(ids(), equalTo(List.of("l02.v.carol.fc-de-pt")));
    }
}
