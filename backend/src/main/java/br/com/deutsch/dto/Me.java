package br.com.deutsch.dto;

/** The signed-in user as the API sees them. */
public record Me(String userId, boolean admin) {
}
