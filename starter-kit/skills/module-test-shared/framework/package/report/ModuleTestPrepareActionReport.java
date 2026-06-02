package ${basePackage}.moduletest.report;

import java.util.LinkedHashMap;
import java.util.Map;

public class ModuleTestPrepareActionReport {

    public String action;
    public String saveAs;
    public String status;
    public String startedAt;
    public String finishedAt;
    public long durationMs;
    public Map<String, Object> args = new LinkedHashMap<String, Object>();
    public Object result;
    public Map<String, Object> runtimeDiff = new LinkedHashMap<String, Object>();
    public ModuleTestFailureReport error;
}
