package br.com.deutsch.controller;

import br.com.deutsch.dto.VersionInfo;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.config.inject.ConfigProperty;

@Path("/api/version")
@Produces(MediaType.APPLICATION_JSON)
public class VersionController {

    @ConfigProperty(name = "quarkus.application.version")
    String version;

    @GET
    public VersionInfo version() {
        return new VersionInfo(version);
    }
}
