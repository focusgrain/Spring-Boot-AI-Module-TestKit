package ${basePackage}.moduletest.engine;

import java.util.LinkedHashMap;
import java.util.Map;

public class ModuleTestFixtureContext {

    private final ModuleTestRuntime runtime;
    private final String action;
    private final Map<String, Object> args;

    public ModuleTestFixtureContext(ModuleTestRuntime runtime, String action, Map<String, Object> args) {
        this.runtime = runtime;
        this.action = action;
        this.args = args == null ? new LinkedHashMap<String, Object>() : args;
    }

    public ModuleTestRuntime getRuntime() {
        return runtime;
    }

    public String getAction() {
        return action;
    }

    public Map<String, Object> getArgs() {
        return args;
    }
}
