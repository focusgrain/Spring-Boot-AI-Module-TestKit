package ${basePackage}.moduletest.report;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ModuleTestStepReport {

    public String stepId;
    public String operation;
    public String status;
    public String startedAt;
    public String finishedAt;
    public long durationMs;
    public Map<String, Object> args = new LinkedHashMap<String, Object>();
    public Map<String, Object> request = new LinkedHashMap<String, Object>();
    public Object response;
    public List<Map<String, Object>> captures = new ArrayList<Map<String, Object>>();
    public List<ModuleTestAssertionReport> assertions = new ArrayList<ModuleTestAssertionReport>();
    public Map<String, Object> runtimeDiff = new LinkedHashMap<String, Object>();
    public ModuleTestFailureReport error;
}
