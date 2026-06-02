package com.secow.domain.asset.moduletest.boot;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.secow.domain.asset.client.api.ColdHotWalletClient;
import com.secow.domain.asset.client.api.CustodyWalletClient;
import com.secow.domain.asset.client.api.TransferClient;
import com.secow.domain.asset.domain.chainfunds.repository.AddressFundsRepository;
import com.secow.domain.asset.moduletest.engine.ModuleTestCaseLoader;
import com.secow.domain.asset.moduletest.engine.ModuleTestCaseRunner;
import com.secow.domain.asset.moduletest.engine.ModuleTestTemplateResolver;
import com.secow.domain.asset.moduletest.project.driver.AssetModuleEventDriver;
import com.secow.domain.asset.moduletest.project.driver.ModuleTestMessageConsumerDriver;
import com.secow.domain.asset.moduletest.project.registry.AssetModuleCaseRegistry;
import com.secow.domain.asset.domain.address.entity.repository.AddressEntityRepository;
import com.secow.domain.asset.domain.coldhot.repository.AddressPoolRepository;
import com.secow.domain.asset.domain.coldhot.repository.ChainCoinCapabilityRepository;
import com.secow.repo.chain.client.api.ChainClient;
import com.secow.repo.hsm.client.api.HsmClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.ApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.cloud.openfeign.FeignClientBuilder;

@TestConfiguration
public class AssetModuleTestConfiguration {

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
    public AssetModuleEventDriver assetModuleEventDriver(
            com.secow.domain.asset.app.chainfunds.messaging.TransferTaskExecutionEventConsumer transferTaskExecutionEventConsumer,
            com.secow.domain.asset.app.inbound.messaging.ChainTxObservedConsumer chainTxObservedConsumer,
            ModuleTestMessageConsumerDriver moduleTestMessageConsumerDriver) {
        return new AssetModuleEventDriver(transferTaskExecutionEventConsumer, chainTxObservedConsumer, moduleTestMessageConsumerDriver);
    }

    @Bean
    @ConditionalOnMissingBean(name = "assetTransferClient")
    public TransferClient assetTransferClient(FeignClientBuilder feignClientBuilder,
                                             @Value("${dac.feign.local.url}") String feignLocalUrl) {
        return feignClientBuilder.forType(TransferClient.class, "dac-domain-asset")
                .contextId("assetTransferClient")
                .url(feignLocalUrl)
                .build();
    }

    @Bean
    @ConditionalOnMissingBean(name = "assetCustodyWalletClient")
    public CustodyWalletClient assetCustodyWalletClient(FeignClientBuilder feignClientBuilder,
                                                        @Value("${dac.feign.local.url}") String feignLocalUrl) {
        return feignClientBuilder.forType(CustodyWalletClient.class, "dac-domain-asset")
                .contextId("assetCustodyWalletClient")
                .url(feignLocalUrl)
                .build();
    }

    @Bean
    @ConditionalOnMissingBean(name = "assetColdHotWalletClient")
    public ColdHotWalletClient assetColdHotWalletClient(FeignClientBuilder feignClientBuilder,
                                                        @Value("${dac.feign.local.url}") String feignLocalUrl) {
        return feignClientBuilder.forType(ColdHotWalletClient.class, "dac-domain-asset")
                .contextId("assetColdHotWalletClient")
                .url(feignLocalUrl)
                .build();
    }

    @Bean
    public AssetModuleCaseRegistry assetModuleCaseRegistry(@Qualifier("assetTransferClient") TransferClient transferClient,
                                                           @Qualifier("assetColdHotWalletClient") ColdHotWalletClient coldHotWalletClient,
                                                           @Qualifier("assetCustodyWalletClient") CustodyWalletClient custodyWalletClient,
                                                           AddressFundsRepository addressFundsRepository,
                                                           ChainCoinCapabilityRepository chainCoinCapabilityRepository,
                                                           AddressPoolRepository addressPoolRepository,
                                                           AddressEntityRepository addressEntityRepository,
                                                           @Value("${asset.moduletest.db.schema}") String targetSchema,
                                                           @Value("${asset.moduletest.db.source-schema}") String sourceSchema,
                                                           JdbcTemplate jdbcTemplate,
                                                           ObjectMapper objectMapper,
                                                           AssetModuleEventDriver assetModuleEventDriver) {
        return new AssetModuleCaseRegistry(
                transferClient,
                coldHotWalletClient,
                custodyWalletClient,
                addressFundsRepository,
                chainCoinCapabilityRepository,
                addressPoolRepository,
                addressEntityRepository,
                targetSchema,
                sourceSchema,
                jdbcTemplate,
                objectMapper,
                assetModuleEventDriver);
    }

    @Bean
    public ModuleTestCaseRunner moduleTestCaseRunner(ModuleTestTemplateResolver templateResolver,
                                                     AssetModuleCaseRegistry assetModuleCaseRegistry,
                                                     JdbcTemplate jdbcTemplate) {
        return new ModuleTestCaseRunner(templateResolver,
                assetModuleCaseRegistry.getOperations(),
                assetModuleCaseRegistry.getFixtureActions(),
                jdbcTemplate);
    }

    @Bean
    @Primary
    public HsmClient moduletestHsmClient(ModuleTestClientStubFactory moduleTestClientStubFactory) {
        return moduleTestClientStubFactory.createClientStub("hsmClient", HsmClient.class);
    }

    @Bean
    @Primary
    public ChainClient moduletestChainClient(ModuleTestClientStubFactory moduleTestClientStubFactory) {
        return moduleTestClientStubFactory.createClientStub("chainClient", ChainClient.class);
    }
}
