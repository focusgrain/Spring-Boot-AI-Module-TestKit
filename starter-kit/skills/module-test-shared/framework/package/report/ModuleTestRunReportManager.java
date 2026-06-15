package ${basePackage}.moduletest.report;

import com.fasterxml.jackson.databind.ObjectMapper;
import ${basePackage}.moduletest.engine.ModuleTestCaseFile;

import java.io.IOException;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.file.AccessDeniedException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

public class ModuleTestRunReportManager {

    private static final DateTimeFormatter REPORT_TIME_FORMATTER = DateTimeFormatter.ISO_OFFSET_DATE_TIME.withZone(ZoneId.systemDefault());
    private static final String REPORT_VERSION = "v1";
    private static final String REPORTS_GLOBAL = "window.MODULE_TEST_WORKBENCH_REPORTS";
    private static final String REPORT_INDEX_GLOBAL = "window.MODULE_TEST_WORKBENCH_REPORT_INDEX";
    private static final String EXPOSE_ENVIRONMENT_DETAILS_PROPERTY = "moduletest.report.exposeEnvironmentDetails";
    private static final String REDACTED = "<redacted>";
    private static final Object WORKBENCH_INDEX_LOCK = new Object();

    private final ObjectMapper objectMapper;
    private final ModuleTestReportWriter reportWriter;
    private final Path moduleRoot;
    private final Path reportRoot;
    private final Path runDirectory;
    private final ModuleTestRunReport runReport;
    private final Instant runStartedAt;

    public ModuleTestRunReportManager(ObjectMapper objectMapper,
                                      ModuleTestReportWriter reportWriter,
                                      String moduleName,
                                      Class<?> suiteClass,
                                      String suiteDisplayName,
                                      String caseFile,
                                      Path reportRoot,
                                      Map<String, Object> environment) {
        this(objectMapper, reportWriter, moduleName, suiteClass, suiteDisplayName, caseFile, null, reportRoot, environment);
    }

    public ModuleTestRunReportManager(ObjectMapper objectMapper,
                                      ModuleTestReportWriter reportWriter,
                                      String moduleName,
                                      Class<?> suiteClass,
                                      String suiteDisplayName,
                                      String caseFile,
                                      Path moduleRoot,
                                      Path reportRoot,
                                      Map<String, Object> environment) {
        this.objectMapper = objectMapper;
        this.reportWriter = reportWriter;
        this.moduleRoot = moduleRoot == null ? null : moduleRoot.toAbsolutePath().normalize();
        this.reportRoot = reportRoot;
        this.runStartedAt = Instant.now();
        this.runReport = new ModuleTestRunReport();
        this.runReport.reportVersion = REPORT_VERSION;
        this.runReport.runId = buildRunId(suiteClass.getSimpleName(), runStartedAt);
        this.runReport.module = moduleName;
        this.runReport.moduleName = moduleName;
        this.runReport.suiteName = suiteDisplayName;
        this.runReport.suiteClass = suiteClass.getName();
        this.runReport.suiteDisplayName = suiteDisplayName;
        this.runReport.caseFile = caseFile;
        this.runReport.status = "RUNNING";
        this.runReport.startedAt = formatTime(runStartedAt);
        this.runReport.environment = new LinkedHashMap<String, Object>(environment);
        this.runDirectory = reportRoot.resolve("runs").resolve(runReport.runId);
        writeRunFiles();
    }

