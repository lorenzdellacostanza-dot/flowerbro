package it.flowerbro;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.nio.file.Path;
import java.util.Base64;
import java.util.Properties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.env.PropertiesPropertySource;
import org.springframework.core.env.StandardEnvironment;

class BackendSettingsTest {
    private final Properties config = new Properties();
    private final StandardEnvironment environment = new StandardEnvironment();

    @BeforeEach
    void isolateConfiguration(@TempDir Path directory) {
        var sources = environment.getPropertySources();
        sources.remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME);
        sources.remove(StandardEnvironment.SYSTEM_PROPERTIES_PROPERTY_SOURCE_NAME);
        sources.addFirst(new PropertiesPropertySource("test", config));
        config.setProperty("FLOWERBRO_DB_PATH", directory.resolve("account.sqlite").toString());
        config.setProperty("FLOWERBRO_DATA_KEY", Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[32]));
    }

    @Test
    void requiresAnOriginForEitherProductionSwitch() {
        config.setProperty("NODE_ENV", "production");
        assertThrows(IllegalStateException.class, () -> BackendSettings.load(environment));
        config.remove("NODE_ENV");

        environment.setActiveProfiles("production");
        assertThrows(IllegalStateException.class, () -> BackendSettings.load(environment));
        config.setProperty("FLOWERBRO_ORIGIN", "https://shop.example:8443");
        assertEquals("https://shop.example:8443", BackendSettings.load(environment).publicOrigin().toString());
    }

    @Test
    void refusesOriginsWithPathsCredentialsOrNoncanonicalPorts() {
        for (String origin : new String[] {
                "http://shop.example", "https://shop.example/", "https://shop.example/shop",
                "https://user@shop.example", "https://shop.example?q=1", "https://shop.example#home",
                "https://shop.example:443", "https://shop.example:0", "https://shop.example:65536"
        }) {
            config.setProperty("FLOWERBRO_ORIGIN", origin);
            assertThrows(IllegalStateException.class, () -> BackendSettings.load(environment), origin);
        }
    }

    @Test
    void requiresAnAbsoluteDatabasePathWhenServingAPublicOrigin() {
        config.setProperty("FLOWERBRO_DB_PATH", "data/account.sqlite");
        assertEquals(Path.of("data/account.sqlite").toAbsolutePath(), BackendSettings.load(environment).databasePath());

        config.setProperty("FLOWERBRO_ORIGIN", "https://shop.example");
        assertThrows(IllegalStateException.class, () -> BackendSettings.load(environment));
        config.remove("FLOWERBRO_DB_PATH");
        assertThrows(IllegalStateException.class, () -> BackendSettings.load(environment));
    }

    @Test
    void rejectsInvalidAccountKeysWithoutEchoingTheirValue() {
        config.remove("FLOWERBRO_DATA_KEY");
        var missing = assertThrows(IllegalStateException.class, () -> BackendSettings.load(environment));
        for (String invalid : new String[] {"a".repeat(42), "a".repeat(43), "a".repeat(42) + "!", "a".repeat(43) + "="}) {
            config.setProperty("FLOWERBRO_DATA_KEY", invalid);
            var rejected = assertThrows(IllegalStateException.class, () -> BackendSettings.load(environment));
            assertEquals(missing.getMessage(), rejected.getMessage());
        }
    }
}
