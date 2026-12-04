package br.com.deutsch;

import br.com.deutsch.dto.admin.CostReport;
import br.com.deutsch.dto.admin.MetricValue;
import br.com.deutsch.service.CloudInsights;
import br.com.deutsch.service.UserDirectory;
import br.com.deutsch.service.UserDirectory.DirectoryUser;
import io.quarkus.test.InjectMock;
import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@QuarkusTest
@QuarkusTestResource(DynamoLocalResource.class)
class AdminApiTest {

    private static final Instant CREATED = Instant.parse("2026-11-05T10:00:00Z");
    private static final DirectoryUser OWNER = new DirectoryUser("owner-name", "sub-owner", "owner@example.com", "CONFIRMED", true, CREATED, true);
    private static final DirectoryUser ANA = new DirectoryUser("ana-name", "sub-ana", "ana@example.com", "FORCE_CHANGE_PASSWORD", true, CREATED, false);
    private static final DirectoryUser BRUNO = new DirectoryUser("bruno-name", "sub-bruno", "bruno@example.com", "CONFIRMED", true, CREATED, false);

    @InjectMock
    UserDirectory directory;

    @InjectMock
    CloudInsights insights;

    @BeforeEach
    void pool() {
        when(directory.configured()).thenReturn(true);
        when(directory.list()).thenReturn(List.of(ANA, OWNER, BRUNO));
        when(directory.find("owner-name")).thenReturn(OWNER);
        when(directory.find("ana-name")).thenReturn(ANA);
        when(directory.find("bruno-name")).thenReturn(BRUNO);
    }

    @Test
    @TestSecurity(user = "sub-bruno")
    void aNormalUserIsNotAdmin() {
        given().when().get("/api/me").then().statusCode(200).body("userId", equalTo("sub-bruno")).body("admin", equalTo(false));
        given().when().get("/api/admin/users").then().statusCode(403);
        given().when().get("/api/admin/costs").then().statusCode(403);
        given().when().get("/api/admin/metrics").then().statusCode(403);
        given().contentType(ContentType.JSON).body(Map.of("email", "x@example.com")).when().post("/api/admin/users").then().statusCode(403);
        verify(directory, never()).invite(anyString());
    }

    @Test
    void theOpenLocalUserIsNotAdminUnlessConfigured() {
        given().when().get("/api/me").then().statusCode(200).body("admin", equalTo(false));
        given().when().get("/api/admin/users").then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void theAdminSeesEveryUserAdminsFirst() {
        given().when().get("/api/me").then().statusCode(200).body("admin", equalTo(true));
        given().when().get("/api/admin/users").then().statusCode(200)
                .body("$", hasSize(3))
                .body("[0].email", equalTo("owner@example.com"))
                .body("[0].admin", equalTo(true))
                .body("[0].you", equalTo(true))
                .body("[0].lastSeen", notNullValue())
                .body("[1].you", equalTo(false))
                .body("[1].attempts", equalTo(0));
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void invitesANewUserWithANormalisedEmail() {
        when(directory.invite("nova@example.com"))
                .thenReturn(new DirectoryUser("nova-name", "sub-nova", "nova@example.com", "FORCE_CHANGE_PASSWORD", true, CREATED, false));
        given().contentType(ContentType.JSON).body(Map.of("email", "  Nova@Example.com ".trim()))
                .when().post("/api/admin/users")
                .then().statusCode(201)
                .body("email", equalTo("nova@example.com"))
                .body("status", equalTo("FORCE_CHANGE_PASSWORD"))
                .body("admin", equalTo(false));
        given().contentType(ContentType.JSON).body(Map.of("email", "not-an-email"))
                .when().post("/api/admin/users")
                .then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void adminsCannotBeDisabledOrDeleted() {
        given().when().post("/api/admin/users/owner-name/disable").then().statusCode(403);
        given().when().delete("/api/admin/users/owner-name").then().statusCode(403);
        verify(directory, never()).setEnabled(anyString(), anyBoolean());
        verify(directory, never()).delete(anyString());

        given().when().post("/api/admin/users/bruno-name/disable").then().statusCode(204);
        given().when().post("/api/admin/users/bruno-name/enable").then().statusCode(204);
        given().when().delete("/api/admin/users/bruno-name").then().statusCode(204);
        verify(directory).setEnabled("bruno-name", false);
        verify(directory).setEnabled("bruno-name", true);
        verify(directory).delete("bruno-name");
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void resendsOnlyToUsersWhoNeverSignedIn() {
        given().when().post("/api/admin/users/ana-name/resend").then().statusCode(204);
        given().when().post("/api/admin/users/bruno-name/resend").then().statusCode(400);
        verify(directory).resendInvite("ana@example.com");
        verify(directory, never()).resendInvite("bruno@example.com");
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void costsAreCachedUntilRefreshed() {
        when(insights.costs()).thenReturn(new CostReport(List.of(new CostReport.Month("2026-12", new BigDecimal("1.23"), "USD", true,
                List.of(new CostReport.Service("AWS Lambda", new BigDecimal("1.23"))))), Instant.now()));
        given().when().get("/api/admin/costs").then().statusCode(200)
                .body("months[0].total", equalTo(1.23f))
                .body("months[0].services[0].service", equalTo("AWS Lambda"));
        given().when().get("/api/admin/costs").then().statusCode(200).body("months[0].month", equalTo("2026-12"));
        verify(insights, times(1)).costs();
        given().queryParam("refresh", true).when().get("/api/admin/costs").then().statusCode(200);
        verify(insights, times(2)).costs();
    }

    @Test
    @TestSecurity(user = "sub-owner", roles = "admin")
    void metricsAcceptOnlyKnownPeriods() {
        when(insights.metrics(7)).thenReturn(List.of(new MetricValue("invocations", "Chamadas", 42, "count")));
        given().queryParam("days", 7).when().get("/api/admin/metrics").then().statusCode(200).body("[0].value", equalTo(42.0f));
        given().queryParam("days", 5).when().get("/api/admin/metrics").then().statusCode(400);
    }
}
