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

    @Test
    void logoutOnlyRevokesTheSelectedDevice() {
        var store = openStore();
        var phone = store.register(PROFILE, PASSWORD, null).orElseThrow();
        var desktop = store.signIn(PROFILE.email(), PASSWORD, null).orElseThrow();

        store.signOut(phone.token());
        store.signOut(phone.token());
        assertTrue(store.profile(phone.token()).isEmpty());
        assertEquals(PROFILE, store.profile(desktop.token()).orElseThrow());
    }

    @Test
    void failedSignInLeavesTheExistingSessionIntact() {
        var store = openStore();
        var current = store.register(PROFILE, PASSWORD, null).orElseThrow();

        assertTrue(store.signIn(PROFILE.email(), "password di prova errata", current.token()).isEmpty());
        assertEquals(PROFILE, store.profile(current.token()).orElseThrow());
    }

    @Test
    void ignoresExpiredSessionsEvenBeforeTheNextCleanup() throws Exception {
        var store = openStore();
        var session = store.register(PROFILE, PASSWORD, null).orElseThrow();

        String url = "jdbc:sqlite:" + directory.resolve("accounts.sqlite").toUri().toASCIIString();
        try (var connection = java.sql.DriverManager.getConnection(url);
                var statement = connection.createStatement()) {
            assertEquals(1, statement.executeUpdate("UPDATE sessions SET expires_at = 0"));
        }
        assertTrue(store.profile(session.token()).isEmpty());
        assertTrue(openStore().profile(session.token()).isEmpty());
    }
}
