package br.com.deutsch.config;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;

import java.util.Optional;

@ConfigMapping(prefix = "deutsch")
public interface DeutschConfig {

    Storage storage();

    Auth auth();

    Admin admin();

    interface Storage {
        String table();

        boolean createTable();
    }

    interface Auth {
        boolean open();

        String localUser();

        /** With {@code open}, whether the local user counts as admin. */
        @WithDefault("false")
        boolean localAdmin();
    }

    interface Admin {
        /** Cognito group whose members are admins (the access token's {@code cognito:groups}). */
        @WithDefault("admin")
        String group();

        /** Cognito user pool the admin area manages. Empty locally: user management answers 503. */
        Optional<String> userPoolId();

        /** Lambda function whose metrics the admin area shows. Lambda sets AWS_LAMBDA_FUNCTION_NAME. */
        Optional<String> functionName();
    }
}