    public synchronized ModuleTestCaseReport createCaseReport(ModuleTestCaseFile.CaseDefinition caseDefinition) {
        ModuleTestCaseReport report = new ModuleTestCaseReport();
        report.reportVersion = REPORT_VERSION;
        report.runId = runReport.runId;
        report.module = runReport.module;
        report.moduleName = runReport.moduleName;
        report.suiteName = runReport.suiteName;
        report.suiteClass = runReport.suiteClass;
        report.suiteDisplayName = runReport.suiteDisplayName;
        report.caseFile = runReport.caseFile;
        report.caseId = caseDefinition.getCaseId();
        report.title = caseDefinition.getTitle();
        report.type = caseDefinition.getType();
        report.priority = caseDefinition.getPriority();
        report.caseNature = caseDefinition.getCaseNature();
        report.entryClass = caseDefinition.getEntryClass();
        report.entryMethod = caseDefinition.getEntryMethod();
        report.businessDomain = caseDefinition.getBusinessDomain();
        report.businessFlow = caseDefinition.getBusinessFlow();
        report.scenarioVariant = caseDefinition.getScenarioVariant();
        report.primaryOperation = caseDefinition.getPrimaryOperation();
        if (caseDefinition.getCoveredOperations() != null) {
            report.coveredOperations.addAll(caseDefinition.getCoveredOperations());
        }
        if (caseDefinition.getTags() != null) {
            report.tags.addAll(caseDefinition.getTags());
        }
        report.caseFingerprint = fingerprint(caseDefinition);
        report.status = "RUNNING";
        report.stage = "STARTING";
        report.startedAt = formatTime(Instant.now());
        report.environment = new LinkedHashMap<String, Object>(runReport.environment);
        return report;
    }

    public synchronized void completeCase(ModuleTestCaseReport caseReport) {
        writeCaseReport(caseReport);
        ModuleTestCaseSummary summary = new ModuleTestCaseSummary();
        summary.caseId = caseReport.caseId;
        summary.title = caseReport.title;
        summary.type = caseReport.type;
        summary.priority = caseReport.priority;
        summary.caseNature = caseReport.caseNature;
        summary.entryClass = caseReport.entryClass;
        summary.entryMethod = caseReport.entryMethod;
        summary.businessDomain = caseReport.businessDomain;
        summary.businessFlow = caseReport.businessFlow;
        summary.scenarioVariant = caseReport.scenarioVariant;
        summary.primaryOperation = caseReport.primaryOperation;
        summary.status = caseReport.status;
        summary.stage = caseReport.stage;
        summary.startedAt = caseReport.startedAt;
        summary.finishedAt = caseReport.finishedAt;
        summary.durationMs = caseReport.durationMs;
        summary.reportPath = caseReport.reportPath;
        summary.errorMessage = caseReport.error == null ? null : caseReport.error.message;
        runReport.caseResults.add(summary);
        recalculateRunSummary();
        writeRunFiles();
    }

    public synchronized void finishRun() {
        runReport.finishedAt = formatTime(Instant.now());
        runReport.durationMs = Duration.between(runStartedAt, Instant.now()).toMillis();
        if (runReport.failedCases > 0) {
            runReport.status = "FAILED";
        } else if (runReport.totalCases == 0) {
            runReport.status = "EMPTY";
        } else {
            runReport.status = "PASSED";
        }
        writeRunFiles();
    }

    public Path getRunDirectory() {
        return runDirectory;
    }

    public String getRunId() {
        return runReport.runId;
    }

    private void recalculateRunSummary() {
        runReport.totalCases = runReport.caseResults.size();
        runReport.passedCases = (int) runReport.caseResults.stream()
                .filter(item -> "PASSED".equals(item.status))
                .count();
        runReport.failedCases = runReport.totalCases - runReport.passedCases;
        if (runReport.failedCases > 0) {
            runReport.status = "FAILED";
        } else if (runReport.totalCases > 0) {
            runReport.status = "PASSED";
        }
        runReport.finishedAt = formatTime(Instant.now());
        runReport.durationMs = Duration.between(runStartedAt, Instant.now()).toMillis();
    }

    private void writeRunFiles() {
        writeReportJavaScript(runDirectory.resolve("run-summary.js"), "run-summary", "runs/" + runReport.runId + "/run-summary.js", runReport);
        writeReportJavaScript(runDirectory.resolve("environment.js"), "environment", "runs/" + runReport.runId + "/environment.js", runReport.environment);
        writeWorkbenchIndex();
    }

