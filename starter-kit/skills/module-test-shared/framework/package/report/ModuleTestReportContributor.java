package ${basePackage}.moduletest.report;

import ${basePackage}.moduletest.engine.ModuleTestRuntime;

import java.util.Map;

public interface ModuleTestReportContributor {

    default void contributeEnvironment(Map<String, Object> environment) {
    }

    default void contributeCase(ModuleTestRuntime runtime, ModuleTestCaseReport caseReport) {
    }

    default void resetCaseState() {
    }
}
