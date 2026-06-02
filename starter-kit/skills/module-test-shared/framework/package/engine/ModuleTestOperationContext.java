package ${basePackage}.moduletest.engine;

import java.util.LinkedHashMap;
import java.util.Map;

public class ModuleTestOperationContext {

    private final ModuleTestRuntime runtime;
    private final String operation;
    private final Map<String, Object> args;
    private final ModuleTestCaseFile.RequestDefinition request;

    public ModuleTestOperationContext(ModuleTestRuntime runtime,
                                      String operation,
                                      Map<String, Object> args,
                                      ModuleTestCaseFile.RequestDefinition request) {
        this.runtime = runtime;
        this.operation = operation;
        this.args = args == null ? new LinkedHashMap<String, Object>() : args;
        this.request = request;
    }

    public ModuleTestRuntime getRuntime() {
        return runtime;
    }

    public String getOperation() {
        return operation;
    }

    public Map<String, Object> getArgs() {
        return args;
    }

    public ModuleTestCaseFile.RequestDefinition getRequest() {
        return request;
    }
}
