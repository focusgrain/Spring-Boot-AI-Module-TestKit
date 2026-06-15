package com.example.sample.moduletest.suite;

import com.example.sample.moduletest.boot.BaseSampleModuleCaseTest;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

import java.util.Collection;

public class SampleScenarioCaseSuiteTest extends BaseSampleModuleCaseTest {

    @TestFactory
    public Collection<DynamicTest> scenarioCases() {
        return loadDynamicTestsFromDirectory("moduletest/cases/scenario");
    }
}
