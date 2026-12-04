package br.com.deutsch.service;

import br.com.deutsch.config.DeutschConfig;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.ClientErrorException;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.WebApplicationException;
import org.jboss.logging.Logger;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DeliveryMediumType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InvalidParameterException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/** The Cognito user pool: who can sign in. Creating a user makes Cognito email the invite with a temporary password. */
@ApplicationScoped
public class UserDirectory {

    private static final Logger LOG = Logger.getLogger(UserDirectory.class);

    public record DirectoryUser(String username, String sub, String email, String status, boolean enabled,
                                Instant created, boolean admin) {
    }

    private final DeutschConfig config;
    private volatile CognitoIdentityProviderClient client;

    public UserDirectory(DeutschConfig config) {
        this.config = config;
    }

    /** False locally, where there is no user pool. */
    public boolean configured() {
        return config.admin().userPoolId().isPresent();
    }

    public List<DirectoryUser> list() {
        return call(() -> {
            Set<String> admins = client().listUsersInGroupPaginator(r -> r.userPoolId(pool()).groupName(config.admin().group()))
                    .users().stream().map(UserType::username).collect(Collectors.toSet());
            return client().listUsersPaginator(r -> r.userPoolId(pool())).users().stream()
                    .map(user -> toUser(user, admins.contains(user.username())))
                    .toList();
        });
    }

    public DirectoryUser find(String username) {
        return list().stream().filter(u -> u.username().equals(username)).findFirst()
                .orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
    }

    /** Creates the user; Cognito emails the invite with a temporary password valid for 7 days. */
    public DirectoryUser invite(String email) {
        return call(() -> {
            UserType user = client().adminCreateUser(r -> r.userPoolId(pool())
                    .username(email)
                    .desiredDeliveryMediums(DeliveryMediumType.EMAIL)
                    .userAttributes(attribute("email", email), attribute("email_verified", "true"))).user();
            return toUser(user, false);
        });
    }

    /** Sends the invite again with a new temporary password. Only for users who never signed in. */
    public void resendInvite(String username) {
        call(() -> client().adminCreateUser(r -> r.userPoolId(pool())
                .username(username)
                .messageAction(MessageActionType.RESEND)
                .desiredDeliveryMediums(DeliveryMediumType.EMAIL)));
    }

    public void setEnabled(String username, boolean enabled) {
        call(() -> enabled
                ? client().adminEnableUser(r -> r.userPoolId(pool()).username(username))
                : client().adminDisableUser(r -> r.userPoolId(pool()).username(username)));
    }

    public void delete(String username) {
        call(() -> client().adminDeleteUser(r -> r.userPoolId(pool()).username(username)));
    }

    private static DirectoryUser toUser(UserType user, boolean admin) {
        return new DirectoryUser(
                user.username(),
                value(user, "sub"),
                value(user, "email"),
                user.userStatusAsString(),
                Boolean.TRUE.equals(user.enabled()),
                user.userCreateDate(),
                admin);
    }

    private static String value(UserType user, String name) {
        return user.attributes().stream().filter(a -> a.name().equals(name)).map(AttributeType::value).findFirst().orElse(null);
    }

    private static AttributeType attribute(String name, String value) {
        return AttributeType.builder().name(name).value(value).build();
    }

    private <T> T call(Supplier<T> action) {
        try {
            return action.get();
        } catch (UsernameExistsException e) {
            throw new ClientErrorException("Já existe um usuário com esse email.", 409);
        } catch (UserNotFoundException e) {
            throw new NotFoundException("Usuário não encontrado.");
        } catch (InvalidParameterException e) {
            throw new BadRequestException(e.awsErrorDetails() == null ? "Pedido inválido." : e.awsErrorDetails().errorMessage());
        } catch (SdkException e) {
            LOG.warn("Cognito call failed", e);
            throw new WebApplicationException("O Cognito não respondeu. Tente de novo.", 502);
        }
    }

    private String pool() {
        return config.admin().userPoolId()
                .orElseThrow(() -> new WebApplicationException("Gestão de usuários indisponível: o Cognito não está configurado neste ambiente.", 503));
    }

    /** Created on first use, so the API starts without a region or credentials configured. */
    private CognitoIdentityProviderClient client() {
        if (client == null) {
            synchronized (this) {
                if (client == null) {
                    client = CognitoIdentityProviderClient.builder().httpClient(UrlConnectionHttpClient.create()).build();
                }
            }
        }
        return client;
    }
}
