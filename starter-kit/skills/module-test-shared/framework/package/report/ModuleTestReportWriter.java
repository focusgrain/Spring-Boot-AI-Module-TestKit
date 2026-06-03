package ${basePackage}.moduletest.report;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

public class ModuleTestReportWriter {

    private static final String REDACTED = "***REDACTED***";

    private final ObjectMapper objectMapper;

    public ModuleTestReportWriter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public synchronized void writeJson(Path path, Object value) {
        try {
            Files.createDirectories(path.getParent());
            Object sanitized = sanitize(value);
            objectMapper.writerWithDefaultPrettyPrinter().writeValue(path.toFile(), sanitized);
        } catch (IOException exception) {
            throw new IllegalStateException("failed to write module test report: " + path, exception);
        }
    }

    public Object sanitize(Object value) {
        Object cloned = objectMapper.convertValue(value, Object.class);
        return redact(null, cloned);
    }

    @SuppressWarnings("unchecked")
    private Object redact(String key, Object value) {
        if (value == null) {
            return null;
        }
        if (isSensitiveKey(key)) {
            return REDACTED;
        }
        if (value instanceof Map<?, ?>) {
            Map<?, ?> mapValue = (Map<?, ?>) value;
            Map<String, Object> sanitized = new LinkedHashMap<String, Object>();
            for (Map.Entry<?, ?> entry : mapValue.entrySet()) {
                String childKey = String.valueOf(entry.getKey());
                sanitized.put(childKey, redact(childKey, entry.getValue()));
            }
            return sanitized;
        }
        if (value instanceof List<?>) {
            List<?> listValue = (List<?>) value;
            return listValue.stream().map(item -> redact(key, item)).collect(Collectors.toList());
        }
        if (value instanceof CharSequence) {
            CharSequence charSequence = (CharSequence) value;
            if (isSensitiveValue(key, charSequence.toString())) {
                return REDACTED;
            }
        }
        return value;
    }

    private boolean isSensitiveKey(String key) {
        if (key == null || key.trim().isEmpty()) {
            return false;
        }
        String normalized = key.toLowerCase(Locale.ROOT);
        return normalized.contains("password")
                || normalized.contains("token")
                || normalized.contains("secret")
                || normalized.contains("authorization")
                || normalized.contains("signature")
                || normalized.contains("credential")
                || normalized.contains("privatekey")
                || normalized.contains("private_key");
    }

    private boolean isSensitiveValue(String key, String value) {
        if (isSensitiveKey(key)) {
            return true;
        }
        String normalized = value.toLowerCase(Locale.ROOT);
        return normalized.startsWith("bearer ");
    }

    public Map<String, Object> toMap(Object value) {
        return objectMapper.convertValue(value, new TypeReference<Map<String, Object>>() {
        });
    }
}