    private void writeCaseReport(ModuleTestCaseReport caseReport) {
        String suiteDir = sanitizePathSegment(simpleName(runReport.suiteClass));
        String typeDir = sanitizePathSegment(isBlank(caseReport.type) ? "unknown" : caseReport.type);
        String fileName = sanitizePathSegment(caseReport.caseId) + ".js";
        Path output = runDirectory.resolve("cases").resolve(suiteDir).resolve(typeDir).resolve(fileName);
        caseReport.reportPath = reportRoot.relativize(output).toString().replace('\\', '/');
        writeReportJavaScript(output, "case-detail", caseReport.reportPath, caseReport);
    }

    private void writeWorkbenchIndex() {
        synchronized (WORKBENCH_INDEX_LOCK) {
            writeWorkbenchIndexWithFileLock();
        }
    }

    private void writeWorkbenchIndexWithFileLock() {
        Path indexPath = reportRoot.resolve("workbench-index.js");
        Path lockPath = reportRoot.resolve("workbench-index.lock");
        try {
            Files.createDirectories(reportRoot);
            try (FileChannel channel = FileChannel.open(lockPath, StandardOpenOption.CREATE, StandardOpenOption.WRITE);
                 FileLock ignored = channel.lock()) {
                Set<String> files = readExistingWorkbenchIndex(indexPath);
                files.add("runs/" + runReport.runId + "/run-summary.js");
                files.add("runs/" + runReport.runId + "/environment.js");
                for (ModuleTestCaseSummary summary : runReport.caseResults) {
                    if (summary.reportPath != null && !isBlank(summary.reportPath)) {
                        files.add(summary.reportPath);
                    }
                }
                Map<String, Object> index = new LinkedHashMap<String, Object>();
                index.put("generatedAt", formatTime(Instant.now()));
                index.put("reportRoot", reportRootForMetadata(reportRoot));
                index.put("files", new ArrayList<String>(files));
                writeReportIndexJavaScriptAtomically(indexPath, index);
                writeWorkbenchDataFile();
            }
        } catch (IOException exception) {
            throw new IllegalStateException("failed to write module test workbench index: " + indexPath, exception);
        }
    }

    private void writeWorkbenchDataFile() throws IOException {
        Path workbenchDirectory = resolveWorkbenchDirectory();
        if (workbenchDirectory == null || !Files.isDirectory(workbenchDirectory)) {
            return;
        }
        Path manifestPath = workbenchDirectory.resolve("workbench-manifest.json");
        List<Map<String, Object>> files = new ArrayList<Map<String, Object>>();
        Map<?, ?> manifest = Files.exists(manifestPath)
                ? objectMapper.readValue(manifestPath.toFile(), Map.class)
                : Collections.emptyMap();
        addWorkbenchScannedFiles(files);
        Object manifestFiles = manifest.get("files");
        if (manifestFiles instanceof List<?>) {
            List<?> list = (List<?>) manifestFiles;
            for (Object item : list) {
                addWorkbenchManifestFile(workbenchDirectory, files, item);
            }
        }
        Map<String, Object> data = new LinkedHashMap<String, Object>();
        data.put("generatedAt", formatTime(Instant.now()));
        data.put("projectName", manifest.get("projectName"));
        data.put("moduleName", manifest.get("moduleName"));
        data.put("files", files);
        writeJavaScriptDataAtomically(workbenchDirectory.resolve("workbench-data.js"), data);
    }

    private Path resolveWorkbenchDirectory() {
        Path moduleDirectory = resolveModuleDirectory();
        return moduleDirectory == null ? null : moduleDirectory.resolve("src/test/resources/case-workbench");
    }

    private Path resolveModuleDirectory() {
        if (moduleRoot != null) {
            return moduleRoot;
        }
        Path tempDirectory = reportRoot.getParent();
        Path docDirectory = tempDirectory == null ? null : tempDirectory.getParent();
        return docDirectory == null ? null : docDirectory.getParent();
    }

