package br.com.deutsch.controller;

import br.com.deutsch.dto.ErrorResponse;
import jakarta.validation.ConstraintViolationException;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;
import org.jboss.resteasy.reactive.server.ServerExceptionMapper;

import java.util.stream.Collectors;

public class ErrorMappers {

    private static final Logger LOG = Logger.getLogger(ErrorMappers.class);

    @ServerExceptionMapper
    public Response validation(ConstraintViolationException e) {
        String message = e.getConstraintViolations().stream()
                .map(v -> lastNode(v.getPropertyPath().toString()) + ": " + v.getMessage())
                .sorted()
                .collect(Collectors.joining("; "));
        return json(Response.Status.BAD_REQUEST, message);
    }

    @ServerExceptionMapper
    public Response web(WebApplicationException e) {
        return json(Response.Status.fromStatusCode(e.getResponse().getStatus()), e.getMessage());
    }

    @ServerExceptionMapper
    public Response unexpected(RuntimeException e) {
        LOG.error("Unexpected error", e);
        return json(Response.Status.INTERNAL_SERVER_ERROR, "Unexpected error");
    }

    private static Response json(Response.Status status, String message) {
        return Response.status(status).type(MediaType.APPLICATION_JSON).entity(new ErrorResponse(message)).build();
    }

    private static String lastNode(String path) {
        int dot = path.indexOf('.');
        return dot == -1 ? path : path.substring(dot + 1);
    }
}
