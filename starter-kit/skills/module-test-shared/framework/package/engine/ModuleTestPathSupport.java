package ${basePackage}.moduletest.engine;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

public final class ModuleTestPathSupport {

    private ModuleTestPathSupport() {
    }

    public static Object readValue(Object source, String path, ObjectMapper objectMapper) {
        if (source == null || path == null || path.trim().isEmpty()) {
            return source;
        }
        JsonNode node = objectMapper.valueToTree(source);
        String[] segments = path.split("\\.");
        for (String segment : segments) {
            if (node == null || node.isMissingNode() || node.isNull()) {
                return null;
            }
            if (segment.matches("\\d+")) {
                node = node.get(Integer.parseInt(segment));
            } else {
                node = node.get(segment);
            }
        }
        if (node == null || node.isMissingNode() || node.isNull()) {
            return null;
        }
        if (node.isTextual()) {
            return node.asText();
        }
        if (node.isNumber()) {
            return node.decimalValue();
        }
        if (node.isBoolean()) {
            return node.asBoolean();
        }
        return objectMapper.convertValue(node, Object.class);
    }
}
