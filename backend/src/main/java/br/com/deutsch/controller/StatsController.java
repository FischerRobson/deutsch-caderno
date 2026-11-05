package br.com.deutsch.controller;

import br.com.deutsch.dto.Mistake;
import br.com.deutsch.dto.TagStat;
import br.com.deutsch.security.CurrentUser;
import br.com.deutsch.service.AttemptService;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.SecurityContext;

import java.util.List;

@Path("/api")
@Produces(MediaType.APPLICATION_JSON)
public class StatsController {

    private final AttemptService service;
    private final CurrentUser user;

    public StatsController(AttemptService service, CurrentUser user) {
        this.service = service;
        this.user = user;
    }

    @GET
    @Path("/stats/tags")
    public List<TagStat> tags(@Context SecurityContext security) {
        return service.tagStats(user.id(security));
    }

    @GET
    @Path("/mistakes")
    public List<Mistake> mistakes(@QueryParam("tag") String tag, @Context SecurityContext security) {
        return service.mistakes(user.id(security), AttemptController.blankToNull(tag));
    }

    @DELETE
    @Path("/mistakes/{itemId}")
    public void dismiss(@PathParam("itemId") String itemId, @Context SecurityContext security) {
        service.dismissMistake(user.id(security), itemId);
    }
}
