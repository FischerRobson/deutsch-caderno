package br.com.deutsch.security;

import br.com.deutsch.config.DeutschConfig;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.NotAuthorizedException;
import jakarta.ws.rs.core.SecurityContext;

@ApplicationScoped
public class CurrentUser {

    private final DeutschConfig config;

    public CurrentUser(DeutschConfig config) {
        this.config = config;
    }

    public String id(SecurityContext securityContext) {
        var principal = securityContext == null ? null : securityContext.getUserPrincipal();
        if (principal != null && principal.getName() != null && !principal.getName().isBlank()) {
            return principal.getName();
        }
        if (config.auth().open()) {
            return config.auth().localUser();
        }
        throw new NotAuthorizedException("Bearer");
    }
}
