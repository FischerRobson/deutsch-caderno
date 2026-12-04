package br.com.deutsch.controller;

import br.com.deutsch.dto.AttemptInput;
import br.com.deutsch.dto.AttemptSummary;
import br.com.deutsch.dto.AttemptView;
import br.com.deutsch.dto.ScopeProgress;
import br.com.deutsch.dto.TimelinePoint;
import br.com.deutsch.security.CurrentUser;
import br.com.deutsch.service.AttemptService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.SecurityContext;

import java.util.List;

@Path("/api")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AttemptController {

    private final AttemptService service;
    private final CurrentUser user;

    public AttemptController(AttemptService service, CurrentUser user) {
        this.service = service;
        this.user = user;
    }

    @POST
    @Path("/attempts")
    public Response save(@Valid @NotNull AttemptInput input, @Context SecurityContext security) {
        AttemptSummary summary = service.save(user.id(security), input);
        return Response.status(Response.Status.CREATED).entity(summary).build();
    }

    @GET
    @Path("/attempts")
    public List<AttemptSummary> list(@QueryParam("scope") String scope, @QueryParam("limit") @DefaultValue("50") int limit,
                                     @Context SecurityContext security) {
        return service.list(user.id(security), blankToNull(scope), limit);
    }

    @GET
    @Path("/attempts/{id}")
    public AttemptView get(@PathParam("id") String id, @Context SecurityContext security) {
        return service.find(user.id(security), id).orElseThrow(() -> new NotFoundException("Attempt not found"));
    }

    @GET
    @Path("/progress/timeline")
    public List<TimelinePoint> timeline(@QueryParam("scope") String scope, @Context SecurityContext security) {
        return service.timeline(user.id(security), blankToNull(scope));
    }

    @GET
    @Path("/progress/scopes")
    public List<ScopeProgress> scopes(@Context SecurityContext security) {
        return service.scopes(user.id(security));
    }

    static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
