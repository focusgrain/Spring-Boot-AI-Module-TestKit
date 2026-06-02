package com.secow.domain.asset.moduletest.boot;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.secow.domain.asset.DacAssetApplication;
import com.secow.domain.asset.moduletest.engine.ModuleTestCaseFile;
import com.secow.domain.asset.moduletest.engine.ModuleTestCaseLoader;
import com.secow.domain.asset.moduletest.engine.ModuleTestCaseRunner;
import com.secow.domain.asset.moduletest.engine.ModuleTestExecutionContextHolder;
import com.secow.domain.asset.moduletest.engine.ModuleTestRuntime;
import com.secow.repo.chain.client.api.ChainClient;
import com.secow.repo.hsm.client.api.HsmClient;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.function.Executable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@SpringBootTest(classes = DacAssetApplication.class, webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
@ActiveProfiles("moduletest")
@Import(AssetModuleTestConfiguration.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
public abstract class BaseAssetModuleCaseTest {

    private static final int MODULE_TEST_SERVER_PORT = ModuleTestLocalServerSupport.allocatePort();

    @DynamicPropertySource
    static void registerModuleTestHttpProperties(DynamicPropertyRegistry registry) {
        registry.add("server.port", () -> MODULE_TEST_SERVER_PORT);
        registry.add("dac.feign.local.url", () -> "http://127.0.0.1:" + MODULE_TEST_SERVER_PORT);
    }

    @Autowired
    private ModuleTestCaseLoader moduleTestCaseLoader;

    @Autowired
    private ModuleTestCaseRunner moduleTestCaseRunner;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private HsmClient hsmClient;

    @Autowired
    private ChainClient chainClient;

    @Autowired
    private ModuleTestStubRegistry moduleTestStubRegistry;

    protected Collection<DynamicTest> loadDynamicTests(String classpathLocation) {
        return loadDynamicTests(Collections.singletonList(classpathLocation));
    }

    protected Collection<DynamicTest> loadDynamicTestsFromDirectory(String classpathDirectory) {
        return loadDynamicTests(Collections.singletonList(classpathDirectory));
    }

    protected Collection<DynamicTest> loadDynamicTests(Collection<String> classpathLocations) {
        return loadCaseDefinitions(resolveClasspathLocations(classpathLocations)).stream()
                .map(item -> DynamicTest.dynamicTest(displayName(item.caseDefinition), (Executable) () -> {
                    executeCase(item.caseDefinition);
                }))
                .collect(Collectors.toList());
    }

    protected void runSingleCase(String classpathLocation, String caseId) {
        java.util.List<String> resolvedLocations = resolveClasspathLocations(Collections.singletonList(classpathLocation));
        if (resolvedLocations.size() != 1) {
            runSingleCase(resolvedLocations, caseId);
            return;
        }
        ModuleTestCaseFile caseFile = moduleTestCaseLoader.load(resolvedLocations.get(0));
        ModuleTestCaseFile.CaseDefinition caseDefinition = caseFile.getCases().stream()
                .filter(item -> caseId.equals(item.getCaseId()))
                .findFirst()
                .orElseThrow(() -> new NoSuchElementException("case not found: " + caseId));
        executeCase(caseDefinition);
    }

    protected void runSingleCase(Collection<String> classpathLocations, String caseId) {
        CaseWithSource caseWithSource = loadCaseDefinitions(resolveClasspathLocations(classpathLocations)).stream()
                .filter(item -> caseId.equals(item.caseDefinition.getCaseId()))
                .findFirst()
                .orElseThrow(() -> new NoSuchElementException("case not found: " + caseId));
        executeCase(caseWithSource.caseDefinition);
    }

    private void executeCase(ModuleTestCaseFile.CaseDefinition caseDefinition) {
        resetCaseEnvironment();
        ModuleTestRuntime runtime = new ModuleTestRuntime(objectMapper, caseDefinition.getCaseId());
        runtime.put("__stubRegistry", moduleTestStubRegistry);
        ModuleTestExecutionContextHolder.setCurrent(runtime);
        try {
            moduleTestCaseRunner.run(caseDefinition, runtime);
        } finally {
            ModuleTestExecutionContextHolder.clear();
        }
    }

    private String displayName(ModuleTestCaseFile.CaseDefinition caseDefinition) {
        return caseDefinition.getCaseId() + " | " + caseDefinition.getTitle();
    }

    protected void resetCaseEnvironment() {
        moduleTestStubRegistry.reset();
    }

    private java.util.List<CaseWithSource> loadCaseDefinitions(Collection<String> classpathLocations) {
        if (classpathLocations == null || classpathLocations.isEmpty()) {
            throw new IllegalArgumentException("module test case files must not be empty");
        }
        java.util.List<CaseWithSource> caseDefinitions = new ArrayList<CaseWithSource>();
        Map<String, String> caseSources = new LinkedHashMap<String, String>();
        for (String classpathLocation : classpathLocations) {
            if (classpathLocation == null || classpathLocation.isBlank()) {
                continue;
            }
            ModuleTestCaseFile caseFile = moduleTestCaseLoader.load(classpathLocation);
            if (caseFile.getCases() == null) {
                continue;
            }
            for (ModuleTestCaseFile.CaseDefinition caseDefinition : caseFile.getCases()) {
                String normalizedCaseId = normalize(caseDefinition.getCaseId());
                if (!normalizedCaseId.isBlank()) {
                    String previousSource = caseSources.putIfAbsent(normalizedCaseId, classpathLocation);
                    if (previousSource != null) {
                        throw new IllegalStateException("duplicate module test caseId: "
                                + caseDefinition.getCaseId() + ", files: " + previousSource + ", " + classpathLocation);
                    }
                }
                caseDefinitions.add(new CaseWithSource(caseDefinition, classpathLocation));
            }
        }
        return caseDefinitions;
    }

    private java.util.List<String> resolveClasspathLocations(Collection<String> classpathLocations) {
        if (classpathLocations == null || classpathLocations.isEmpty()) {
            return java.util.List.of();
        }
        java.util.List<String> resolved = new ArrayList<String>();
        for (String classpathLocation : classpathLocations) {
            resolved.addAll(moduleTestCaseLoader.expandClasspathLocations(classpathLocation));
        }
        return resolved.stream().distinct().collect(Collectors.toList());
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }

    private static final class CaseWithSource {

        private final ModuleTestCaseFile.CaseDefinition caseDefinition;

        private CaseWithSource(ModuleTestCaseFile.CaseDefinition caseDefinition, String caseFileLocation) {
            this.caseDefinition = caseDefinition;
        }
    }
}
