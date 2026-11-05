package br.com.deutsch.infra;

import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.services.iam.Effect;
import software.amazon.awscdk.services.iam.OpenIdConnectPrincipal;
import software.amazon.awscdk.services.iam.OpenIdConnectProvider;
import software.amazon.awscdk.services.iam.PolicyStatement;
import software.amazon.awscdk.services.iam.Role;
import software.constructs.Construct;

import java.util.List;
import java.util.Map;

public class GithubDeployStack extends Stack {

    public GithubDeployStack(Construct scope, String id, StackProps props, String owner, String repo, String environment,
                             String subjectOverride) {
        super(scope, id, props);

        var provider = OpenIdConnectProvider.fromOpenIdConnectProviderArn(this, "GithubProvider",
                "arn:" + getPartition() + ":iam::" + getAccount() + ":oidc-provider/token.actions.githubusercontent.com");

        String subject = subjectOverride != null ? subjectOverride : "repo:" + owner + "/" + repo + ":environment:" + environment;

        Role role = Role.Builder.create(this, "DeployRole")
                .roleName("deutsch-github-deploy")
                .maxSessionDuration(Duration.hours(1))
                .assumedBy(new OpenIdConnectPrincipal(provider, Map.of(
                        "StringEquals", Map.of(
                                "token.actions.githubusercontent.com:aud", "sts.amazonaws.com",
                                "token.actions.githubusercontent.com:sub", subject))))
                .build();

        role.addToPolicy(PolicyStatement.Builder.create()
                .sid("AssumeCdkBootstrapRoles")
                .effect(Effect.ALLOW)
                .actions(List.of("sts:AssumeRole", "sts:TagSession"))
                .resources(List.of("arn:" + getPartition() + ":iam::" + getAccount() + ":role/cdk-hnb659fds-*-" + getAccount() + "-" + getRegion()))
                .build());

        role.addToPolicy(PolicyStatement.Builder.create()
                .sid("ReadAppStackOutputs")
                .effect(Effect.ALLOW)
                .actions(List.of("cloudformation:DescribeStacks"))
                .resources(List.of("arn:" + getPartition() + ":cloudformation:" + getRegion() + ":" + getAccount() + ":stack/deutsch-caderno/*"))
                .build());

        CfnOutput.Builder.create(this, "DeployRoleArn").value(role.getRoleArn()).build();
        CfnOutput.Builder.create(this, "Subject").value(subject).build();
    }
}
