package br.com.deutsch.controller;

import br.com.deutsch.dto.CardInput;
import br.com.deutsch.dto.CardView;
import br.com.deutsch.security.CurrentUser;
import br.com.deutsch.store.CardStore;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.SecurityContext;

import java.time.Clock;
import java.util.Comparator;
import java.util.List;

/** Flashcards: the browser schedules with FSRS; the API keeps each card's state and a log of reviews. */
@Path("/api/cards")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class CardController {

    /** A vocabulary or glossary entry id plus the direction: `l03.v.hand.fc-de-pt`. */
    static final String CARD_ID = "[\\p{L}\\p{N}._-]{1,80}\\.fc-(de-pt|pt-de)";

    private final CardStore store;
    private final CurrentUser user;
    private final Clock clock = Clock.systemUTC();

    public CardController(CardStore store, CurrentUser user) {
        this.store = store;
        this.user = user;
    }

    @GET
    public List<CardView> list(@Context SecurityContext security) {
        return store.list(user.id(security)).stream().sorted(Comparator.comparing(CardView::due)).toList();
    }

    @PUT
    @Path("/{cardId}")
    public CardView review(@PathParam("cardId") @Pattern(regexp = CARD_ID) String cardId, @Valid @NotNull CardInput input,
                           @Context SecurityContext security) {
        return store.save(user.id(security), cardId, input, clock.instant());
    }

    /** Forgets a card: it becomes new again. The review log stays. */
    @DELETE
    @Path("/{cardId}")
    public void reset(@PathParam("cardId") @Pattern(regexp = CARD_ID) String cardId, @Context SecurityContext security) {
        store.delete(user.id(security), cardId);
    }
}
