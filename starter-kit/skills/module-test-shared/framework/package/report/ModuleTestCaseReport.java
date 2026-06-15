package ${basePackage}.moduletest.report;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ModuleTestCaseReport {

    public String reportVersion;
    public String runId;
    public String module;
    public String moduleName;
    public String suiteName;
    public String suiteClass;
    public String suiteDisplayName;
    public String caseFile;
    public String caseId;
    public String title;
    public String type;
    public String priority;
    public String caseNature;
    public String entryClass;
    public String entryMethod;
    public String businessDomain;
    public String businessFlow;
    public String scenarioVariant;
    public String primaryOperation;
    public List<String> coveredOperations = new ArrayList<String>();
    public List<String> tags = new ArrayList<String>();
    public String caseFingerprint;
    public String status;
    public String stage;
    public String startedAt;
    public String finishedAt;
    public long durationMs;
    public String reportPath;
    public List<ModuleTestPrepareActionReport> prepareActions = new ArrayList<ModuleTestPrepareActionReport>();
    public List<ModuleTestStepReport> steps = new ArrayList<ModuleTestStepReport>();
    public List<ModuleTestAssertionReport> finalAssertions = new ArrayList<ModuleTestAssertionReport>();
    public Map<String, Object> runtimeSnapshot = new LinkedHashMap<String, Object>();
    public Map<String, Object> runtimeSummary = new LinkedHashMap<String, Object>();
    public Map<String, Object> environment = new LinkedHashMap<String, Object>();
    public Map<String, Object> diagnostics = new LinkedHashMap<String, Object>();
    public List<Object> stubInvocations = new ArrayList<Object>();
    public ModuleTestFailureReport error;
}
