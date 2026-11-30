package br.com.deutsch.controller;

import br.com.deutsch.dto.TranslateInput;
import br.com.deutsch.dto.TranslateResult;
import br.com.deutsch.service.TranslationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

@Path("/api/translate")
@Produces(MediaType.APPLICATION_JSON)
public class TranslateController {

    private final TranslationService service;

    public TranslateController(TranslationService service) {
        this.service = service;
    }

    @POST
    public TranslateResult translate(@Valid @NotNull TranslateInput input) {
        if (input.from().equals(input.to())) {
            throw new BadRequestException("from and to must be different");
        }
        String text = input.text().trim();
        String translation = service.translate(text, input.from(), input.to());
        return new TranslateResult(text, input.from(), input.to(), translation);
    }
}
