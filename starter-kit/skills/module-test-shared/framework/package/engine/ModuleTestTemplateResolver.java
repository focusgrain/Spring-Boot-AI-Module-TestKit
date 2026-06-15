package ${basePackage}.moduletest.engine;

import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class ModuleTestTemplateResolver {

    private static final Pattern TEMPLATE_PATTERN = Pattern.compile("\\$\\{([^}]+)}");

    private final ObjectMapper objectMapper;

    public ModuleTestTemplateResolver(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public Object resolve(Object raw, ModuleTestRuntime runtime) {
        if (raw == null) {
            return null;
        }
        if (raw instanceof String) {
            return resolveString((String) raw, runtime);
        }
        if (raw instanceof Map) {
            return resolveMap(castMap(raw), runtime);
        }
        if (raw instanceof List) {
            return resolveList((List<?>) raw, runtime);
        }
        return raw;
    }

    public String resolveToString(String raw, ModuleTestRuntime runtime) {
        Object resolved = resolveString(raw, runtime);
        return resolved == null ? null : String.valueOf(resolved);
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> resolveMap(Map<String, Object> raw, ModuleTestRuntime runtime) {
        Map<String, Object> resolved = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, Object> entry : raw.entrySet()) {
            resolved.put(entry.getKey(), resolve(entry.getValue(), runtime));
        }
        return (Map<String, Object>) objectMapper.convertValue(resolved, Map.class);
    }

    private Object resolveString(String raw, ModuleTestRuntime runtime) {
        Matcher matcher = TEMPLATE_PATTERN.matcher(raw);
        if (!matcher.find()) {
            return raw;
        }
        matcher.reset();
        if (matcher.matches()) {
            return evaluateExpression(matcher.group(1), runtime);
        }
        StringBuffer buffer = new StringBuffer();
        while (matcher.find()) {
            Object value = evaluateExpression(matcher.group(1), runtime);
            matcher.appendReplacement(buffer, Matcher.quoteReplacement(value == null ? "" : String.valueOf(value)));
        }
        matcher.appendTail(buffer);
        return buffer.toString();
    }

    private List<Object> resolveList(List<?> raw, ModuleTestRuntime runtime) {
        List<Object> resolved = new ArrayList<Object>();
        for (Object item : raw) {
            resolved.add(resolve(item, runtime));
        }
        return resolved;
    }

    private Object evaluateExpression(String expression, ModuleTestRuntime runtime) {
        if (expression.startsWith("random.requestId:")) {
            String prefix = expression.substring("random.requestId:".length());
            return prefix + "_" + UUID.randomUUID().toString().replace("-", "");
        }
        if (expression.startsWith("random.reference:")) {
            String seed = expression.substring("random.reference:".length()) + UUID.randomUUID().toString().replace("-", "");
            StringBuilder builder = new StringBuilder("REF-");
            while (builder.length() < 36) {
                builder.append(Integer.toHexString(seed.hashCode()).replace("-", "R"));
                seed = seed + builder.length();
            }
            return builder.substring(0, 36).toUpperCase(Locale.ROOT);
        }
        return ModuleTestPathSupport.readValue(runtime.getVariables(), expression, runtime.getObjectMapper());
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> castMap(Object value) {
        return (Map<String, Object>) value;
    }
}
