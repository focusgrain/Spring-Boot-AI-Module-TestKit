package ${basePackage}.moduletest.engine;

import com.fasterxml.jackson.databind.ObjectMapper;
import ${basePackage}.moduletest.report.ModuleTestCaseReport;

import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

public class ModuleTestRuntime {

    private final ObjectMapper objectMapper;
    private final Map<String, Object> variables = new LinkedHashMap<String, Object>();
    private ModuleTestCaseReport caseReport;

    public ModuleTestRuntime(ObjectMapper objectMapper, String caseId) {
        this.objectMapper = objectMapper;
        variables.put("caseId", caseId);
        variables.put("now", new Date());
        variables.put("steps", new LinkedHashMap<String, Object>());
    }

    public ObjectMapper getObjectMapper() {
        return objectMapper;
    }

    public Map<String, Object> getVariables() {
        return variables;
    }

    public void put(String key, Object value) {
        variables.put(key, value);
    }

    public ModuleTestCaseReport getCaseReport() {
        return caseReport;
    }

    public void setCaseReport(ModuleTestCaseReport caseReport) {
        this.caseReport = caseReport;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getSteps() {
        Object steps = variables.get("steps");
        if (steps instanceof Map) {
            return (Map<String, Object>) steps;
        }
        Map<String, Object> created = new LinkedHashMap<String, Object>();
        variables.put("steps", created);
        return created;
    }

    public Map<String, Object> snapshotVisibleVariables() {
        Map<String, Object> snapshot = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, Object> entry : variables.entrySet()) {
            if (isVisibleVariable(entry.getKey())) {
                snapshot.put(entry.getKey(), cloneForReport(entry.getValue()));
            }
        }
        return snapshot;
    }

    public Map<String, Object> summarizeVariableDiff(Map<String, Object> beforeSnapshot, Map<String, Object> afterSnapshot) {
        Map<String, Object> diff = new LinkedHashMap<String, Object>();
        List<String> addedKeys = afterSnapshot.keySet().stream()
                .filter(key -> !beforeSnapshot.containsKey(key))
                .collect(Collectors.toList());
        List<String> removedKeys = beforeSnapshot.keySet().stream()
                .filter(key -> !afterSnapshot.containsKey(key))
                .collect(Collectors.toList());
        List<String> changedKeys = afterSnapshot.entrySet().stream()
                .filter(entry -> beforeSnapshot.containsKey(entry.getKey()))
                .filter(entry -> !Objects.equals(beforeSnapshot.get(entry.getKey()), entry.getValue()))
                .map(Map.Entry::getKey)
                .collect(Collectors.toList());
        diff.put("addedKeys", addedKeys);
        diff.put("removedKeys", removedKeys);
        diff.put("changedKeys", changedKeys);
        return diff;
    }

    public Object cloneForReport(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.convertValue(value, Object.class);
        } catch (IllegalArgumentException exception) {
            return String.valueOf(value);
        }
    }

    private boolean isVisibleVariable(String key) {
        return key != null && !key.startsWith("__");
    }
}
