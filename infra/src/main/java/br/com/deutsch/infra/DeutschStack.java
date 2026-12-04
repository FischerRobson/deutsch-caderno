package br.com.deutsch.infra;

import software.amazon.awscdk.Annotations;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.Fn;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.aws_apigatewayv2_authorizers.HttpJwtAuthorizer;
import software.amazon.awscdk.aws_apigatewayv2_integrations.HttpLambdaIntegration;
import software.amazon.awscdk.services.apigatewayv2.AddRoutesOptions;
import software.amazon.awscdk.services.apigatewayv2.HttpApi;
import software.amazon.awscdk.services.apigatewayv2.HttpMethod;
import software.amazon.awscdk.services.apigatewayv2.HttpNoneAuthorizer;
import software.amazon.awscdk.services.apigatewayv2.HttpStage;
import software.amazon.awscdk.services.apigatewayv2.ThrottleSettings;
import software.amazon.awscdk.services.cloudfront.AllowedMethods;
import software.amazon.awscdk.services.cloudfront.BehaviorOptions;
import software.amazon.awscdk.services.cloudfront.CachePolicy;
import software.amazon.awscdk.services.cloudfront.Distribution;
import software.amazon.awscdk.services.cloudfront.FunctionAssociation;
import software.amazon.awscdk.services.cloudfront.FunctionCode;
import software.amazon.awscdk.services.cloudfront.FunctionEventType;
import software.amazon.awscdk.services.cloudfront.FunctionRuntime;
import software.amazon.awscdk.services.cloudfront.HttpVersion;
import software.amazon.awscdk.services.cloudfront.OriginProtocolPolicy;
import software.amazon.awscdk.services.cloudfront.OriginRequestPolicy;
import software.amazon.awscdk.services.cloudfront.PriceClass;
import software.amazon.awscdk.services.cloudfront.ResponseHeadersPolicy;
import software.amazon.awscdk.services.cloudfront.ViewerProtocolPolicy;
import software.amazon.awscdk.services.cloudfront.origins.HttpOrigin;
import software.amazon.awscdk.services.cloudfront.origins.S3BucketOrigin;
import software.amazon.awscdk.services.cognito.AccountRecovery;
import software.amazon.awscdk.services.cognito.AuthFlow;
import software.amazon.awscdk.services.cognito.CfnManagedLoginBranding;
import software.amazon.awscdk.services.cognito.CfnUserPool;
import software.amazon.awscdk.services.cognito.CfnUserPoolGroup;
import software.amazon.awscdk.services.cognito.CfnUserPoolUser;
import software.amazon.awscdk.services.cognito.CfnUserPoolUserToGroupAttachment;
import software.amazon.awscdk.services.cognito.CognitoDomainOptions;
import software.amazon.awscdk.services.cognito.FeaturePlan;
import software.amazon.awscdk.services.cognito.ManagedLoginVersion;
import software.amazon.awscdk.services.cognito.Mfa;
import software.amazon.awscdk.services.cognito.MfaSecondFactor;
import software.amazon.awscdk.services.cognito.OAuthFlows;
import software.amazon.awscdk.services.cognito.OAuthScope;
import software.amazon.awscdk.services.cognito.OAuthSettings;
import software.amazon.awscdk.services.cognito.PasswordPolicy;
import software.amazon.awscdk.services.cognito.SignInAliases;
import software.amazon.awscdk.services.cognito.UserPool;
import software.amazon.awscdk.services.cognito.UserPoolClient;
import software.amazon.awscdk.services.cognito.UserPoolClientIdentityProvider;
import software.amazon.awscdk.services.cognito.UserPoolDomain;
import software.amazon.awscdk.services.dynamodb.Attribute;
import software.amazon.awscdk.services.iam.PolicyStatement;
import software.amazon.awscdk.services.dynamodb.AttributeType;
import software.amazon.awscdk.services.dynamodb.BillingMode;
import software.amazon.awscdk.services.dynamodb.GlobalSecondaryIndexProps;
import software.amazon.awscdk.services.dynamodb.PointInTimeRecoverySpecification;
import software.amazon.awscdk.services.dynamodb.Table;
import software.amazon.awscdk.services.lambda.Alias;
import software.amazon.awscdk.services.lambda.Architecture;
import software.amazon.awscdk.services.lambda.Code;
import software.amazon.awscdk.services.lambda.Function;
import software.amazon.awscdk.services.lambda.Runtime;
import software.amazon.awscdk.services.lambda.SnapStartConf;
import software.amazon.awscdk.services.logs.LogGroup;
import software.amazon.awscdk.services.logs.RetentionDays;
import software.amazon.awscdk.services.s3.BlockPublicAccess;
import software.amazon.awscdk.services.s3.Bucket;
import software.amazon.awscdk.services.s3.BucketEncryption;
import software.amazon.awscdk.services.s3.deployment.BucketDeployment;
import software.amazon.awscdk.services.s3.deployment.CacheControl;
import software.amazon.awscdk.services.s3.deployment.Source;
import software.constructs.Construct;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Objects;

