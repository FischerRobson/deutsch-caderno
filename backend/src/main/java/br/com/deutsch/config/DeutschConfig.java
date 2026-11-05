package br.com.deutsch.config;

import io.smallrye.config.ConfigMapping;

@ConfigMapping(prefix = "deutsch")
public interface DeutschConfig {

    Storage storage();

    Auth auth();

    interface Storage {
        String table();

        boolean createTable();
    }

    interface Auth {
        boolean open();

        String localUser();
    }
}