    private void addWorkbenchScannedFiles(List<Map<String, Object>> files) throws IOException {
        Path moduleDirectory = resolveModuleDirectory();
        if (moduleDirectory == null) {
            return;
        }
        Path resourceDirectory = moduleDirectory.resolve("src/test/resources");
        addWorkbenchScannedDirectory(files, moduleDirectory, resourceDirectory.resolve("moduletest/cases"),
                Collections.unmodifiableSet(new LinkedHashSet<String>(Arrays.asList(".yaml", ".yml", ".json"))));
        addWorkbenchScannedDirectory(files, moduleDirectory, resourceDirectory.resolve("moduletest/metadata"),
                Collections.unmodifiableSet(new LinkedHashSet<String>(Arrays.asList(".json", ".yaml", ".yml"))));
    }

    private void addWorkbenchScannedDirectory(List<Map<String, Object>> files,
                                              Path moduleDirectory,
                                              Path directory,
                                              Set<String> extensions) throws IOException {
        if (!Files.isDirectory(directory)) {
            return;
        }
        try (Stream<Path> stream = Files.walk(directory)) {
            stream.filter(Files::isRegularFile)
                    .filter(path -> extensions.contains(fileExtension(path)))
                    .sorted(Comparator.comparing(path -> moduleDirectory.relativize(path).toString().replace('\\', '/')))
                    .forEach(path -> addWorkbenchFile(files, moduleDirectory.relativize(path).toString().replace('\\', '/'), path));
        }
    }

    private void addWorkbenchManifestFile(Path workbenchDirectory, List<Map<String, Object>> files, Object item) {
        Map<?, ?> entry = item instanceof Map<?, ?> ? (Map<?, ?>) item : null;
        String path = entry == null ? normalizeText(item) : normalizeText(firstNonBlank(entry.get("path"), entry.get("url")));
        if (path == null) {
            return;
        }
        String displayPath = entry == null ? path : normalizeText(firstNonBlank(entry.get("displayPath"), path));
        Path resolvedPath = workbenchDirectory.resolve(path).normalize();
        addWorkbenchFile(files, displayPath, resolvedPath);
    }

    private void addWorkbenchFile(List<Map<String, Object>> files, String displayPath, Path resolvedPath) {
        try {
            if (!Files.isRegularFile(resolvedPath)) {
                return;
            }
            String normalizedDisplayPath = displayPath.replace('\\', '/');
            for (Map<String, Object> file : files) {
                if (normalizedDisplayPath.equals(file.get("path"))) {
                    return;
                }
            }
            Map<String, Object> file = new LinkedHashMap<String, Object>();
            file.put("path", normalizedDisplayPath);
            file.put("text", new String(Files.readAllBytes(resolvedPath), StandardCharsets.UTF_8));
            files.add(file);
        } catch (IOException ignored) {
            // Keep the workbench usable even if one optional file is missing or unreadable.
        }
    }

    private String fileExtension(Path path) {
        String fileName = path.getFileName() == null ? "" : path.getFileName().toString();
        int dotIndex = fileName.lastIndexOf('.');
        return dotIndex < 0 ? "" : fileName.substring(dotIndex).toLowerCase();
    }

    private Object firstNonBlank(Object first, Object second) {
        String firstText = normalizeText(first);
        return firstText == null ? second : firstText;
    }

    private String normalizeText(Object value) {
        if (value == null) {
            return null;
        }
        String text = String.valueOf(value).trim();
        return isBlank(text) ? null : text;
    }

    private Set<String> readExistingWorkbenchIndex(Path indexPath) {
        Set<String> files = new LinkedHashSet<String>();
        if (!Files.exists(indexPath)) {
            return files;
        }
        try {
            Map<?, ?> existing = readWorkbenchIndex(indexPath);
            Object existingFiles = existing.get("files");
            if (existingFiles instanceof List<?>) {
                List<?> list = (List<?>) existingFiles;
                for (Object item : list) {
                    String reportPath = normalizeReportPath(item);
                    if (reportPath != null && reportFileExists(reportPath)) {
                        files.add(reportPath);
                    }
                }
            }
        } catch (Exception ignored) {
            // Rebuild the index from the current run if the previous index is unreadable.
        }
        return files;
    }

