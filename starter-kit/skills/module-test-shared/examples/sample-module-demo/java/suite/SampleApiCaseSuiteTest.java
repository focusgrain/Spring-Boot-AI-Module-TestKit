package com.example.sample.moduletest.suite;

import com.example.sample.moduletest.boot.BaseSampleModuleCaseTest;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

import java.util.Collection;

public class SampleApiCaseSuiteTest extends BaseSampleModuleCaseTest {

    @TestFactory
    public Collection<DynamicTest> apiCases() {
        return loadDynamicTestsFromDirectory("moduletest/cases/api");
    }
}
