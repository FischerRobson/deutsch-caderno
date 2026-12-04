package br.com.deutsch.dto.admin;

import java.time.Instant;

/**
 * A user of the pool with what the site knows about them. {@code status} is Cognito's: FORCE_CHANGE_PASSWORD until the
 * first sign-in, then CONFIRMED. {@code lastSeen} is the latest of the recorded activity, attempts and card reviews.
 */
public record AdminUser(
        String username,
        String userId,
        String email,
        String status,
        boolean enabled,
        boolean admin,
        boolean you,
        Instant created,
        Instant firstSeen,
        Instant lastSeen,
        long attempts,
        long cards,
        long reviews,
        long translations) {
}
