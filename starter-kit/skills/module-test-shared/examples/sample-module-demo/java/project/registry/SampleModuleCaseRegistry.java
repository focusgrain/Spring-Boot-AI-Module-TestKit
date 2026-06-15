package com.example.sample.moduletest.project.registry;

import com.example.sample.moduletest.boot.ModuleTestStubRegistry;
import com.example.sample.moduletest.engine.ModuleTestCaseFile;
import com.example.sample.moduletest.engine.ModuleTestFixtureAction;
import com.example.sample.moduletest.engine.ModuleTestFixtureContext;
import com.example.sample.moduletest.engine.ModuleTestOperation;
import com.example.sample.moduletest.engine.ModuleTestOperationContext;
import com.example.sample.moduletest.project.driver.SampleModuleEventDriver;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public class SampleModuleCaseRegistry {

    private final Map<String, ModuleTestOperation> operations = new LinkedHashMap<String, ModuleTestOperation>();
    private final Map<String, ModuleTestFixtureAction> fixtureActions = new LinkedHashMap<String, ModuleTestFixtureAction>();

    public SampleModuleCaseRegistry(final SampleOperationClient sampleOperationClient,
                                    final ReferenceClient referenceClient,
                                    final AuxiliaryClient auxiliaryClient,
                                    final JdbcTemplate jdbcTemplate,
                                    final ObjectMapper objectMapper,
                                    final SampleModuleEventDriver eventDriver) {
        operations.put("sample.operation.prepareSampleOperation", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                validateDtoType(context.getRequest(), SampleOperationPrepareDTO.class);
                SampleOperationPrepareDTO dto = objectMapper.convertValue(context.getRequest().getBody(), SampleOperationPrepareDTO.class);
                return requireSuccess("sample.operation.prepareSampleOperation", sampleOperationClient.prepareSampleOperation(dto));
            }
        });
        operations.put("sample.operation.createSampleOperation", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                validateDtoType(context.getRequest(), SampleOperationCreateDTO.class);
                SampleOperationCreateDTO dto = objectMapper.convertValue(context.getRequest().getBody(), SampleOperationCreateDTO.class);
                return requireSuccess("sample.operation.createSampleOperation", sampleOperationClient.createSampleOperation(dto));
            }
        });
        operations.put("sample.operation.cancelSampleOperation", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                validateDtoType(context.getRequest(), SampleOperationCancelDTO.class);
                SampleOperationCancelDTO dto = objectMapper.convertValue(context.getRequest().getBody(), SampleOperationCancelDTO.class);
                return requireSuccess("sample.operation.cancelSampleOperation", sampleOperationClient.cancelSampleOperation(dto));
            }
        });
        operations.put("sample.event.sampleOperationExecution.consume", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                return eventDriver.consumeSampleOperationExecution(context.getArgs());
            }
        });
        operations.put("sample.event.sampleSignal.consume", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                return eventDriver.consumeSampleSignal(context.getArgs());
            }
        });

        fixtureActions.put("fixture.variables", new ModuleTestFixtureAction() {
            @Override
            public Object execute(ModuleTestFixtureContext context) {
                return new LinkedHashMap<String, Object>(context.getArgs());
            }
        });
        fixtureActions.put("fixture.stubResponse", new StubResponseFixtureAction());
        fixtureActions.put("fixture.sql", new SqlStatementsFixtureAction(jdbcTemplate));
        fixtureActions.put("fixture.sqlFile", new SqlFileFixtureAction(jdbcTemplate));
        fixtureActions.put("sample.seed.sampleOperationFixture", new SampleOperationFixtureAction(jdbcTemplate));
        fixtureActions.put("sample.seed.referenceDataFixture", new ReferenceDataFixtureAction());
        fixtureActions.put("sample.seed.relationFixture", new RelationFixtureAction(referenceClient));
        fixtureActions.put("sample.seed.sampleRecordFixture", new SampleRecordFixtureAction(auxiliaryClient));
        fixtureActions.put("sample.seed.auxiliaryContextFixture", new AuxiliaryContextFixtureAction(auxiliaryClient));
    }

    public Map<String, ModuleTestOperation> getOperations() {
        return operations;
    }

    public Map<String, ModuleTestFixtureAction> getFixtureActions() {
        return fixtureActions;
    }

    private void validateDtoType(ModuleTestCaseFile.RequestDefinition request, Class<?> expectedType) {
        if (request == null) {
            throw new IllegalArgumentException("request is required for operation");
        }
        if (request.getDtoType() != null && !expectedType.getSimpleName().equals(request.getDtoType())) {
            throw new IllegalArgumentException("dtoType mismatch, expected " + expectedType.getSimpleName() + " but was " + request.getDtoType());
        }
    }

    private static class SqlStatementsFixtureAction implements ModuleTestFixtureAction {
        private final JdbcTemplate jdbcTemplate;
        private SqlStatementsFixtureAction(JdbcTemplate jdbcTemplate) { this.jdbcTemplate = jdbcTemplate; }
        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Object statementsValue = context.getArgs().get("statements");
            List<String> statements = statementsValue == null ? Collections.<String>emptyList() : Arrays.asList(String.valueOf(statementsValue).split("\n"));
            if (statementsValue instanceof List<?>) {
                statements = new ArrayList<String>();
                for (Object entity : (List<?>) statementsValue) {
                    statements.add(String.valueOf(entity));
                }
            }
            int executed = 0;
            for (String statement : statements) {
                if (statement == null) {
                    continue;
                }
                String trimmed = statement.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("--")) {
                    continue;
                }
                jdbcTemplate.execute(trimmed);
                executed++;
            }
            Map<String, Object> result = new LinkedHashMap<String, Object>();
            result.put("executedStatements", executed);
            return result;
        }
    }

    private static class StubResponseFixtureAction implements ModuleTestFixtureAction {
        @Override
        public Object execute(ModuleTestFixtureContext context) {
            String client = String.valueOf(context.getArgs().get("client"));
            String method = String.valueOf(context.getArgs().get("method"));
            Object response = context.getArgs().get("response");
            Object sequence = context.getArgs().get("sequence");
            Object registryValue = context.getRuntime().getVariables().get("__stubRegistry");
            ModuleTestStubRegistry stubRegistry = registryValue instanceof ModuleTestStubRegistry ? (ModuleTestStubRegistry) registryValue : null;
            if (stubRegistry == null) {
                throw new IllegalStateException("stub registry is not available in runtime");
            }
            if (sequence instanceof List<?>) {
                stubRegistry.configureSequence(client, method, new ArrayList<Object>((List<?>) sequence));
            } else {
                stubRegistry.configureResponse(client, method, response);
            }
            Map<String, Object> result = new LinkedHashMap<String, Object>();
            result.put("client", client);
            result.put("method", method);
            result.put("mode", sequence instanceof List<?> ? "sequence" : "single");
            return result;
        }
    }

    private static class SampleOperationFixtureAction implements ModuleTestFixtureAction {
        private final SqlFileFixtureAction sqlFileFixtureAction;
        private SampleOperationFixtureAction(JdbcTemplate jdbcTemplate) { this.sqlFileFixtureAction = new SqlFileFixtureAction(jdbcTemplate); }
        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Map<String, Object> cleanupArgs = new LinkedHashMap<String, Object>();
            cleanupArgs.put("resource", "moduletest/sql/demo-cleanup.sql");
            sqlFileFixtureAction.execute(new ModuleTestFixtureContext(context.getRuntime(), "fixture.sqlFile", cleanupArgs));
            Map<String, Object> prepareArgs = new LinkedHashMap<String, Object>();
            prepareArgs.put("resource", "moduletest/sql/demo-prepare.sql");
            sqlFileFixtureAction.execute(new ModuleTestFixtureContext(context.getRuntime(), "fixture.sqlFile", prepareArgs));
            return new LinkedHashMap<String, Object>(context.getArgs());
        }
    }

    private static class ReferenceDataFixtureAction implements ModuleTestFixtureAction {
        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Long primaryId = longValue(context.getArgs().get("primaryId"));
            Long secondaryId = longValue(context.getArgs().get("secondaryId"));
            List<Long> typeCodes = longValues(context.getArgs().get("typeCodes"));
            if (typeCodes.isEmpty() && context.getArgs().containsKey("typeCode")) {
                typeCodes = Collections.singletonList(longValue(context.getArgs().get("typeCode")));
            }
            Map<String, Object> result = new LinkedHashMap<String, Object>();
            result.put("initializer", "project-specific reference data initializer");
            result.put("primaryId", primaryId);
            result.put("secondaryId", secondaryId);
            result.put("typeCodes", typeCodes);
            return result;
        }
    }

    private static class RelationFixtureAction implements ModuleTestFixtureAction {
        private final ReferenceClient referenceClient;
        private RelationFixtureAction(ReferenceClient referenceClient) {
            this.referenceClient = referenceClient;
        }
        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Map<String, Object> request = new LinkedHashMap<String, Object>(context.getArgs());
            request.put("relationId", generatedId());
            Object referenceContext = referenceClient.buildReferenceContext(request);
            Map<String, Object> fixture = new LinkedHashMap<String, Object>(request);
            fixture.put("referenceContext", referenceContext);
            return fixture;
        }
    }

    private static class SampleRecordFixtureAction implements ModuleTestFixtureAction {
        private final AuxiliaryClient auxiliaryClient;
        private SampleRecordFixtureAction(AuxiliaryClient auxiliaryClient) {
            this.auxiliaryClient = auxiliaryClient;
        }
        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Map<String, Object> request = new LinkedHashMap<String, Object>(context.getArgs());
            request.put("sampleRecordId", generatedId());
            request.put("sampleValue", decimalValue(context.getArgs().containsKey("sampleValue") ? context.getArgs().get("sampleValue") : context.getArgs().get("initialValue")));
            Object initializationResult = auxiliaryClient.initializeSampleRecord(request);
            Map<String, Object> fixture = new LinkedHashMap<String, Object>(request);
            fixture.put("initializationResult", initializationResult);
            return fixture;
        }
    }

    private static class AuxiliaryContextFixtureAction implements ModuleTestFixtureAction {
        private final AuxiliaryClient auxiliaryClient;
        private AuxiliaryContextFixtureAction(AuxiliaryClient auxiliaryClient) {
            this.auxiliaryClient = auxiliaryClient;
        }
        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Map<String, Object> request = new LinkedHashMap<String, Object>(context.getArgs());
            request.put("secondaryEntityRef", stringValue(context.getArgs().get("secondaryEntityRef"), "SAMPLE-REF-" + UUID.randomUUID().toString().replace("-", "")));
            Object adjustmentResult = auxiliaryClient.adjustAuxiliaryContext(request);
            Map<String, Object> fixture = new LinkedHashMap<String, Object>(request);
            fixture.put("adjustmentResult", adjustmentResult);
            return fixture;
        }
    }

    private static class SqlFileFixtureAction implements ModuleTestFixtureAction {
        private final JdbcTemplate jdbcTemplate;
        private SqlFileFixtureAction(JdbcTemplate jdbcTemplate) { this.jdbcTemplate = jdbcTemplate; }
        @Override
        public Object execute(ModuleTestFixtureContext context) {
            String resourcePath = String.valueOf(context.getArgs().get("resource"));
            ClassPathResource resource = new ClassPathResource(resourcePath);
            try {
                String content = readResource(resource.getInputStream());
                content = content.replaceAll("(?m)^\\s*--.*$", "");
                String[] segments = content.split(";");
                int executed = 0;
                for (int i = 0; i < segments.length; i++) {
                    String statement = segments[i].trim();
                    if (statement.isEmpty() || statement.startsWith("--")) {
                        continue;
                    }
                    jdbcTemplate.execute(statement);
                    executed++;
                }
                Map<String, Object> result = new LinkedHashMap<String, Object>();
                result.put("resource", resourcePath);
                result.put("executedStatements", executed);
                return result;
            } catch (IOException exception) {
                throw new IllegalStateException("failed to execute sql file fixture: " + resourcePath, exception);
            }
        }
        private String readResource(InputStream inputStream) throws IOException {
            try {
                ByteArrayOutputStream output = new ByteArrayOutputStream();
                byte[] buffer = new byte[4096];
                int read;
                while ((read = inputStream.read(buffer)) != -1) {
                    output.write(buffer, 0, read);
                }
                return new String(output.toByteArray(), StandardCharsets.UTF_8);
            } finally {
                inputStream.close();
            }
        }
    }

    private static List<Long> longValues(Object value) {
        if (value == null) {
            return Collections.emptyList();
        }
        if (value instanceof List<?>) {
            List<Long> result = new ArrayList<Long>();
            for (Object entity : (List<?>) value) {
                result.add(longValue(entity));
            }
            return result;
        }
        return Collections.singletonList(longValue(value));
    }

    private static <T> SampleResponse<T> requireSuccess(String actionName, SampleResponse<T> response) {
        if (response == null) {
            throw new IllegalStateException(actionName + " returned null response");
        }
        if (!Objects.equals("0", response.getCode())) {
            throw new IllegalStateException(actionName + " failed, code=" + response.getCode() + ", message=" + response.getMessage());
        }
        return response;
    }

    private static Long generatedId() {
        return Math.abs(UUID.randomUUID().getMostSignificantBits());
    }

    private static Long longValue(Object value) {
        return value == null ? null : Long.valueOf(String.valueOf(value));
    }

    private static BigDecimal decimalValue(Object value) {
        return value == null ? null : new BigDecimal(String.valueOf(value));
    }

    private static String stringValue(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private static String stringValue(Object value, String defaultValue) {
        return value == null ? defaultValue : String.valueOf(value);
    }

    public interface SampleOperationClient {
        SampleResponse<Map<String, Object>> prepareSampleOperation(SampleOperationPrepareDTO dto);
        SampleResponse<Map<String, Object>> createSampleOperation(SampleOperationCreateDTO dto);
        SampleResponse<Map<String, Object>> cancelSampleOperation(SampleOperationCancelDTO dto);
    }

    public interface ReferenceClient {
        Object buildReferenceContext(Object request);
        Object applyReference(Object request);
    }

    public interface AuxiliaryClient {
        Object initializeSampleRecord(Object request);
        Object adjustAuxiliaryContext(Object request);
        Object submitAuxiliaryRequest(Object request);
    }

    public static class SampleResponse<T> {
        private String code;
        private String status;
        private String message;
        private T result;
        public static <T> SampleResponse<T> success(T result) {
            SampleResponse<T> response = new SampleResponse<T>();
            response.setCode("0");
            response.setStatus("0");
            response.setResult(result);
            return response;
        }
        public String getCode() { return code; }
        public void setCode(String code) { this.code = code; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
        public T getResult() { return result; }
        public void setResult(T result) { this.result = result; }
    }

    public static class SampleOperationPrepareDTO {
    }

    public static class SampleOperationCreateDTO {
    }

    public static class SampleOperationCancelDTO {
    }
}
