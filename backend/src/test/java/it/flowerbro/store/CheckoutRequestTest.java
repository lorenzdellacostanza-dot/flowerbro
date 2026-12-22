package it.flowerbro.store;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import it.flowerbro.web.BrowserRequest.Rejection;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

class CheckoutRequestTest {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String CHECKOUT = """
            {
              "checkoutKey": "d87bdf15-5597-4926-8c03-2b707b748a9f",
              "delivery": {
                "recipient": "  Test Recipient  ",
                "email": "test@example.invalid",
                "street": "Via Prova 10",
                "city": "Roma",
                "postcode": "00100"
              },
              "items": [%s]
            }
            """;
    private static final String ROSE = """
            {"productId":"1", "quantity":2, "expectedPrice":10}
            """;

    @Test
    void preservesThePostalCodeAndOrdersItemsByIdForStockUpdates() {
        var checkout = parse("""
                {"productId":"7", "quantity":1, "expectedPrice":48.5},
                """ + ROSE);

        assertEquals("00100", checkout.delivery().postcode());
        assertEquals("Test Recipient", checkout.delivery().recipient());
        assertEquals(List.of(1L, 7L), new ArrayList<>(checkout.items().keySet()));
        assertEquals(new BigDecimal("48.50"), checkout.items().get(7L).expectedPrice());
    }

