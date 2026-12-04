package br.com.deutsch;

import br.com.deutsch.service.UserDirectory;
import br.com.deutsch.service.UserDirectory.DirectoryUser;
import io.quarkus.test.InjectMock;
import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.mockito.Mockito.when;

@QuarkusTest
@QuarkusTestResource(DynamoLocalResource.class)
@TestMethodOrder(MethodOrderer.MethodName.class)
class UnlockApiTest {

    private static final Instant CREATED = Instant.parse("2026-11-05T10:00:00Z");

    @InjectMock
    UserDirectory directory;

    @BeforeEach
    void pool() {
        when(directory.configured()).thenReturn(true);
        when(directory.list()).thenReturn(List.of(
                new DirectoryUser("owner-name", "sub-owner", "owner@example.com", "CONFIRMED", true, CREATED, true),
                new DirectoryUser("dora-name", "sub-dora", "dora@example.com", "CONFIRMED", true, CREATED, false),
                new DirectoryUser("eva-name", "sub-eva", "eva@example.com", "CONFIRMED", true, CREATED, false)));
    }

    @Test
    @TestSecurity(user = "sub-dora")
    void a_nothingIsReleasedAtFirst() {
        given().when().get("/api/me/unlocks").then().statusCode(200).body("all", equalTo(false)).body("lessons", empty());
    }

    @Test
    @TestSecurity(user = "sub-dora")
    void b_aNormalUserCannotReleaseLessons() {
        given().contentType(ContentType.JSON).body(Map.of("all", true, "lessons", List.of()))
                .when().put("/api/admin/users/sub-dora/unlocks").then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void c_theAdminReleasesSomeLessons() {
        given().contentType(ContentType.JSON).body(Map.of("all", false, "lessons", List.of("l05", "l03", "l05")))
                .when().put("/api/admin/users/sub-dora/unlocks")
                .then().statusCode(200).body("all", equalTo(false)).body("lessons", contains("l03", "l05"));
        given().contentType(ContentType.JSON).body(Map.of("all", true, "lessons", List.of()))
                .when().put("/api/admin/users/sub-eva/unlocks").then().statusCode(200).body("all", equalTo(true));
        given().when().get("/api/admin/users").then().statusCode(200)
                .body("find { it.userId == 'sub-dora' }.unlocks.lessons", contains("l03", "l05"))
                .body("find { it.userId == 'sub-eva' }.unlocks.all", equalTo(true))
                .body("find { it.userId == 'sub-owner' }.unlocks.all", equalTo(false));
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void c_rejectsUnknownUsersAndBadIds() {
        given().contentType(ContentType.JSON).body(Map.of("all", true, "lessons", List.of()))
                .when().put("/api/admin/users/sub-nobody/unlocks").then().statusCode(404);
        given().contentType(ContentType.JSON).body(Map.of("all", false, "lessons", List.of("lesson five")))
                .when().put("/api/admin/users/sub-dora/unlocks").then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "sub-dora")
    void d_theUserSeesTheReleasedLessons() {
        given().when().get("/api/me/unlocks").then().statusCode(200).body("all", equalTo(false)).body("lessons", contains("l03", "l05"));
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void e_releasingNothingGoesBackToTheProgression() {
        given().contentType(ContentType.JSON).body(Map.of("all", false, "lessons", List.of()))
                .when().put("/api/admin/users/sub-eva/unlocks").then().statusCode(200).body("all", equalTo(false)).body("lessons", empty());
    }
}
