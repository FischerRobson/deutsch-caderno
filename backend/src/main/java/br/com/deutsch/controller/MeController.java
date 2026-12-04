package br.com.deutsch.controller;

import br.com.deutsch.dto.Me;
import br.com.deutsch.dto.Unlocks;
import br.com.deutsch.security.CurrentUser;
import br.com.deutsch.store.UnlockStore;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.SecurityContext;

@Path("/api/me")
@Produces(MediaType.APPLICATION_JSON)
public class MeController {

    private final CurrentUser user;
    private final UnlockStore unlocks;

    public MeController(CurrentUser user, UnlockStore unlocks) {
        this.user = user;
        this.unlocks = unlocks;
    }

    /** Called when the site opens: it records the access and tells the site whether to show the admin area. */
    @GET
    public Me me(@Context SecurityContext security) {
        return new Me(user.id(security), user.isAdmin(security));
    }

    /** Lessons the admin released for this user, on top of the lesson progression. */
    @GET
    @Path("/unlocks")
    public Unlocks unlocks(@Context SecurityContext security) {
        return unlocks.get(user.id(security));
    }
}
