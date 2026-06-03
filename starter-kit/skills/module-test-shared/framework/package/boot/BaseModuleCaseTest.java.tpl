package ${basePackage}.moduletest.boot;

import com.fasterxml.jackson.databind.ObjectMapper;
import ${basePackage}.moduletest.engine.ModuleTestCaseFile;
import ${basePackage}.moduletest.engine.ModuleTestCaseLoader;
import ${basePackage}.moduletest.engine.ModuleTestCaseRunner;
import ${basePackage}.moduletest.engine.ModuleTestExecutionContextHolder;
import ${basePackage}.moduletest.engine.ModuleTestRuntime;
import ${basePackage}.moduletest.report.ModuleTestCaseReport;
import ${basePackage}.moduletest.report.ModuleTestFailureReport;
import ${basePackage}.moduletest.report.ModuleTestReportContributor;
import ${basePackage}.moduletest.report.ModuleTestReportWriter;
import ${basePackage}.moduletest.report.ModuleTestRunReportManager;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.function.Executable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.nio.file.Files;
import java.net.URISyntaxException;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@SpringBootTest(classes = ${applicationClass}.class, webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
@ActiveProfiles("moduletest")
@Import(${projectTestConfigurationClass}.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
public abstract class BaseModuleCaseTest extends ModuleTestLocalServerSupport {

    private static final String MODULE_NAME = "${moduleName}";
    private static final int MODULE_TEST_SERVER_PORT = ModuleTestLocalServerSupport.allocatePort();
    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ISO_OFFSET_DATE_TIME.withZone(ZoneId.systemDefault());

    @DynamicPropertySource
    static void registerModuleTestProperties(DynamicPropertyRegistry registry) {
        registry.add("server.port", () -> MODULE_TEST_SERVER_PORT);
    }

    @Autowired
    private ModuleTestCaseLoader moduleTestCaseLoader;

    @Autowired
    private ModuleTestCaseRunner moduleTestCaseRunner;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ModuleTestReportWriter moduleTestReportWriter;

    @Autowired
    private Environment environment;

    @Autowired
    protected ModuleTestStubRegistry stubRegistry;

    @Autowired(required = false)
    private java.util.List<ModuleTestReportContributor> reportContributors = new ArrayList<ModuleTestReportContributor>();

    private ModuleTestRunReportManager reportManager;

    protected Collection<DynamicTest> loadDynamicTests(String classpathLocation) {
        return loadDynamicTests(Collections.singletonList(classpathLocation));
    }

    protected Collection<DynamicTest> loadDynamicTestsFromDirectory(String classpathDirectory) {
        return loadDynamicTests(Collections.singletonList(classpathDirectory));
    }

    protected Collection<DynamicTest> loadDynamicTests(Collection<String> classpathLocations) {
        java.util.List<String> resolvedLocations = resolveClasspathLocations(classpathLocations);
        String caseFileLocation = caseFileLocationSummary(resolvedLocations);
        return loadCaseDefinitions(resolvedLocations).stream()
                .map(item -> DynamicTest.dynamicTest(displayName(item.caseDefinition),
                        (Executable) () -> executeCase(item.caseDefinition, caseFileLocation)))
                .collect(Collectors.toList());
    }

    protected void runSingleCase(String classpathLocation, String caseId) {
        java.util.List<String> resolvedLocations = resolveClasspathLocations(Collections.singletonList(classpathLocation));
        if (resolvedLocations.size() != 1) {
            runSingleCase(resolvedLocations, caseId);
            return;
        }
        ModuleTestCaseFile caseFile = moduleTestCaseLoader.load(resolvedLocations.get(0));
        ModuleTestCaseFile.CaseDefinition caseDefinition = caseFile.getCases().stream()
                .filter(item -> caseId.equals(item.getCaseId()))
                .findFirst()
                .orElseThrow(() -> new NoSuchElementException("case not found: " + caseId));
        executeCase(caseDefinition, resolvedLocations.get(0));
    }

    protected void runSingleCase(Collection<String> classpathLocations, String caseId) {
        CaseWithSource caseWithSource = loadCaseDefinitions(resolveClasspathLocations(classpathLocations)).stream()
                .filter(item -> caseId.equals(item.caseDefinition.getCaseId()))
                .findFirst()
                .orElseThrow(() -> new NoSuchElementException("case not found: " + caseId));
        executeCase(caseWithSource.caseDefinition, caseWithSource.caseFileLocation);
    }

    @AfterAll
    void finishRunReports() {
        if (reportManager != null) {
            reportManager.finishRun();
        }
    }

    private void executeCase(ModuleTestCaseFile.CaseDefinition caseDefinition, String caseFileLocation) {
        resetCaseEnvironment();
        ModuleTestRunReportManager currentReportManager = reportManager(caseFileLocation);
        ModuleTestRuntime runtime = new ModuleTestRuntime(objectMapper, caseDefinition.getCaseId());
        ModuleTestCaseReport caseReport = currentReportManager.createCaseReport(caseDefinition);
        runtime.setCaseReport(caseReport);
        runtime.put("__stubRegistry", stubRegistry);
        ModuleTestExecutionContextHolder.setCurrent(runtime);
        Instant startedAt = Instant.now();
        try {
            moduleTestCaseRunner.run(caseDefinition, runtime);
            caseReport.status = "PASSED";
            caseReport.stage = "COMPLETED";
        } catch (Throwable throwable) {
            caseReport.status = "FAILED";
            if (caseReport.error == null) {
                caseReport.error = buildFailure(throwable);
            }
            if (isBlank(caseReport.stage) || "COMPLETED".equals(caseReport.stage)) {
                caseReport.stage = "ERROR";
            }
            throw throwable;
        } finally {
            caseReport.finishedAt = formatNow();
            caseReport.durationMs = Duration.between(startedAt, Instant.now()).toMillis();
            caseReport.runtimeSnapshot = runtime.snapshotVisibleVariables();
            caseReport.runtimeSummary = buildRuntimeSummary(runtime);
            Object clonedStubInvocations = runtime.cloneForReport(stubRegistry.getAllInvocationRecords());
            if (clonedStubInvocations instanceof Collection<?>) {
                Collection<?> records = (Collection<?>) clonedStubInvocations;
                caseReport.stubInvocations.addAll(records.stream().map(item -> runtime.cloneForReport(item)).collect(Collectors.toList()));
            } else {
                caseReport.stubInvocations.addAll(Collections.emptyList());
            }
            for (ModuleTestReportContributor contributor : reportContributors) {
                contributor.contributeCase(runtime, caseReport);
            }
            currentReportManager.completeCase(caseReport);
            ModuleTestExecutionContextHolder.clear();
        }
    }

    protected void resetCaseEnvironment() {
        stubRegistry.reset();
        for (ModuleTestReportContributor contributor : reportContributors) {
            contributor.resetCaseState();
        }
    }

    private synchronized ModuleTestRunReportManager reportManager(String caseFileLocation) {
        if (reportManager != null) {
            return reportManager;
        }
        Path moduleRoot = resolveModuleRoot();
        String configuredRoot = firstConfiguredProperty("moduletest.report.root", "${projectPropertyPrefix}.moduletest.report.root");
        Path reportRoot = isBlank(configuredRoot)
                ? moduleRoot.resolve(Paths.get("doc", "temp", "test-reports"))
                : Paths.get(configuredRoot);
        Map<String, Object> extraEnvironment = new LinkedHashMap<String, Object>();
        extraEnvironment.put("activeProfiles", environment.getActiveProfiles());
        extraEnvironment.put("springDatasourceUrl", environment.getProperty("spring.datasource.url"));
        extraEnvironment.put("serverPort", environment.getProperty("server.port"));
        Map<String, String> reportStructure = new LinkedHashMap<String, String>();
        reportStructure.put("runSummary", "runs/<runId>/run-summary.js");
        reportStructure.put("environment", "runs/<runId>/environment.js");
        reportStructure.put("caseDetail", "runs/<runId>/cases/<suite>/<caseType>/<caseId>.js");
        extraEnvironment.put("reportStructure", Collections.unmodifiableMap(reportStructure));
        for (ModuleTestReportContributor contributor : reportContributors) {
            contributor.contributeEnvironment(extraEnvironment);
        }
        reportManager = new ModuleTestRunReportManager(
                objectMapper,
                moduleTestReportWriter,
                MODULE_NAME,
                getClass(),
                suiteDisplayName(),
                caseFileLocation,
                moduleRoot,
                reportRoot,
                ModuleTestRunReportManager.defaultEnvironment(
                        MODULE_NAME,
                        getClass(),
                        suiteDisplayName(),
                        caseFileLocation,
                        reportRoot,
                        extraEnvironment));
        return reportManager;
    }

    private Map<String, Object> buildRuntimeSummary(ModuleTestRuntime runtime) {
        Map<String, Object> summary = new LinkedHashMap<String, Object>();
        summary.put("variableKeys", runtime.snapshotVisibleVariables().keySet());
        summary.put("stepIds", runtime.getSteps().keySet());
        summary.put("prepareCount", runtime.getCaseReport().prepareActions.size());
        summary.put("stepCount", runtime.getCaseReport().steps.size());
        return summary;
    }

    private ModuleTestFailureReport buildFailure(Throwable throwable) {
        ModuleTestFailureReport failure = new ModuleTestFailureReport();
        failure.type = throwable instanceof AssertionError ? "ASSERTION" : "ERROR";
        failure.className = throwable.getClass().getName();
        failure.message = throwable.getMessage();
        StringBuilder builder = new StringBuilder();
        builder.append(throwable).append(System.lineSeparator());
        for (StackTraceElement element : throwable.getStackTrace()) {
            builder.append("    at ").append(element).append(System.lineSeparator());
        }
        failure.stackTrace = builder.toString();
        return failure;
    }

    private String displayName(ModuleTestCaseFile.CaseDefinition caseDefinition) {
        return caseDefinition.getCaseId() + " | " + caseDefinition.getTitle();
    }

    private java.util.List<CaseWithSource> loadCaseDefinitions(Collection<String> classpathLocations) {
        if (classpathLocations == null || classpathLocations.isEmpty()) {
            throw new IllegalArgumentException("module test case files must not be empty");
        }
        java.util.List<CaseWithSource> caseDefinitions = new ArrayList<CaseWithSource>();
        Map<String, String> caseSources = new LinkedHashMap<String, String>();
        for (String classpathLocation : classpathLocations) {
            if (isBlank(classpathLocation)) {
                continue;
            }
            ModuleTestCaseFile caseFile = moduleTestCaseLoader.load(classpathLocation);
            if (caseFile.getCases() == null) {
                continue;
            }
            for (ModuleTestCaseFile.CaseDefinition caseDefinition : caseFile.getCases()) {
                String normalizedCaseId = normalize(caseDefinition.getCaseId());
                if (!isBlank(normalizedCaseId)) {
                    String previousSource = caseSources.putIfAbsent(normalizedCaseId, classpathLocation);
                    if (previousSource != null) {
                        throw new IllegalStateException("duplicate module test caseId: "
                                + caseDefinition.getCaseId() + ", files: " + previousSource + ", " + classpathLocation);
                    }
                }
                caseDefinitions.add(new CaseWithSource(caseDefinition, classpathLocation));
            }
        }
        return caseDefinitions;
    }

    private java.util.List<String> resolveClasspathLocations(Collection<String> classpathLocations) {
        if (classpathLocations == null || classpathLocations.isEmpty()) {
            return Collections.emptyList();
        }
        java.util.List<String> resolved = new ArrayList<String>();
        for (String classpathLocation : classpathLocations) {
            resolved.addAll(moduleTestCaseLoader.expandClasspathLocations(classpathLocation));
        }
        return resolved.stream().distinct().collect(Collectors.toList());
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }

    private String caseFileLocationSummary(Collection<String> classpathLocations) {
        if (classpathLocations == null) {
            return "";
        }
        return classpathLocations.stream()
                .filter(item -> !isBlank(item))
                .collect(Collectors.joining(","));
    }

    private Path resolveModuleRoot() {
        String configuredModuleRoot = firstConfiguredProperty("moduletest.module.root", "${projectPropertyPrefix}.moduletest.module.root");
        if (!isBlank(configuredModuleRoot)) {
            return Paths.get(configuredModuleRoot);
        }
        try {
            Path location = Paths.get(getClass().getProtectionDomain().getCodeSource().getLocation().toURI()).toAbsolutePath();
            Path current = Files.isDirectory(location) ? location : location.getParent();
            while (current != null) {
                if (Files.exists(current.resolve("pom.xml")) && Files.exists(current.resolve("src"))) {
                    return current;
                }
                current = current.getParent();
            }
            return location.getParent().getParent();
        } catch (URISyntaxException exception) {
            throw new IllegalStateException("failed to resolve module root", exception);
        }
    }

    private String suiteDisplayName() {
        DisplayName displayName = getClass().getAnnotation(DisplayName.class);
        return displayName == null ? getClass().getSimpleName() : displayName.value();
    }

    private String formatNow() {
        return TIME_FORMATTER.format(Instant.now());
    }

    protected String firstConfiguredProperty(String... keys) {
        for (String key : keys) {
            String value = environment.getProperty(key);
            if (!isBlank(value)) {
                return value;
            }
        }
        return null;
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }

    private static final class CaseWithSource {

        private final ModuleTestCaseFile.CaseDefinition caseDefinition;
        private final String caseFileLocation;

        private CaseWithSource(ModuleTestCaseFile.CaseDefinition caseDefinition, String caseFileLocation) {
            this.caseDefinition = caseDefinition;
            this.caseFileLocation = caseFileLocation;
        }
    }
}
