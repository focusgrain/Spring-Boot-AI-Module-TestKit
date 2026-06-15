package com.example.sample.moduletest.boot;

import com.example.sample.moduletest.engine.ModuleTestCaseLoader;
import com.example.sample.moduletest.engine.ModuleTestCaseRunner;
import com.example.sample.moduletest.engine.ModuleTestTemplateResolver;
import com.example.sample.moduletest.project.driver.ModuleTestMessageConsumerDriver;
import com.example.sample.moduletest.project.driver.SampleModuleEventDriver;
import com.example.sample.moduletest.project.registry.SampleModuleCaseRegistry;
import com.example.sample.moduletest.project.registry.SampleModuleCaseRegistry.AuxiliaryClient;
import com.example.sample.moduletest.project.registry.SampleModuleCaseRegistry.ReferenceClient;
import com.example.sample.moduletest.project.registry.SampleModuleCaseRegistry.SampleOperationClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.cloud.openfeign.FeignClientBuilder;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;

@TestConfiguration
public class SampleModuleTestConfiguration {

    @Bean
    public FeignClientBuilder moduleTestFeignClientBuilder(ApplicationContext applicationContext) {
        return new FeignClientBuilder(applicationContext);
    }

    @Bean
    public ModuleTestCaseLoader moduleTestCaseLoader() {
        return new ModuleTestCaseLoader();
    }

    @Bean
    public ModuleTestTemplateResolver moduleTestTemplateResolver(ObjectMapper objectMapper) {
        return new ModuleTestTemplateResolver(objectMapper);
    }

    @Bean
    public ModuleTestStubRegistry moduleTestStubRegistry(ObjectMapper objectMapper) {
        return new ModuleTestStubRegistry(objectMapper);
    }

    @Bean
    public ModuleTestClientStubFactory moduleTestClientStubFactory(ModuleTestStubRegistry moduleTestStubRegistry) {
        return new ModuleTestClientStubFactory(moduleTestStubRegistry);
    }

    @Bean
    public ModuleTestMessageConsumerDriver moduleTestMessageConsumerDriver(ObjectMapper objectMapper) {
        return new ModuleTestMessageConsumerDriver(objectMapper);
    }

    @Bean
    public SampleModuleEventDriver sampleModuleEventDriver(ModuleTestMessageConsumerDriver moduleTestMessageConsumerDriver) {
        return new SampleModuleEventDriver(new SampleModuleEventDriver.SampleOperationExecutionConsumer() {
            @Override
            public void onMessage(Object records) {
                // Replace this placeholder with the project event consumer entry.
            }
        }, new SampleModuleEventDriver.SampleSignalConsumer() {
            @Override
            public void onMessage(Object records) {
                // Replace this placeholder with the project event consumer entry.
            }
        }, moduleTestMessageConsumerDriver);
    }

    @Bean
    @ConditionalOnMissingBean(name = "sampleOperationClient")
    public SampleOperationClient sampleOperationClient(FeignClientBuilder feignClientBuilder,
                                               @Value("${sample.feign.local.url}") String feignLocalUrl) {
        return feignClientBuilder.forType(SampleOperationClient.class, "sample-module")
                .contextId("sampleOperationClient")
                .url(feignLocalUrl)
                .build();
    }

    @Bean
    public SampleModuleCaseRegistry sampleModuleCaseRegistry(@Qualifier("sampleOperationClient") SampleOperationClient sampleOperationClient,
                                                             @Qualifier("moduletestReferenceClient") ReferenceClient referenceClient,
                                                             @Qualifier("moduletestAuxiliaryClient") AuxiliaryClient auxiliaryClient,
                                                             JdbcTemplate jdbcTemplate,
                                                             ObjectMapper objectMapper,
                                                             SampleModuleEventDriver sampleModuleEventDriver) {
        return new SampleModuleCaseRegistry(sampleOperationClient, referenceClient, auxiliaryClient, jdbcTemplate, objectMapper, sampleModuleEventDriver);
    }

    @Bean
    public ModuleTestCaseRunner moduleTestCaseRunner(ModuleTestTemplateResolver templateResolver,
                                                     SampleModuleCaseRegistry sampleModuleCaseRegistry,
                                                     JdbcTemplate jdbcTemplate) {
        return new ModuleTestCaseRunner(templateResolver,
                sampleModuleCaseRegistry.getOperations(),
                sampleModuleCaseRegistry.getFixtureActions(),
                jdbcTemplate);
    }

    @Bean
    @Primary
    public ReferenceClient moduletestReferenceClient(ModuleTestClientStubFactory moduleTestClientStubFactory) {
        return moduleTestClientStubFactory.createClientStub("referenceClient", ReferenceClient.class);
    }

    @Bean
    @Primary
    public AuxiliaryClient moduletestAuxiliaryClient(ModuleTestClientStubFactory moduleTestClientStubFactory) {
        return moduleTestClientStubFactory.createClientStub("auxiliaryClient", AuxiliaryClient.class);
    }
}
