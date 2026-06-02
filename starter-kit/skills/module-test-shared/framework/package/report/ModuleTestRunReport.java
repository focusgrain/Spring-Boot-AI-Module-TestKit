package ${basePackage}.moduletest.report;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ModuleTestRunReport {

    public String reportVersion;
    public String runId;
    public String module;
    public String moduleName;
    public String suiteName;
    public String suiteClass;
    public String suiteDisplayName;
    public String caseFile;
    public String status;
    public String startedAt;
    public String finishedAt;
    public long durationMs;
    public int totalCases;
    public int passedCases;
    public int failedCases;
    public Map<String, Object> environment = new LinkedHashMap<String, Object>();
    public List<ModuleTestCaseSummary> caseResults = new ArrayList<ModuleTestCaseSummary>();
}