    private String normalizeReportPath(Object item) {
        if (item == null) {
            return null;
        }
        String value = String.valueOf(item).trim().replace('\\', '/');
        if (isBlank(value) || value.startsWith("/") || value.contains("..")) {
            return null;
        }
        return value;
    }

    private boolean reportFileExists(String reportPath) {
        Path normalizedRoot = reportRoot.toAbsolutePath().normalize();
        Path resolvedPath = normalizedRoot.resolve(reportPath).normalize();
        return resolvedPath.startsWith(normalizedRoot) && Files.exists(resolvedPath);
    }

    private Map<?, ?> readWorkbenchIndex(Path indexPath) throws IOException {
        String content = new String(Files.readAllBytes(indexPath), StandardCharsets.UTF_8).trim();
        int start = content.indexOf('{');
        int end = content.lastIndexOf('}');
        if (start < 0 || end < start) {
            return Collections.emptyMap();
        }
        return objectMapper.readValue(content.substring(start, end + 1), Map.class);
    }

    private void writeReportJavaScript(Path output, String kind, String reportPath, Object data) {
        try {
            Map<String, Object> payload = new LinkedHashMap<String, Object>();
            payload.put("path", reportPath);
            payload.put("kind", kind);
            payload.put("data", reportWriter.sanitize(data));
            writeReportJavaScriptAtomically(output, payload);
        } catch (IOException exception) {
            throw new IllegalStateException("failed to write module test report: " + output, exception);
        }
    }

    private void writeReportJavaScriptAtomically(Path output, Map<String, Object> payload) throws IOException {
        Files.createDirectories(output.getParent());
        Path tempPath = createSiblingTempFile(output);
        String json = objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(payload);
        String script = REPORTS_GLOBAL + " = " + REPORTS_GLOBAL + " || [];\n"
                + REPORTS_GLOBAL + ".push(" + json + ");\n";
        Files.write(tempPath, script.getBytes(StandardCharsets.UTF_8));
        moveAtomically(tempPath, output);
    }

    private void writeReportIndexJavaScriptAtomically(Path indexPath, Object value) throws IOException {
        Object sanitized = reportWriter.sanitize(value);
        Path tempPath = createSiblingTempFile(indexPath);
        String json = objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(sanitized);
        Files.write(tempPath, (REPORT_INDEX_GLOBAL + " = " + json + ";\n").getBytes(StandardCharsets.UTF_8));
        moveAtomically(tempPath, indexPath);
    }

    private void writeJavaScriptDataAtomically(Path dataPath, Object value) throws IOException {
        Object sanitized = reportWriter.sanitize(value);
        Path tempPath = createSiblingTempFile(dataPath);
        String json = objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(sanitized);
        Files.write(tempPath, ("window.MODULE_TEST_WORKBENCH_DATA = " + json + ";\n").getBytes(StandardCharsets.UTF_8));
        moveAtomically(tempPath, dataPath);
    }

    private Path createSiblingTempFile(Path targetPath) throws IOException {
        Files.createDirectories(targetPath.getParent());
        String prefix = targetPath.getFileName().toString().replace('.', '_');
        if (prefix.length() < 3) {
            prefix = "mtd_" + prefix;
        }
        return Files.createTempFile(targetPath.getParent(), prefix + "_", ".tmp");
    }