public class DeutschStack extends Stack {

    private static final Path FUNCTION_ZIP = Path.of("../backend/target/function.zip");
    private static final Path SITE_DIR = Path.of("../frontend/dist");

    private static final String SPA_REWRITE = """
            function handler(event) {
              var request = event.request;
              if (request.uri.indexOf('.') === -1) {
                request.uri = '/index.html';
              }
              return request;
            }
            """;

    public DeutschStack(Construct scope, String id, StackProps props, String ownerEmail) {
        super(scope, id, props);
        requireBuild();

        Table table = Table.Builder.create(this, "Table")
                .tableName("deutsch-caderno")
                .partitionKey(Attribute.builder().name("pk").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("sk").type(AttributeType.STRING).build())
                .billingMode(BillingMode.PAY_PER_REQUEST)
                .pointInTimeRecoverySpecification(PointInTimeRecoverySpecification.builder().pointInTimeRecoveryEnabled(true).build())
                .deletionProtection(true)
                .removalPolicy(RemovalPolicy.RETAIN)
                .build();
        table.addGlobalSecondaryIndex(GlobalSecondaryIndexProps.builder()
                .indexName("gsi1")
                .partitionKey(Attribute.builder().name("gsi1pk").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("gsi1sk").type(AttributeType.STRING).build())
                .build());

        UserPool userPool = UserPool.Builder.create(this, "UserPool")
                .userPoolName("deutsch-caderno")
                .selfSignUpEnabled(false)
                .signInAliases(SignInAliases.builder().email(true).build())
                .featurePlan(FeaturePlan.ESSENTIALS)
                .mfa(Mfa.OPTIONAL)
                .mfaSecondFactor(MfaSecondFactor.builder().otp(true).sms(false).build())
                .passwordPolicy(PasswordPolicy.builder()
                        .minLength(12)
                        .requireLowercase(true)
                        .requireUppercase(true)
                        .requireDigits(true)
                        .requireSymbols(false)
                        .tempPasswordValidity(Duration.days(7))
                        .build())
                .accountRecovery(AccountRecovery.EMAIL_ONLY)
                .removalPolicy(RemovalPolicy.RETAIN)
                .build();

        UserPoolDomain domain = userPool.addDomain("Domain", software.amazon.awscdk.services.cognito.UserPoolDomainOptions.builder()
                .cognitoDomain(CognitoDomainOptions.builder().domainPrefix("deutsch-" + getAccount()).build())
                .managedLoginVersion(ManagedLoginVersion.NEWER_MANAGED_LOGIN)
                .build());

        Bucket siteBucket = Bucket.Builder.create(this, "SiteBucket")
                .blockPublicAccess(BlockPublicAccess.BLOCK_ALL)
                .encryption(BucketEncryption.S3_MANAGED)
                .enforceSsl(true)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();

        LogGroup apiLogs = LogGroup.Builder.create(this, "ApiLogs")
                .retention(RetentionDays.ONE_MONTH)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();

        Function function = Function.Builder.create(this, "Api")
                .runtime(Runtime.JAVA_21)
                .architecture(Architecture.X86_64)
                .handler("io.quarkus.amazon.lambda.runtime.QuarkusStreamHandler::handleRequest")
                .code(Code.fromAsset(FUNCTION_ZIP.toString()))
                .memorySize(1024)
                .timeout(Duration.seconds(20))
                .snapStart(SnapStartConf.ON_PUBLISHED_VERSIONS)
                .logGroup(apiLogs)
                .build();
        Annotations.of(function).acknowledgeWarning("@aws-cdk/aws-lambda:snapStartRequirePublish", "Invoked only through the live alias");
        table.grantReadWriteData(function);
        // Free translation (POST /api/translate) calls Amazon Translate with the function's own role.
        function.addToRolePolicy(PolicyStatement.Builder.create()
                .actions(List.of("translate:TranslateText"))
                .resources(List.of("*"))
                .build());
        // Admin area: manage the pool's users, read this app's metrics and the account's costs.
        function.addToRolePolicy(PolicyStatement.Builder.create()
                .actions(List.of(
                        "cognito-idp:ListUsers", "cognito-idp:ListUsersInGroup", "cognito-idp:AdminCreateUser",
                        "cognito-idp:AdminEnableUser", "cognito-idp:AdminDisableUser", "cognito-idp:AdminDeleteUser"))
                .resources(List.of(userPool.getUserPoolArn()))
                .build());
        function.addToRolePolicy(PolicyStatement.Builder.create()
                .actions(List.of("cloudwatch:GetMetricData", "ce:GetCostAndUsage"))
                .resources(List.of("*"))
                .build());
        Alias live = Alias.Builder.create(this, "Live").aliasName("live").version(function.getCurrentVersion()).build();

        HttpApi api = HttpApi.Builder.create(this, "HttpApi")
                .apiName("deutsch-caderno")
                .createDefaultStage(false)
                .build();
        HttpStage.Builder.create(this, "DefaultStage")
                .httpApi(api)
                .stageName("$default")
                .autoDeploy(true)
                .throttle(ThrottleSettings.builder().rateLimit(20).burstLimit(40).build())
                .build();

        String apiDomain = Fn.select(2, Fn.split("/", api.getApiEndpoint()));

        Distribution distribution = Distribution.Builder.create(this, "Site")
                .comment("deutsch-caderno")
                .defaultRootObject("index.html")
                .priceClass(PriceClass.PRICE_CLASS_100)
                .httpVersion(HttpVersion.HTTP2_AND_3)
                .defaultBehavior(BehaviorOptions.builder()
                        .origin(S3BucketOrigin.withOriginAccessControl(siteBucket))
                        .viewerProtocolPolicy(ViewerProtocolPolicy.REDIRECT_TO_HTTPS)
                        .cachePolicy(CachePolicy.CACHING_OPTIMIZED)
                        .responseHeadersPolicy(ResponseHeadersPolicy.SECURITY_HEADERS)
                        .compress(true)
                        .functionAssociations(List.of(FunctionAssociation.builder()
                                .eventType(FunctionEventType.VIEWER_REQUEST)
                                .function(software.amazon.awscdk.services.cloudfront.Function.Builder.create(this, "SpaRewrite")
                                        .runtime(FunctionRuntime.JS_2_0)
                                        .code(FunctionCode.fromInline(SPA_REWRITE))
                                        .build())
                                .build()))
                        .build())
                .additionalBehaviors(Map.of("/api/*", BehaviorOptions.builder()
                        .origin(HttpOrigin.Builder.create(apiDomain).protocolPolicy(OriginProtocolPolicy.HTTPS_ONLY).build())
                        .viewerProtocolPolicy(ViewerProtocolPolicy.HTTPS_ONLY)
                        .allowedMethods(AllowedMethods.ALLOW_ALL)
                        .cachePolicy(CachePolicy.CACHING_DISABLED)
                        .originRequestPolicy(OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER)
                        .build()))
                .build();

        String siteUrl = "https://" + distribution.getDistributionDomainName();

        // The invite email (new users and resends) links to the app. Set here because the URL only exists now.
        CfnUserPool cfnUserPool = (CfnUserPool) userPool.getNode().getDefaultChild();
        cfnUserPool.addPropertyOverride("AdminCreateUserConfig.InviteMessageTemplate", Map.of(
                "EmailSubject", "Willkommen! Seu convite para o Deutsch Caderno",
                "EmailMessage", inviteEmail(siteUrl + "/")));

        UserPoolClient client = userPool.addClient("WebClient", software.amazon.awscdk.services.cognito.UserPoolClientOptions.builder()
                .userPoolClientName("web")
                .generateSecret(false)
                .authFlows(AuthFlow.builder().userSrp(true).build())
                .supportedIdentityProviders(List.of(UserPoolClientIdentityProvider.COGNITO))
                .oAuth(OAuthSettings.builder()
                        .flows(OAuthFlows.builder().authorizationCodeGrant(true).build())
                        .scopes(List.of(OAuthScope.OPENID, OAuthScope.EMAIL, OAuthScope.PROFILE))
                        .callbackUrls(List.of(siteUrl + "/auth/callback"))
                        .logoutUrls(List.of(siteUrl + "/"))
                        .build())
                .accessTokenValidity(Duration.hours(1))
                .idTokenValidity(Duration.hours(1))
                .refreshTokenValidity(Duration.days(180))
                .enableTokenRevocation(true)
                .preventUserExistenceErrors(true)
                .build());

        CfnManagedLoginBranding.Builder.create(this, "LoginBranding")
                .userPoolId(userPool.getUserPoolId())
                .clientId(client.getUserPoolClientId())
                .useCognitoProvidedValues(true)
                .build()
                .getNode().addDependency(domain);

        String issuer = "https://cognito-idp." + getRegion() + ".amazonaws.com/" + userPool.getUserPoolId();

        function.addEnvironment("QUARKUS_PROFILE", "lambda");
        function.addEnvironment("JAVA_TOOL_OPTIONS", "-XX:+TieredCompilation -XX:TieredStopAtLevel=1");
        function.addEnvironment("DEUTSCH_TABLE", table.getTableName());
        function.addEnvironment("QUARKUS_OIDC_TENANT_ENABLED", "true");
        function.addEnvironment("QUARKUS_OIDC_AUTH_SERVER_URL", issuer);
        function.addEnvironment("DEUTSCH_COGNITO_CLIENT_ID", client.getUserPoolClientId());
        function.addEnvironment("DEUTSCH_USER_POOL_ID", userPool.getUserPoolId());

        HttpLambdaIntegration integration = new HttpLambdaIntegration("ApiIntegration", live);
        HttpJwtAuthorizer authorizer = HttpJwtAuthorizer.Builder.create("Cognito", issuer)
                .jwtAudience(List.of(client.getUserPoolClientId()))
                .build();
        api.addRoutes(AddRoutesOptions.builder()
                .path("/api/version")
                .methods(List.of(HttpMethod.GET))
                .integration(integration)
                .authorizer(new HttpNoneAuthorizer())
                .build());
        api.addRoutes(AddRoutesOptions.builder()
                .path("/api/{proxy+}")
                .methods(List.of(HttpMethod.ANY))
                .integration(integration)
                .authorizer(authorizer)
                .build());

        // Members of this group see the admin area (Configurações). The token carries it in cognito:groups.
        CfnUserPoolGroup adminGroup = CfnUserPoolGroup.Builder.create(this, "AdminGroup")
                .userPoolId(userPool.getUserPoolId())
                .groupName("admin")
                .description("Admin area: users, metrics and costs")
                .build();

        if (ownerEmail != null) {
            CfnUserPoolUser owner = CfnUserPoolUser.Builder.create(this, "Owner")
                    .userPoolId(userPool.getUserPoolId())
                    .username(ownerEmail)
                    .desiredDeliveryMediums(List.of("EMAIL"))
                    .userAttributes(List.of(
                            CfnUserPoolUser.AttributeTypeProperty.builder().name("email").value(ownerEmail).build(),
                            CfnUserPoolUser.AttributeTypeProperty.builder().name("email_verified").value("true").build()))
                    .build();
            CfnUserPoolUserToGroupAttachment ownerIsAdmin = CfnUserPoolUserToGroupAttachment.Builder.create(this, "OwnerIsAdmin")
                    .userPoolId(userPool.getUserPoolId())
                    .groupName(adminGroup.getGroupName())
                    .username(ownerEmail)
                    .build();
            ownerIsAdmin.getNode().addDependency(owner, adminGroup);
        }

        BucketDeployment.Builder.create(this, "SiteAssets")
                .destinationBucket(siteBucket)
                .sources(List.of(Source.asset(SITE_DIR.toString())))
                .exclude(List.of("*"))
                .include(List.of("assets/*"))
                .cacheControl(List.of(CacheControl.fromString("public, max-age=31536000, immutable")))
                .prune(false)
                .memoryLimit(512)
                .build();

        BucketDeployment.Builder.create(this, "SiteEntry")
                .destinationBucket(siteBucket)
                .sources(List.of(
                        Source.asset(SITE_DIR.toString()),
                        Source.jsonData("auth.json", Map.of(
                                "clientId", client.getUserPoolClientId(),
                                "domain", domain.baseUrl()))))
                .exclude(List.of("assets/*"))
                .cacheControl(List.of(CacheControl.fromString("no-cache")))
                .prune(false)
                .distribution(distribution)
                .distributionPaths(List.of("/*"))
                .memoryLimit(512)
                .build();

        CfnOutput.Builder.create(this, "SiteUrl").value(siteUrl + "/").build();
        CfnOutput.Builder.create(this, "ApiEndpoint").value(api.getApiEndpoint()).build();
        CfnOutput.Builder.create(this, "UserPoolId").value(userPool.getUserPoolId()).build();
        CfnOutput.Builder.create(this, "UserPoolClientId").value(client.getUserPoolClientId()).build();
        CfnOutput.Builder.create(this, "LoginDomain").value(domain.baseUrl()).build();
        CfnOutput.Builder.create(this, "TableName").value(table.getTableName()).build();
    }

    /** Cognito fills in {@code {username}} and {@code {####}}; both are required in the message. */
    private static String inviteEmail(String siteUrl) {
        try (InputStream template = DeutschStack.class.getResourceAsStream("/email/convite.html")) {
            return new String(Objects.requireNonNull(template, "email/convite.html").readAllBytes(), StandardCharsets.UTF_8)
                    .replace("{{SITE_URL}}", siteUrl);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void requireBuild() {
        if (!Files.exists(FUNCTION_ZIP)) {
            throw new IllegalStateException("Missing " + FUNCTION_ZIP + ": run ./mvnw -pl backend -am package -Plambda -DskipTests");
        }
        if (!Files.exists(SITE_DIR.resolve("index.html"))) {
            throw new IllegalStateException("Missing " + SITE_DIR + ": run npm run build in frontend");
        }
    }
}
