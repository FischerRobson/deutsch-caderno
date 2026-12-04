package br.com.deutsch.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Lessons the admin released for a user on top of the normal progression. {@code all}: every lesson, including ones
 * added later. {@code lessons}: lesson ids such as {@code l05}.
 */
public record Unlocks(
        boolean all,
        @NotNull @Size(max = 100) List<@NotNull @Pattern(regexp = "l\\d{2,3}", message = "must be a lesson id like l05") String> lessons) {

    public static final Unlocks NONE = new Unlocks(false, List.of());
}