    @Test
    void rejectsDuplicateProductsAndValuesThatCannotRepresentOrderLines() {
        assertInvalid(ROSE + "," + ROSE);
        assertInvalid(ROSE.replace("\"quantity\":2", "\"quantity\":2.2"));
        assertInvalid(ROSE.replace("\"quantity\":2", "\"quantity\":2147483648"));
        assertInvalid(ROSE.replace("\"expectedPrice\":10", "\"expectedPrice\":1.009"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "ordine", "1-1-1-1-1", "D87BDF15-5597-4926-8C03-2B707B748A9F"})
    void rejectsMalformedOrNoncanonicalCheckoutKeys(String key) {
        assertInvalid(validOrder().put("checkoutKey", key));
    }

    @ParameterizedTest
    @ValueSource(strings = {"recipient", "email", "street", "city", "postcode"})
    void requiresNonblankSingleLineDeliveryFields(String field) {
        var order = validOrder();
        var delivery = order.get("delivery").asObject();
        delivery.remove(field);
        assertInvalid(order);
        delivery.put(field, "  ");
        assertInvalid(order);
        delivery.put(field, "Roma\nMilano");
        assertInvalid(order);
    }

    @Test
    void requiresFiveAsciiDigitsForItalianPostcodes() {
        var order = validOrder();
        var delivery = order.get("delivery").asObject();
        for (String postcode : List.of("0123", "123456", "12 34", "00A00", "１２３４５")) {
            delivery.put("postcode", postcode);
            assertInvalid(order);
        }
        delivery.put("postcode", 12345);
        assertInvalid(order);
    }

    @Test
    void trimsDeliveryEmailButRejectsSpacesAndIncompleteAddresses() {
        var order = validOrder();
        var delivery = order.get("delivery").asObject();
        delivery.put("email", "  regalo+rosa@example.invalid  ");
        assertEquals("regalo+rosa@example.invalid", CheckoutRequest.from(order).delivery().email());

        for (String invalid : List.of("a@example", "a@@example.it", "a\u00a0b@example.it", "<a@example.it>")) {
            delivery.put("email", invalid);
            assertInvalid(order);
        }
    }

    @Test
    void checksAddressLengthsAfterTrimming() {
        var order = validOrder();
        var delivery = order.get("delivery").asObject();
        delivery.put("recipient", " " + "a".repeat(100) + " ");
        delivery.put("street", "b".repeat(150));
        delivery.put("city", "c".repeat(100));
        var address = CheckoutRequest.from(order).delivery();
        assertEquals(100, address.recipient().length());
        assertEquals(150, address.street().length());
        assertEquals(100, address.city().length());
        assertEquals("IT", address.countryCode());

        for (String field : List.of("recipient", "street", "city")) {
            var tooLong = order.deepCopy();
            tooLong.get("delivery").asObject().put(field, delivery.get(field).asString().strip() + "x");
            assertInvalid(tooLong);
        }
    }

    @Test
    void supportsOptionalMultilineGiftMessagesUpToTwoHundredCharacters() {
        var order = validOrder();
        var delivery = order.get("delivery").asObject();
        assertEquals("", CheckoutRequest.from(order).delivery().message());
        delivery.putNull("message");
        assertEquals("", CheckoutRequest.from(order).delivery().message());

        String message = "Auguri!\n" + "a".repeat(192);
        delivery.put("message", "  " + message + " ");
        assertEquals(message, CheckoutRequest.from(order).delivery().message());
        delivery.put("message", message + "x");
        assertInvalid(order);
        delivery.put("message", "Ciao\u0000Maria");
        assertInvalid(order);
    }

    @Test
    void acceptsAtMostOneHundredDistinctLinesAndRejectsAnEmptyCart() {
        var order = validOrder();
        var items = order.putArray("items");
        assertInvalid(order);
        for (int id = 1; id <= 100; id++) {
            items.addObject().put("productId", String.valueOf(id)).put("quantity", 1).put("expectedPrice", 2);
        }
        assertEquals(100, CheckoutRequest.from(order).items().size());

        items.addObject().put("productId", "101").put("quantity", 1).put("expectedPrice", 2);
        assertInvalid(order);
    }

    @Test
    void requiresCanonicalPositiveProductIdsWithinLongRange() {
        var order = validOrder();
        var line = order.at("/items/0").asObject();
        line.put("productId", Long.toString(Long.MAX_VALUE));
        assertEquals(Long.MAX_VALUE, CheckoutRequest.from(order).items().firstKey());
        for (String id : List.of("0", "-1", "01", " 1", "9223372036854775808")) {
            line.put("productId", id);
            assertInvalid(order);
        }
        line.put("productId", 1);
        assertInvalid(order);
    }

    @Test
    void requiresPositiveIntegerQuantitiesWithoutStringCoercion() {
        var order = validOrder();
        var line = order.at("/items/0").asObject();
        line.put("quantity", Integer.MAX_VALUE);
        assertEquals(Integer.MAX_VALUE, CheckoutRequest.from(order).items().get(1L).quantity());
        line.put("quantity", 0);
        assertInvalid(order);
        line.put("quantity", -1);
        assertInvalid(order);
        line.put("quantity", "2");
        assertInvalid(order);
    }

    @Test
    void acceptsPricesInTheCatalogRangeWithoutRounding() {
        var order = validOrder();
        var line = order.at("/items/0").asObject();
        for (String amount : List.of("0.00", "0.10", "99999999.99")) {
            var price = new BigDecimal(amount);
            line.put("expectedPrice", price);
            assertEquals(price, CheckoutRequest.from(order).items().get(1L).expectedPrice());
        }

        for (String amount : List.of("-0.01", "0.001", "100000000.00")) {
            line.put("expectedPrice", new BigDecimal(amount));
            assertInvalid(order);
        }
        line.put("expectedPrice", "9.90");
        assertInvalid(order);
    }

    private static ObjectNode validOrder() {
        return JSON.readTree(CHECKOUT.formatted(ROSE)).asObject();
    }

    private static CheckoutRequest parse(String items) {
        return CheckoutRequest.from(JSON.readTree(CHECKOUT.formatted(items)));
    }

    private static void assertInvalid(String items) {
        assertInvalid(JSON.readTree(CHECKOUT.formatted(items)).asObject());
    }

    private static void assertInvalid(ObjectNode order) {
        Rejection rejection = assertThrows(Rejection.class, () -> CheckoutRequest.from(order));
        assertEquals(HttpStatus.BAD_REQUEST, rejection.status());
    }
}
