package br.com.deutsch.controller;

import br.com.deutsch.dto.Unlocks;
import br.com.deutsch.dto.admin.AdminUser;
import br.com.deutsch.dto.admin.CostReport;
import br.com.deutsch.dto.admin.InviteInput;
import br.com.deutsch.dto.admin.MetricValue;
import br.com.deutsch.security.CurrentUser;
import br.com.deutsch.service.AdminService;
import br.com.deutsch.service.CloudInsights;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.SecurityContext;

import java.util.List;

/** Admin area: users, metrics and costs. Every endpoint answers 403 to users outside the admin group. */
@Path("/api/admin")
@Produces(MediaType.APPLICATION_JSON)
public class AdminController {

    private final AdminService service;
    private final CloudInsights insights;
    private final CurrentUser user;

    public AdminController(AdminService service, CloudInsights insights, CurrentUser user) {
        this.service = service;
        this.insights = insights;
        this.user = user;
    }

    @GET
    @Path("/users")
    public List<AdminUser> users(@Context SecurityContext security) {
        return service.users(user.requireAdmin(security));
    }

    @POST
    @Path("/users")
    public Response invite(@Valid @NotNull InviteInput input, @Context SecurityContext security) {
        AdminUser created = service.invite(input.email(), user.requireAdmin(security));
        return Response.status(Response.Status.CREATED).entity(created).build();
    }

    @POST
    @Path("/users/{username}/resend")
    public void resend(@PathParam("username") String username, @Context SecurityContext security) {
        user.requireAdmin(security);
        service.resendInvite(username);
    }

    @POST
    @Path("/users/{username}/disable")
    public void disable(@PathParam("username") String username, @Context SecurityContext security) {
        service.setEnabled(username, false, user.requireAdmin(security));
    }

    @POST
    @Path("/users/{username}/enable")
    public void enable(@PathParam("username") String username, @Context SecurityContext security) {
        service.setEnabled(username, true, user.requireAdmin(security));
    }

    @DELETE
    @Path("/users/{username}")
    public void delete(@PathParam("username") String username, @Context SecurityContext security) {
        service.delete(username, user.requireAdmin(security));
    }

    /** {@code userId} is the user's sub. Nothing released (all false, no lessons) goes back to the normal progression. */
    @PUT
    @Path("/users/{userId}/unlocks")
    public Unlocks unlocks(@PathParam("userId") String userId, @Valid @NotNull Unlocks input, @Context SecurityContext security) {
        return service.setUnlocks(userId, input, user.requireAdmin(security));
    }

    @GET
    @Path("/metrics")
    public List<MetricValue> metrics(@QueryParam("days") @DefaultValue("7") int days, @Context SecurityContext security) {
        user.requireAdmin(security);
        if (days != 1 && days != 7 && days != 30) {
            throw new BadRequestException("days must be 1, 7 or 30");
        }
        return insights.metrics(days);
    }

    @GET
    @Path("/costs")
    public CostReport costs(@QueryParam("refresh") @DefaultValue("false") boolean refresh, @Context SecurityContext security) {
        user.requireAdmin(security);
        return service.costs(refresh);
    }
}
