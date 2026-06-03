package ${basePackage}.moduletest.engine;

import ${basePackage}.moduletest.report.ModuleTestAssertionReport;
import ${basePackage}.moduletest.report.ModuleTestFailureReport;
import ${basePackage}.moduletest.report.ModuleTestPrepareActionReport;
import ${basePackage}.moduletest.report.ModuleTestStepReport;
import org.junit.jupiter.api.Assertions;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ModuleTestCaseRunner {

    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ISO_OFFSET_DATE_TIME.withZone(ZoneId.systemDefault());

    private final ModuleTestTemplateResolver templateResolver;
    private final Map<String, ModuleTestOperation> operations;
    private final Map<String, ModuleTestFixtureAction> fixtureActions;
    private final JdbcTemplate jdbcTemplate;

    public ModuleTestCaseRunner(ModuleTestTemplateResolver templateResolver,
                                Map<String, ModuleTestOperation> operations,
                                Map<String, ModuleTestFixtureAction> fixtureActions,
                                JdbcTemplate jdbcTemplate) {
        this.templateResolver = templateResolver;
        this.operations = operations;
        this.fixtureActions = fixtureActions;
        this.jdbcTemplate = jdbcTemplate;
    }

    public void run(ModuleTestCaseFile.CaseDefinition caseDefinition, ModuleTestRuntime runtime) {
        runtime.getCaseReport().stage = "PREPARE";
        runPrepare(caseDefinition.getPrepare(), runtime);
        if (caseDefinition.getSteps() == null || caseDefinition.getSteps().isEmpty()) {
            executeCaseStep("caseOperation", caseDefinition.getOperation(),
                    Collections.<String, Object>emptyMap(),
                    caseDefinition.getRequest(),
                    caseDefinition.getCapture(),
                    caseDefinition.getAssertions(),
                    runtime);
        } else {
            for (ModuleTestCaseFile.StepDefinition step : caseDefinition.getSteps()) {
                executeCaseStep(step.getStepId(),
                        step.getOperation(),
                        step.getArgs(),
                        step.getRequest(),
                        step.getCapture(),
                        step.getAssertions(),
                        runtime);
            }
        }
        runtime.getCaseReport().stage = "FINAL_ASSERT";
        assertBlock(caseDefinition.getFinalAssert(), runtime.getVariables().get("response"), runtime,
                runtime.getCaseReport().finalAssertions, "final");
        runtime.getCaseReport().stage = "COMPLETED";
    }

    private void runPrepare(ModuleTestCaseFile.PrepareDefinition prepareDefinition, ModuleTestRuntime runtime) {
        if (prepareDefinition == null || prepareDefinition.getActions() == null) {
            return;
        }
        for (ModuleTestCaseFile.ActionDefinition actionDefinition : prepareDefinition.getActions()) {
            ModuleTestPrepareActionReport actionReport = new ModuleTestPrepareActionReport();
            actionReport.action = actionDefinition.getAction();
            actionReport.saveAs = actionDefinition.getSaveAs();
            actionReport.startedAt = formatNow();
            Instant startedAt = Instant.now();
            Map<String, Object> beforeSnapshot = runtime.snapshotVisibleVariables();
            runtime.getCaseReport().prepareActions.add(actionReport);
            ModuleTestFixtureAction action = fixtureActions.get(actionDefinition.getAction());
            if (action == null) {
                IllegalStateException exception = new IllegalStateException("fixture action not registered: " + actionDefinition.getAction());
                actionReport.status = "FAILED";
                actionReport.error = buildFailure(exception);
                actionReport.finishedAt = formatNow();
                actionReport.durationMs = Duration.between(startedAt, Instant.now()).toMillis();
                throw exception;
            }
            try {
                Map<String, Object> resolvedArgs = templateResolver.resolveMap(actionDefinition.getArgs(), runtime);
                actionReport.args = cloneMap(runtime, resolvedArgs);
                Object actionResult = action.execute(new ModuleTestFixtureContext(runtime, actionDefinition.getAction(), resolvedArgs));
                if (actionDefinition.getSaveAs() != null && !actionDefinition.getSaveAs().trim().isEmpty()) {
                    runtime.put(actionDefinition.getSaveAs(), actionResult);
                }
                actionReport.result = runtime.cloneForReport(actionResult);
                actionReport.status = "PASSED";
            } catch (Throwable throwable) {
                actionReport.status = "FAILED";
                actionReport.error = buildFailure(throwable);
                throw throwable;
            } finally {
                Map<String, Object> afterSnapshot = runtime.snapshotVisibleVariables();
                actionReport.runtimeDiff = runtime.summarizeVariableDiff(beforeSnapshot, afterSnapshot);
                actionReport.finishedAt = formatNow();
                actionReport.durationMs = Duration.between(startedAt, Instant.now()).toMillis();
            }
        }
    }

    private Object executeCaseStep(String stepId,
                                   String operationId,
                                   Map<String, Object> rawArgs,
                                   ModuleTestCaseFile.RequestDefinition rawRequest,
                                   List<ModuleTestCaseFile.CaptureDefinition> captures,
                                   ModuleTestCaseFile.AssertionDefinition assertions,
                                   ModuleTestRuntime runtime) {
        ModuleTestStepReport stepReport = new ModuleTestStepReport();
        stepReport.stepId = stepId;
        stepReport.operation = operationId;
        stepReport.startedAt = formatNow();
        Instant startedAt = Instant.now();
        Map<String, Object> beforeSnapshot = runtime.snapshotVisibleVariables();
        runtime.getCaseReport().steps.add(stepReport);
        runtime.getCaseReport().stage = "STEP_" + stepId;
        try {
            Object response = executeOperation(operationId, rawArgs, rawRequest, runtime, stepReport);
            stepReport.response = runtime.cloneForReport(response);
            Map<String, Object> stepSnapshot = new LinkedHashMap<String, Object>();
            if (rawRequest != null) {
                stepSnapshot.put("request", runtime.getVariables().get("request"));
            }
            stepSnapshot.put("response", response);
            runtime.getSteps().put(stepId, stepSnapshot);
            stepReport.captures = capture(captures, response, runtime);
            assertBlock(assertions, response, runtime, stepReport.assertions, "step");
            stepReport.status = "PASSED";
            return response;
        } catch (Throwable throwable) {
            stepReport.status = "FAILED";
            stepReport.error = buildFailure(throwable);
            throw throwable;
        } finally {
            Map<String, Object> afterSnapshot = runtime.snapshotVisibleVariables();
            stepReport.runtimeDiff = runtime.summarizeVariableDiff(beforeSnapshot, afterSnapshot);
            stepReport.finishedAt = formatNow();
            stepReport.durationMs = Duration.between(startedAt, Instant.now()).toMillis();
        }
    }

    private Object executeOperation(String operationId,
                                    Map<String, Object> rawArgs,
                                    ModuleTestCaseFile.RequestDefinition rawRequest,
                                    ModuleTestRuntime runtime,
                                    ModuleTestStepReport stepReport) {
        Map<String, Object> resolvedArgs = templateResolver.resolveMap(rawArgs, runtime);
        ModuleTestCaseFile.RequestDefinition resolvedRequest = null;
        if (rawRequest != null) {
            resolvedRequest = new ModuleTestCaseFile.RequestDefinition();
            resolvedRequest.setDtoType(rawRequest.getDtoType());
            resolvedRequest.setBody(templateResolver.resolveMap(rawRequest.getBody(), runtime));
            runtime.put("request", resolvedRequest.getBody());
        }
        runtime.put("args", resolvedArgs);
        stepReport.args = cloneMap(runtime, resolvedArgs);
        if (resolvedRequest != null) {
            stepReport.request = cloneMap(runtime, resolvedRequest.getBody());
        }
        ModuleTestOperation operation = operations.get(operationId);
        if (operation == null) {
            throw new IllegalStateException("operation not registered: " + operationId);
        }
        Object response = operation.execute(new ModuleTestOperationContext(runtime, operationId, resolvedArgs, resolvedRequest));
        runtime.put("response", response);
        return response;
    }

    private List<Map<String, Object>> capture(List<ModuleTestCaseFile.CaptureDefinition> captures, Object response, ModuleTestRuntime runtime) {
        List<Map<String, Object>> records = new ArrayList<Map<String, Object>>();
        if (captures == null) {
            return records;
        }
        for (ModuleTestCaseFile.CaptureDefinition capture : captures) {
            Object value = ModuleTestPathSupport.readValue(response, capture.getFrom(), runtime.getObjectMapper());
            runtime.put(capture.getAs(), value);
            Map<String, Object> captureRecord = new LinkedHashMap<String, Object>();
            captureRecord.put("from", capture.getFrom());
            captureRecord.put("as", capture.getAs());
            captureRecord.put("value", runtime.cloneForReport(value));
            records.add(captureRecord);
        }
        return records;
    }

    private void assertBlock(ModuleTestCaseFile.AssertionDefinition assertionDefinition,
                             Object response,
                             ModuleTestRuntime runtime,
                             List<ModuleTestAssertionReport> assertionReports,
                             String scope) {
        if (assertionDefinition == null) {
            return;
        }
        if (assertionDefinition.getResponse() != null) {
            for (ModuleTestCaseFile.ValueAssertion assertion : assertionDefinition.getResponse()) {
                Object expected = templateResolver.resolve(assertion.getEquals(), runtime);
                Object actual = ModuleTestPathSupport.readValue(response, assertion.getPath(), runtime.getObjectMapper());
                ModuleTestAssertionReport report = new ModuleTestAssertionReport();
                report.assertionType = "response";
                report.scope = scope;
                report.path = assertion.getPath();
                report.target = assertion.getPath();
                report.expected = runtime.cloneForReport(expected);
                report.actual = runtime.cloneForReport(actual);
                report.displayName = "响应 " + assertion.getPath() + " 应等于 " + reportValue(expected);
                try {
                    Assertions.assertEquals(normalize(expected), normalize(actual),
                            "response assertion failed at path: " + assertion.getPath());
                    report.passed = true;
                    report.message = "assertion passed";
                } catch (AssertionError error) {
                    report.passed = false;
                    report.message = error.getMessage();
                    assertionReports.add(report);
                    throw error;
                }
                assertionReports.add(report);
            }
        }
        if (assertionDefinition.getDb() != null) {
            for (ModuleTestCaseFile.DbAssertion assertion : assertionDefinition.getDb()) {
                assertDb(assertion, runtime, assertionReports, scope);
            }
        }
    }

    private void assertDb(ModuleTestCaseFile.DbAssertion assertion,
                          ModuleTestRuntime runtime,
                          List<ModuleTestAssertionReport> assertionReports,
                          String scope) {
        String whereClause = templateResolver.resolveToString(assertion.getWhere(), runtime);
        String countSql = "select count(1) from " + assertion.getTable() + " where " + whereClause;
        if (assertion.getCount() != null) {
            Integer actualCount = jdbcTemplate.queryForObject(countSql, Integer.class);
            ModuleTestAssertionReport report = new ModuleTestAssertionReport();
            report.assertionType = "db-count";
            report.scope = scope;
            report.table = assertion.getTable();
            report.whereClause = whereClause;
            report.target = assertion.getTable() + " where " + whereClause;
            report.expected = assertion.getCount();
            report.actual = actualCount;
            report.querySql = countSql;
            report.queryResult = runtime.cloneForReport(actualCount);
            report.displayName = "数据库 " + assertion.getTable() + " where " + whereClause
                    + " 应有 " + reportValue(assertion.getCount()) + " 条";
            try {
                Assertions.assertEquals(assertion.getCount(), actualCount,
                        "db count assertion failed for table: " + assertion.getTable());
                report.passed = true;
                report.message = "db count assertion passed";
            } catch (AssertionError error) {
                report.passed = false;
                report.message = error.getMessage();
                assertionReports.add(report);
                throw error;
            }
            assertionReports.add(report);
        }
        if (assertion.getChecks() == null || assertion.getChecks().isEmpty()) {
            return;
        }
        String querySql = "select * from " + assertion.getTable() + " where " + whereClause + " limit 1";
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(querySql);
        if (rows.isEmpty()) {
            ModuleTestAssertionReport report = new ModuleTestAssertionReport();
            report.assertionType = "db-row";
            report.scope = scope;
            report.table = assertion.getTable();
            report.whereClause = whereClause;
            report.target = assertion.getTable() + " where " + whereClause;
            report.querySql = querySql;
            report.queryResult = runtime.cloneForReport(rows);
            report.passed = false;
            report.displayName = "数据库 " + assertion.getTable() + " where " + whereClause + " 应存在记录";
            report.message = "db row assertion failed, row not found: " + querySql;
            assertionReports.add(report);
            Assertions.fail(report.message);
        }
        Map<String, Object> row = rows.get(0);
        for (ModuleTestCaseFile.DbColumnAssertion columnAssertion : assertion.getChecks()) {
            Object expected = templateResolver.resolve(columnAssertion.getEquals(), runtime);
            Object actual = row.get(columnAssertion.getColumn());
            ModuleTestAssertionReport report = new ModuleTestAssertionReport();
            report.assertionType = "db-column";
            report.scope = scope;
            report.table = assertion.getTable();
            report.whereClause = whereClause;
            report.column = columnAssertion.getColumn();
            report.target = assertion.getTable() + "." + columnAssertion.getColumn() + " where " + whereClause;
            report.expected = runtime.cloneForReport(expected);
            report.actual = runtime.cloneForReport(actual);
            report.querySql = querySql;
            report.queryResult = runtime.cloneForReport(row);
            report.displayName = "数据库 " + assertion.getTable() + "." + columnAssertion.getColumn()
                    + " where " + whereClause + " 应等于 " + reportValue(expected);
            try {
                Assertions.assertEquals(normalize(expected), normalize(actual),
                        "db column assertion failed for " + assertion.getTable() + "." + columnAssertion.getColumn());
                report.passed = true;
                report.message = "db column assertion passed";
            } catch (AssertionError error) {
                report.passed = false;
                report.message = error.getMessage();
                assertionReports.add(report);
                throw error;
            }
            assertionReports.add(report);
        }
    }

    private ModuleTestFailureReport buildFailure(Throwable throwable) {
        ModuleTestFailureReport failureReport = new ModuleTestFailureReport();
        failureReport.type = throwable instanceof AssertionError ? "ASSERTION" : "ERROR";
        failureReport.className = throwable.getClass().getName();
        failureReport.message = throwable.getMessage();
        failureReport.stackTrace = stackTraceOf(throwable);
        return failureReport;
    }

    private String stackTraceOf(Throwable throwable) {
        StringBuilder builder = new StringBuilder();
        builder.append(throwable).append(System.lineSeparator());
        for (StackTraceElement element : throwable.getStackTrace()) {
            builder.append("    at ").append(element).append(System.lineSeparator());
        }
        return builder.toString();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> cloneMap(ModuleTestRuntime runtime, Object value) {
        if (value instanceof Map<?, ?>) {
            Map<?, ?> map = (Map<?, ?>) value;
            return (Map<String, Object>) runtime.cloneForReport(map);
        }
        return new LinkedHashMap<String, Object>();
    }

    private String formatNow() {
        return TIME_FORMATTER.format(Instant.now());
    }

    private String reportValue(Object value) {
        Object normalized = normalize(value);
        return normalized == null ? "null" : String.valueOf(normalized);
    }

    private Object normalize(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof BigDecimal) {
            return ((BigDecimal) value).stripTrailingZeros().toPlainString();
        }
        if (value instanceof Number) {
            return new BigDecimal(String.valueOf(value)).stripTrailingZeros().toPlainString();
        }
        return String.valueOf(value);
    }
}
