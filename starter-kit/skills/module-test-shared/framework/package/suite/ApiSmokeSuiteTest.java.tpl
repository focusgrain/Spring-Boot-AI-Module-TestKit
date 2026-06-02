package ${basePackage}.moduletest.suite;

import ${basePackage}.moduletest.boot.BaseModuleCaseTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

import java.util.Collection;

@DisplayName("${moduleName} API Smoke Suite")
class ${apiSmokeSuiteClass} extends BaseModuleCaseTest {

    private static final String CASE_DIRECTORY = "moduletest/cases/api";

    @TestFactory
    Collection<DynamicTest> smokeCases() {
        return loadDynamicTestsFromDirectory(CASE_DIRECTORY);
    }

    @Test
    void runSingleSmokeCase() {
        runSingleCase("${singleApiCasePath}", "${singleApiCaseId}");
    }
}
