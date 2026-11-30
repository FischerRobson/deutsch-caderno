package br.com.deutsch.service;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.WebApplicationException;
import org.jboss.logging.Logger;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.services.translate.TranslateClient;
import software.amazon.awssdk.services.translate.model.TranslateTextRequest;

/** Free translation with Amazon Translate. Nothing is stored: the text only goes to AWS and back. */
@ApplicationScoped
public class TranslationService {

    private static final Logger LOG = Logger.getLogger(TranslationService.class);

    private volatile TranslateClient client;

    public String translate(String text, String from, String to) {
        try {
            return client().translateText(TranslateTextRequest.builder()
                            .text(text)
                            .sourceLanguageCode(from)
                            .targetLanguageCode(to)
                            .build())
                    .translatedText();
        } catch (SdkException e) {
            LOG.warn("Amazon Translate failed", e);
            throw new WebApplicationException("Tradução indisponível no momento.", 502);
        }
    }

    /** Created on first use, so the API starts even without a region or credentials configured. */
    private TranslateClient client() {
        if (client == null) {
            synchronized (this) {
                if (client == null) {
                    client = TranslateClient.builder().httpClient(UrlConnectionHttpClient.create()).build();
                }
            }
        }
        return client;
    }
}
