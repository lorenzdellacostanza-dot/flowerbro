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
}
