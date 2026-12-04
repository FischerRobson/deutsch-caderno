package br.com.deutsch.controller;

import br.com.deutsch.dto.TranslateInput;
import br.com.deutsch.dto.TranslateResult;
import br.com.deutsch.security.CurrentUser;
import br.com.deutsch.service.TranslationService;
import br.com.deutsch.store.ActivityStore;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.SecurityContext;

@Path("/api/translate")
@Produces(MediaType.APPLICATION_JSON)
public class TranslateController {

    private final TranslationService service;
    private final CurrentUser user;
    private final ActivityStore activity;

    public TranslateController(TranslationService service, CurrentUser user, ActivityStore activity) {
        this.service = service;
        this.user = user;
        this.activity = activity;
    }

    @POST
    public TranslateResult translate(@Valid @NotNull TranslateInput input, @Context SecurityContext security) {
        String userId = user.id(security);
        if (input.from().equals(input.to())) {
            throw new BadRequestException("from and to must be different");
        }
        String text = input.text().trim();
        String translation = service.translate(text, input.from(), input.to());
        activity.countTranslation(userId);
        return new TranslateResult(text, input.from(), input.to(), translation);
    }
}
