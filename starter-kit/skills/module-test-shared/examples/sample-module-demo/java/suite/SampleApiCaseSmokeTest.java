package com.example.sample.moduletest.suite;

import com.example.sample.moduletest.boot.BaseSampleModuleCaseTest;
import org.junit.jupiter.api.Test;

public class SampleApiCaseSmokeTest extends BaseSampleModuleCaseTest {

    @Test
    public void shouldRunSampleOperationPrepareCase() {
        runSingleCase("moduletest/cases/api/SampleOperationClient/prepareSampleOperation/success/sample-operation-prepare.yaml",
                "API-DEMO-PREPARE-001");
    }
}
