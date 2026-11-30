package br.com.deutsch;

import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import br.com.deutsch.service.TranslationService;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@QuarkusTest
class TranslateApiTest {

    @InjectMock
    TranslationService translation;

    private static Map<String, String> body(String text, String from, String to) {
        return Map.of("text", text, "from", from, "to", to);
    }

    @Test
    void translatesGermanToPortuguese() {
        when(translation.translate("Ich habe Hunger.", "de", "pt")).thenReturn("Estou com fome.");

        given().contentType(ContentType.JSON).body(body("  Ich habe Hunger.  ", "de", "pt"))
                .when().post("/api/translate")
                .then().statusCode(200)
                .body("text", equalTo("Ich habe Hunger."))
                .body("from", equalTo("de"))
                .body("to", equalTo("pt"))
                .body("translation", equalTo("Estou com fome."));
    }

    @Test
    void translatesPortugueseToGerman() {
        when(translation.translate("Eu moro em Berlim.", "pt", "de")).thenReturn("Ich wohne in Berlin.");

        given().contentType(ContentType.JSON).body(body("Eu moro em Berlim.", "pt", "de"))
                .when().post("/api/translate")
                .then().statusCode(200)
                .body("translation", equalTo("Ich wohne in Berlin."));
    }

    @Test
    void rejectsSameLanguageWithoutCallingAws() {
        given().contentType(ContentType.JSON).body(body("Hallo", "de", "de"))
                .when().post("/api/translate")
                .then().statusCode(400)
                .body("message", containsString("must be different"));
        verify(translation, never()).translate(anyString(), anyString(), anyString());
    }

    @Test
    void rejectsUnsupportedLanguage() {
        given().contentType(ContentType.JSON).body(body("Hola", "es", "pt"))
                .when().post("/api/translate")
                .then().statusCode(400)
                .body("message", containsString("must be de or pt"));
    }

    @Test
    void rejectsEmptyText() {
        given().contentType(ContentType.JSON).body(body("   ", "de", "pt"))
                .when().post("/api/translate")
                .then().statusCode(400);
        verify(translation, never()).translate(anyString(), anyString(), anyString());
    }

    @Test
    void rejectsTextOverTheLimit() {
        given().contentType(ContentType.JSON).body(body("a".repeat(1001), "de", "pt"))
                .when().post("/api/translate")
                .then().statusCode(400)
                .body("message", containsString("1000"));
    }
}
