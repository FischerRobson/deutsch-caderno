package br.com.deutsch.service;

import br.com.deutsch.dto.admin.AdminUser;
import br.com.deutsch.dto.admin.CostReport;
import br.com.deutsch.store.ActivityStore;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.ForbiddenException;

import java.io.UncheckedIOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

@ApplicationScoped
public class AdminService {

    /** Cost Explorer charges each call, and its data changes a few times a day. */
    static final Duration COST_CACHE = Duration.ofHours(6);
    private static final String COSTS = "COSTS";

    private final UserDirectory directory;
    private final ActivityStore activity;
    private final CloudInsights insights;
    private final ObjectMapper mapper;
    Clock clock = Clock.systemUTC();

    public AdminService(UserDirectory directory, ActivityStore activity, CloudInsights insights, ObjectMapper mapper) {
        this.directory = directory;
        this.activity = activity;
        this.insights = insights;
        this.mapper = mapper;
    }

    /**
     * Every user of the pool with their activity. Locally, without a pool, the users who used the API so far.
     * Admins first, then by last access.
     */
    public List<AdminUser> users(String currentUserId) {
        Map<String, ActivityStore.Activity> seen = new HashMap<>();
        activity.all().forEach(a -> seen.put(a.userId(), a));
        List<AdminUser> users = new ArrayList<>();
        if (directory.configured()) {
            for (var user : directory.list()) {
                users.add(user(user.username(), user.sub(), user.email(), user.status(), user.enabled(), user.admin(),
                        user.created(), seen.get(user.sub()), currentUserId));
            }
        } else {
            for (var a : seen.values()) {
                users.add(user(a.userId(), a.userId(), null, "LOCAL", true, a.userId().equals(currentUserId), null, a, currentUserId));
            }
        }
        users.sort(Comparator.comparing(AdminUser::admin).reversed()
                .thenComparing(AdminUser::lastSeen, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(AdminUser::created, Comparator.nullsLast(Comparator.reverseOrder())));
        return users;
    }

    private AdminUser user(String username, String userId, String email, String status, boolean enabled, boolean admin,
                           Instant created, ActivityStore.Activity seen, String currentUserId) {
        ActivityStore.Usage usage = userId == null ? new ActivityStore.Usage(0, null, 0, 0, null) : activity.usage(userId);
        Instant lastSeen = Stream.of(seen == null ? null : seen.lastSeen(), usage.lastAttempt(), usage.lastReview())
                .filter(Objects::nonNull).max(Comparator.naturalOrder()).orElse(null);
        return new AdminUser(username, userId, email, status, enabled, admin, Objects.equals(userId, currentUserId), created,
                seen == null ? null : seen.firstSeen(), lastSeen, usage.attempts(), usage.cards(), usage.reviews(),
                seen == null ? 0 : seen.translations());
    }

    public AdminUser invite(String email, String currentUserId) {
        var created = directory.invite(email.trim().toLowerCase(Locale.ROOT));
        return user(created.username(), created.sub(), created.email(), created.status(), created.enabled(), false,
                created.created(), null, currentUserId);
    }

    public void resendInvite(String username) {
        var user = directory.find(username);
        if (!"FORCE_CHANGE_PASSWORD".equals(user.status())) {
            throw new BadRequestException("Esse usuário já entrou no site: não há convite para reenviar.");
        }
        directory.resendInvite(username);
    }

    public void setEnabled(String username, boolean enabled, String currentUserId) {
        guard(username, currentUserId);
        directory.setEnabled(username, enabled);
    }

    /** Removes the login only. The user's study data stays in the table. */
    public void delete(String username, String currentUserId) {
        guard(username, currentUserId);
        directory.delete(username);
    }

    /** Admins (you included) cannot be disabled or deleted here: that would lock the site's owner out. */
    private void guard(String username, String currentUserId) {
        var user = directory.find(username);
        if (user.admin() || Objects.equals(user.sub(), currentUserId)) {
            throw new ForbiddenException("Administradores não podem ser desativados nem excluídos por aqui.");
        }
    }

    public CostReport costs(boolean refresh) {
        Instant now = clock.instant();
        if (!refresh) {
            var cached = activity.cached(COSTS);
            if (cached.isPresent() && cached.get().fetchedAt().plus(COST_CACHE).isAfter(now)) {
                return read(cached.get().json());
            }
        }
        CostReport report = insights.costs();
        activity.cache(COSTS, write(report), report.fetchedAt());
        return report;
    }

    private CostReport read(String json) {
        try {
            return mapper.readValue(json, CostReport.class);
        } catch (JsonProcessingException e) {
            throw new UncheckedIOException(e);
        }
    }

    private String write(CostReport report) {
        try {
            return mapper.writeValueAsString(report);
        } catch (JsonProcessingException e) {
            throw new UncheckedIOException(e);
        }
    }
}
