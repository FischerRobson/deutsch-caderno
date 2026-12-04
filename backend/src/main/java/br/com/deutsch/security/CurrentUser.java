package br.com.deutsch.security;

import br.com.deutsch.config.DeutschConfig;
import br.com.deutsch.store.ActivityStore;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.ForbiddenException;
import jakarta.ws.rs.NotAuthorizedException;
import jakarta.ws.rs.core.SecurityContext;

@ApplicationScoped
public class CurrentUser {

    private final DeutschConfig config;
    private final ActivityStore activity;

    public CurrentUser(DeutschConfig config, ActivityStore activity) {
        this.config = config;
        this.activity = activity;
    }

    /** The signed-in user's id ({@code sub}). Also records that the user was active. */
    public String id(SecurityContext securityContext) {
        String id = resolve(securityContext);
        activity.touch(id);
        return id;
    }

    public boolean isAdmin(SecurityContext securityContext) {
        if (signedIn(securityContext)) {
            return securityContext.isUserInRole(config.admin().group());
        }
        return config.auth().open() && config.auth().localAdmin();
    }

    /** The user's id, or 403 when the user is not an admin. */
    public String requireAdmin(SecurityContext securityContext) {
        String id = id(securityContext);
        if (!isAdmin(securityContext)) {
            throw new ForbiddenException("Só o administrador pode acessar esta área.");
        }
        return id;
    }

    private String resolve(SecurityContext securityContext) {
        if (signedIn(securityContext)) {
            return securityContext.getUserPrincipal().getName();
        }
        if (config.auth().open()) {
            return config.auth().localUser();
        }
        throw new NotAuthorizedException("Bearer");
    }

    private static boolean signedIn(SecurityContext securityContext) {
        var principal = securityContext == null ? null : securityContext.getUserPrincipal();
        return principal != null && principal.getName() != null && !principal.getName().isBlank();
    }
}
