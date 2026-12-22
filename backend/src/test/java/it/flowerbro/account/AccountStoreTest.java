package it.flowerbro.account;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class AccountStoreTest {
    private static final AccountProfile PROFILE = new AccountProfile("Fiore Test", "fiore@example.invalid");
    private static final String PASSWORD = "password sintetica di prova";

    @TempDir
    Path directory;

    private AccountStore openStore() {
        return new AccountStore(directory.resolve("accounts.sqlite"), new byte[32]);
    }

    @Test
    void restoresTheSessionAfterReopeningTheSameDatabase() {
        var session = openStore().register(PROFILE, PASSWORD, null).orElseThrow();
        assertEquals(PROFILE, openStore().profile(session.token()).orElseThrow());
    }
}
