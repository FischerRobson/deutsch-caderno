package br.com.deutsch.infra;

import software.amazon.awscdk.App;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;

public final class DeutschApp {

    private DeutschApp() {
    }

    public static void main(String[] args) {
        App app = new App();
        Environment env = Environment.builder()
                .account(System.getenv("CDK_DEFAULT_ACCOUNT"))
                .region(System.getenv().getOrDefault("CDK_DEFAULT_REGION", "us-east-1"))
                .build();

        new GithubDeployStack(app, "deutsch-github", StackProps.builder()
                .env(env)
                .description("GitHub Actions role that deploys deutsch-caderno through the CDK bootstrap roles")
                .build(),
                context(app, "githubOwner"), context(app, "githubRepo"), context(app, "githubEnvironment"),
                optionalContext(app, "githubSubject"));

        new DeutschStack(app, "deutsch-caderno", StackProps.builder()
                .env(env)
                .description("deutsch-caderno: German study site (S3 + CloudFront, HTTP API, Lambda, DynamoDB, Cognito)")
                .build(),
                optionalContext(app, "ownerEmail"));

        Tags.of(app).add("project", "deutsch-caderno");
        app.synth();
    }

    private static String context(App app, String key) {
        Object value = app.getNode().tryGetContext(key);
        if (value == null || value.toString().isBlank()) {
            throw new IllegalArgumentException("Missing CDK context: " + key);
        }
        return value.toString();
    }

    private static String optionalContext(App app, String key) {
        Object value = app.getNode().tryGetContext(key);
        return value == null || value.toString().isBlank() ? null : value.toString();
    }
}
