package br.com.deutsch;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;

import java.io.IOException;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;

public class DynamoLocalResource implements QuarkusTestResourceLifecycleManager {

    private Process process;

    @Override
    public Map<String, String> start() {
        Path dir = Path.of(System.getProperty("dynamodb.local.dir", "../.dynamodb"));
        Path jar = dir.resolve("DynamoDBLocal.jar");
        if (!Files.exists(jar)) {
            throw new IllegalStateException("DynamoDB Local not found at " + jar + ". Run tools/dynamodb-local.sh install");
        }
        int port = freePort();
        try {
            process = new ProcessBuilder("java", "-Djava.library.path=" + dir.resolve("DynamoDBLocal_lib"), "-jar", jar.toString(),
                    "-inMemory", "-port", Integer.toString(port))
                    .redirectErrorStream(true)
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .start();
        } catch (IOException e) {
            throw new IllegalStateException("Could not start DynamoDB Local", e);
        }
        waitForPort(port);
        return Map.of("quarkus.dynamodb.endpoint-override", "http://localhost:" + port);
    }

    @Override
    public void stop() {
        if (process != null) {
            process.destroy();
        }
    }

    private static int freePort() {
        try (ServerSocket socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void waitForPort(int port) {
        Instant deadline = Instant.now().plus(Duration.ofSeconds(30));
        while (Instant.now().isBefore(deadline)) {
            try (Socket ignored = new Socket("localhost", port)) {
                return;
            } catch (IOException e) {
                try {
                    Thread.sleep(200);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException(interrupted);
                }
            }
        }
        throw new IllegalStateException("DynamoDB Local did not start on port " + port);
    }
}
