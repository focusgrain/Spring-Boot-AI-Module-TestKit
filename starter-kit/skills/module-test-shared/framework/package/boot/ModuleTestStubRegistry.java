package ${basePackage}.moduletest.boot;

import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.Getter;

import java.lang.reflect.Method;
import java.lang.reflect.Type;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.LinkedList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class ModuleTestStubRegistry {

    private final ObjectMapper objectMapper;
    private final Map<String, Map<String, Object>> configuredResponses = new ConcurrentHashMap<String, Map<String, Object>>();
    private final Map<String, List<InvocationRecord>> invocationRecords = new ConcurrentHashMap<String, List<InvocationRecord>>();

    public ModuleTestStubRegistry(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public void configureResponse(String clientName, String methodName, Object response) {
        configuredResponses.computeIfAbsent(clientName, key -> new ConcurrentHashMap<String, Object>())
                .put(methodName, response);
    }

    public void configureSequence(String clientName, String methodName, List<Object> responses) {
        Deque<Object> queue = new LinkedList<Object>(responses == null ? new ArrayList<Object>() : responses);
        configuredResponses.computeIfAbsent(clientName, key -> new ConcurrentHashMap<String, Object>())
                .put(methodName, queue);
    }

    public Object handleInvocation(String clientName, Method method, Object[] args) {
        invocationRecords.computeIfAbsent(clientName, key -> new ArrayList<InvocationRecord>())
                .add(new InvocationRecord(clientName, method.getName(), args == null ? new ArrayList<Object>() : Arrays.asList(args)));
        Object configured = configuredResponses.getOrDefault(clientName, new LinkedHashMap<String, Object>()).get(method.getName());
        if (configured instanceof Deque<?>) {
            Deque<?> queue = (Deque<?>) configured;
            configured = queue.isEmpty() ? null : queue.pollFirst();
        }
        if (configured == null) {
            return defaultValue(method.getReturnType());
        }
        JavaType targetType = constructType(method.getGenericReturnType());
        return objectMapper.convertValue(configured, targetType);
    }

    public List<InvocationRecord> getInvocationRecords(String clientName) {
        return invocationRecords.getOrDefault(clientName, new ArrayList<InvocationRecord>());
    }

    public List<InvocationRecord> getAllInvocationRecords() {
        List<InvocationRecord> records = new ArrayList<InvocationRecord>();
        for (List<InvocationRecord> items : invocationRecords.values()) {
            records.addAll(items);
        }
        return records;
    }

    public void reset() {
        configuredResponses.clear();
        invocationRecords.clear();
    }

    private JavaType constructType(Type type) {
        return objectMapper.getTypeFactory().constructType(type);
    }

    private Object defaultValue(Class<?> returnType) {
        if (!returnType.isPrimitive()) {
            return null;
        }
        if (boolean.class.equals(returnType)) {
            return Boolean.FALSE;
        }
        if (byte.class.equals(returnType)) {
            return Byte.valueOf((byte) 0);
        }
        if (short.class.equals(returnType)) {
            return Short.valueOf((short) 0);
        }
        if (int.class.equals(returnType)) {
            return Integer.valueOf(0);
        }
        if (long.class.equals(returnType)) {
            return Long.valueOf(0L);
        }
        if (float.class.equals(returnType)) {
            return Float.valueOf(0F);
        }
        if (double.class.equals(returnType)) {
            return Double.valueOf(0D);
        }
        if (char.class.equals(returnType)) {
            return Character.valueOf((char) 0);
        }
        return null;
    }

    @Getter
    public static class InvocationRecord {
        private final String clientName;
        private final String methodName;
        private final List<Object> args;

        public InvocationRecord(String clientName, String methodName, List<Object> args) {
            this.clientName = clientName;
            this.methodName = methodName;
            this.args = args;
        }
    }
}
