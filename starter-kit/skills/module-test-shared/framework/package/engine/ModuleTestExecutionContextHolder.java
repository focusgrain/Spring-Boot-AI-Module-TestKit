package ${basePackage}.moduletest.engine;

public final class ModuleTestExecutionContextHolder {

    private static final ThreadLocal<ModuleTestRuntime> CURRENT = new ThreadLocal<ModuleTestRuntime>();

    private ModuleTestExecutionContextHolder() {
    }

    public static void setCurrent(ModuleTestRuntime runtime) {
        CURRENT.set(runtime);
    }

    public static ModuleTestRuntime getCurrent() {
        return CURRENT.get();
    }

    public static void clear() {
        CURRENT.remove();
    }
}