    private void moveAtomically(Path tempPath, Path targetPath) throws IOException {
        try {
            Files.move(tempPath, targetPath, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException | AccessDeniedException exception) {
            replaceWithRetry(tempPath, targetPath);
        }
    }

    private void replaceWithRetry(Path tempPath, Path targetPath) throws IOException {
        byte[] content = Files.readAllBytes(tempPath);
        IOException lastException = null;
        for (int attempt = 0; attempt < 5; attempt++) {
            try {
                Files.write(targetPath, content, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING, StandardOpenOption.WRITE);
                deleteTempQuietly(tempPath);
                return;
            } catch (IOException exception) {
                lastException = exception;
                if (attempt == 4) {
                    break;
                }
                sleepQuietly(100L * (attempt + 1));
            }
        }
        throw lastException == null ? new IOException("failed to replace file: " + targetPath) : lastException;
    }

    private void deleteTempQuietly(Path tempPath) {
        try {
            Files.deleteIfExists(tempPath);
        } catch (IOException ignored) {
            tempPath.toFile().deleteOnExit();
        }
    }

    private void sleepQuietly(long millis) throws IOException {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IOException("interrupted while retrying file replacement", exception);
        }
    }

    private String fingerprint(ModuleTestCaseFile.CaseDefinition caseDefinition) {
        try {
            byte[] bytes = objectMapper.writeValueAsBytes(caseDefinition);
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
            StringBuilder builder = new StringBuilder();
            for (byte item : digest) {
                builder.append(String.format("%02x", item));
            }
            return builder.toString();
        } catch (Exception exception) {
            return Integer.toHexString(String.valueOf(caseDefinition).getBytes(StandardCharsets.UTF_8).length);
        }
    }

    private String buildRunId(String suiteName, Instant instant) {
        String time = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss").withZone(ZoneId.systemDefault()).format(instant);
        return time + "-" + sanitizePathSegment(suiteName);
    }

    private String formatTime(Instant instant) {
        return REPORT_TIME_FORMATTER.format(instant);
    }

    private String sanitizePathSegment(String value) {
        if (isBlank(value)) {
            return "unknown";
        }
        return value.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }

    private String simpleName(String className) {
        int index = className == null ? -1 : className.lastIndexOf('.');
        return index < 0 ? className : className.substring(index + 1);
    }

    public static Map<String, Object> defaultEnvironment(String moduleName,
                                                         Class<?> suiteClass,
                                                         String suiteDisplayName,
                                                         String caseFile,
                                                         Path reportRoot,
                                                         Map<String, Object> extraEnvironment) {
        Map<String, Object> environment = new LinkedHashMap<String, Object>();
        environment.put("generatedAt", REPORT_TIME_FORMATTER.format(Instant.now()));
        environment.put("module", moduleName);
        environment.put("moduleName", moduleName);
        environment.put("suiteName", suiteDisplayName);
        environment.put("suiteClass", suiteClass.getName());
        environment.put("suiteDisplayName", suiteDisplayName);
        environment.put("caseFile", caseFile);
        environment.put("reportRoot", reportRootForMetadata(reportRoot));
        environment.put("javaVersion", System.getProperty("java.version"));
        environment.put("osName", System.getProperty("os.name"));
        environment.put("osArch", System.getProperty("os.arch"));
        environment.put("userName", environmentDetail(System.getProperty("user.name")));
        environment.put("hostName", environmentDetail(resolveHostName()));
        if (extraEnvironment != null) {
            environment.putAll(extraEnvironment);
        }
        return environment;
    }

    private static String reportRootForMetadata(Path reportRoot) {
        if (reportRoot == null) {
            return null;
        }
        if (exposeEnvironmentDetails()) {
            return reportRoot.toString().replace('\\', '/');
        }
        Path fileName = reportRoot.getFileName();
        return fileName == null ? REDACTED : fileName.toString();
    }

    private static String environmentDetail(String value) {
        if (exposeEnvironmentDetails()) {
            return value;
        }
        return isBlank(value) ? value : REDACTED;
    }

    private static boolean exposeEnvironmentDetails() {
        return Boolean.parseBoolean(System.getProperty(EXPOSE_ENVIRONMENT_DETAILS_PROPERTY, "false"));
    }

    private static String resolveHostName() {
        try {
            return InetAddress.getLocalHost().getHostName();
        } catch (Exception exception) {
            return "unknown";
        }
    }
}
