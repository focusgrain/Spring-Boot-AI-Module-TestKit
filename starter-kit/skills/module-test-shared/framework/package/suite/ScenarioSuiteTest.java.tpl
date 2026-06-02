package ${basePackage}.moduletest.suite;

import ${basePackage}.moduletest.boot.BaseModuleCaseTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

import java.util.Collection;

@DisplayName("${moduleName} Scenario Suite")
class ${scenarioSuiteClass} extends BaseModuleCaseTest {

    private static final String CASE_DIRECTORY = "moduletest/cases/scenario";

    @TestFactory
    Collection<DynamicTest> scenarioCases() {
        return loadDynamicTestsFromDirectory(CASE_DIRECTORY);
    }
}
