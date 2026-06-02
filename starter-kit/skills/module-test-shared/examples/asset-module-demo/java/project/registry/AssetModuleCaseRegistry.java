package com.secow.domain.asset.moduletest.project.registry;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.secow.base.common.param.response.SecRestResponse;
import com.secow.domain.asset.client.api.ColdHotWalletClient;
import com.secow.domain.asset.client.api.CustodyWalletClient;
import com.secow.domain.asset.client.api.TransferClient;
import com.secow.domain.asset.client.dto.ColdHotWalletAddDTO;
import com.secow.domain.asset.client.dto.ColdHotWalletCapabilityDTO;
import com.secow.domain.asset.client.dto.ColdHotWalletInitDTO;
import com.secow.domain.asset.client.dto.ColdHotWalletInitSpecDTO;
import com.secow.domain.asset.client.dto.CustodyTransferCancelDTO;
import com.secow.domain.asset.client.dto.CustodyTransferCreateDTO;
import com.secow.domain.asset.client.dto.CustodyTransferPrepareDTO;
import com.secow.domain.asset.client.dto.ChainCoinDTO;
import com.secow.domain.asset.client.dto.ColdHotWalletAddressDeriveDTO;
import com.secow.domain.asset.client.dto.CustodyLedgerAdjustDTO;
import com.secow.domain.asset.client.dto.CustodyWalletAddDTO;
import com.secow.domain.asset.client.dto.CustodyWalletInitDTO;
import com.secow.domain.asset.client.enums.AdjustReasonEnum;
import com.secow.domain.asset.client.enums.AddressRoleEnum;
import com.secow.domain.asset.client.enums.WalletSceneEnum;
import com.secow.domain.asset.domain.address.entity.aggregate.AddressEntity;
import com.secow.domain.asset.domain.address.entity.repository.AddressEntityRepository;
import com.secow.domain.asset.domain.chainfunds.repository.AddressFundsRepository;
import com.secow.domain.asset.domain.chainfunds.valueobject.AddressFunds;
import com.secow.domain.asset.domain.coldhot.entity.AddressPoolItem;
import com.secow.domain.asset.domain.coldhot.entity.ChainCoinCapability;
import com.secow.domain.asset.domain.coldhot.enums.AddressStatus;
import com.secow.domain.asset.domain.coldhot.enums.CapabilityStatus;
import com.secow.domain.asset.domain.coldhot.enums.OwnerScope;
import com.secow.domain.asset.domain.coldhot.repository.AddressPoolRepository;
import com.secow.domain.asset.domain.coldhot.repository.ChainCoinCapabilityRepository;
import com.secow.domain.asset.moduletest.project.driver.AssetModuleEventDriver;
import com.secow.domain.asset.moduletest.engine.ModuleTestCaseFile;
import com.secow.domain.asset.moduletest.engine.ModuleTestFixtureAction;
import com.secow.domain.asset.moduletest.engine.ModuleTestFixtureContext;
import com.secow.domain.asset.moduletest.engine.ModuleTestOperation;
import com.secow.domain.asset.moduletest.engine.ModuleTestOperationContext;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public class AssetModuleCaseRegistry {

    private final Map<String, ModuleTestOperation> operations = new LinkedHashMap<String, ModuleTestOperation>();
    private final Map<String, ModuleTestFixtureAction> fixtureActions = new LinkedHashMap<String, ModuleTestFixtureAction>();

    public AssetModuleCaseRegistry(final TransferClient transferClient,
                                   final ColdHotWalletClient coldHotWalletClient,
                                   final CustodyWalletClient custodyWalletClient,
                                   final AddressFundsRepository addressFundsRepository,
                                   final ChainCoinCapabilityRepository chainCoinCapabilityRepository,
                                   final AddressPoolRepository addressPoolRepository,
                                   final AddressEntityRepository addressEntityRepository,
                                   final String targetSchema,
                                   final String sourceSchema,
                                   final JdbcTemplate jdbcTemplate,
                                   final ObjectMapper objectMapper,
                                   final AssetModuleEventDriver eventDriver) {
        operations.put("asset.transfer.prepareCustodyTransfer", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                validateDtoType(context.getRequest(), CustodyTransferPrepareDTO.class);
                CustodyTransferPrepareDTO dto = objectMapper.convertValue(context.getRequest().getBody(), CustodyTransferPrepareDTO.class);
                return requireSuccess("asset.transfer.prepareCustodyTransfer", transferClient.prepareCustodyTransfer(dto));
            }
        });
        operations.put("asset.transfer.createCustodyTransfer", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                validateDtoType(context.getRequest(), CustodyTransferCreateDTO.class);
                CustodyTransferCreateDTO dto = objectMapper.convertValue(context.getRequest().getBody(), CustodyTransferCreateDTO.class);
                return requireSuccess("asset.transfer.createCustodyTransfer", transferClient.createCustodyTransfer(dto));
            }
        });
        operations.put("asset.transfer.cancelCustodyTransfer", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                validateDtoType(context.getRequest(), CustodyTransferCancelDTO.class);
                CustodyTransferCancelDTO dto = objectMapper.convertValue(context.getRequest().getBody(), CustodyTransferCancelDTO.class);
                return requireSuccess("asset.transfer.cancelCustodyTransfer", transferClient.cancelCustodyTransfer(dto));
            }
        });
        operations.put("asset.event.transferTaskExecution.consume", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                return eventDriver.consumeTransferTaskExecution(context.getArgs());
            }
        });
        operations.put("asset.event.chainTxObserved.consumeSuccess", new ModuleTestOperation() {
            @Override
            public Object execute(ModuleTestOperationContext context) {
                return eventDriver.consumeChainTxObservedSuccess(context.getArgs());
            }
        });

        fixtureActions.put("fixture.variables", new ModuleTestFixtureAction() {
            @Override
            public Object execute(ModuleTestFixtureContext context) {
                return new LinkedHashMap<String, Object>(context.getArgs());
            }
        });
        fixtureActions.put("fixture.stubResponse", new StubResponseFixtureAction());
        fixtureActions.put("fixture.sql", new SqlStatementsFixtureAction(jdbcTemplate));
        fixtureActions.put("fixture.sqlFile", new SqlFileFixtureAction(jdbcTemplate));
        fixtureActions.put("asset.seed.demoCustodyTransferFixture", new DemoCustodyFixtureAction(jdbcTemplate));
        fixtureActions.put("asset.seed.supportMetadataFixture",
                new SupportMetadataFixtureAction(jdbcTemplate, sourceSchema, targetSchema));
        fixtureActions.put("asset.seed.coldHotWalletFixture",
                new ColdHotWalletFixtureAction(coldHotWalletClient));
        fixtureActions.put("asset.seed.custodyWalletFixture", new CustodyWalletFixtureAction(custodyWalletClient));
        fixtureActions.put("asset.seed.custodyPayoutAddressFundsFixture",
                new CustodyPayoutAddressFundsFixtureAction(
                        addressFundsRepository,
                        chainCoinCapabilityRepository,
                        addressPoolRepository,
                        addressEntityRepository));
        fixtureActions.put("fixture.responseStub", new ModuleTestFixtureAction() {
            @Override
            public Object execute(ModuleTestFixtureContext context) {
                return SecRestResponse.success(Collections.singletonMap("note", "mock stubs should be configured here if needed"));
            }
        });
    }

    public Map<String, ModuleTestOperation> getOperations() {
        return operations;
    }

    public Map<String, ModuleTestFixtureAction> getFixtureActions() {
        return fixtureActions;
    }

    private void validateDtoType(ModuleTestCaseFile.RequestDefinition request, Class<?> expectedType) {
        if (request == null) {
            throw new IllegalArgumentException("request is required for operation");
        }
        if (request.getDtoType() != null && !expectedType.getSimpleName().equals(request.getDtoType())) {
            throw new IllegalArgumentException("dtoType mismatch, expected " + expectedType.getSimpleName() + " but was " + request.getDtoType());
        }
    }

    private static class SqlStatementsFixtureAction implements ModuleTestFixtureAction {

        private final JdbcTemplate jdbcTemplate;

        private SqlStatementsFixtureAction(JdbcTemplate jdbcTemplate) {
            this.jdbcTemplate = jdbcTemplate;
        }

        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Object statementsValue = context.getArgs().get("statements");
            List<String> statements = statementsValue == null
                    ? Collections.<String>emptyList()
                    : Arrays.asList(String.valueOf(statementsValue).split("\n"));
            if (statementsValue instanceof List) {
                @SuppressWarnings("unchecked")
                List<String> casted = (List<String>) statementsValue;
                statements = casted;
            }
            int executed = 0;
            for (String statement : statements) {
                if (statement == null) {
                    continue;
                }
                String trimmed = statement.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("--")) {
                    continue;
                }
                jdbcTemplate.execute(trimmed);
                executed++;
            }
            Map<String, Object> result = new LinkedHashMap<String, Object>();
            result.put("executedStatements", executed);
            return result;
        }
    }

    private static class StubResponseFixtureAction implements ModuleTestFixtureAction {

        @Override
        public Object execute(ModuleTestFixtureContext context) {
            String client = String.valueOf(context.getArgs().get("client"));
            String method = String.valueOf(context.getArgs().get("method"));
            Object response = context.getArgs().get("response");
            Object sequence = context.getArgs().get("sequence");
            Object registryValue = context.getRuntime().getVariables().get("__stubRegistry");
            com.secow.domain.asset.moduletest.boot.ModuleTestStubRegistry stubRegistry =
                    registryValue instanceof com.secow.domain.asset.moduletest.boot.ModuleTestStubRegistry
                            ? (com.secow.domain.asset.moduletest.boot.ModuleTestStubRegistry) registryValue
                            : null;
            if (stubRegistry == null) {
                throw new IllegalStateException("stub registry is not available in runtime");
            }
            if (sequence instanceof List<?> sequenceList) {
                stubRegistry.configureSequence(client, method, new ArrayList<Object>(sequenceList));
            } else {
                stubRegistry.configureResponse(client, method, response);
            }
            Map<String, Object> result = new LinkedHashMap<String, Object>();
            result.put("client", client);
            result.put("method", method);
            result.put("mode", sequence instanceof List<?> ? "sequence" : "single");
            return result;
        }
    }

    private static class DemoCustodyFixtureAction implements ModuleTestFixtureAction {

        private final SqlFileFixtureAction sqlFileFixtureAction;

        private DemoCustodyFixtureAction(JdbcTemplate jdbcTemplate) {
            this.sqlFileFixtureAction = new SqlFileFixtureAction(jdbcTemplate);
        }

        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Map<String, Object> cleanupArgs = new LinkedHashMap<String, Object>();
            cleanupArgs.put("resource", "moduletest/sql/demo-cleanup.sql");
            sqlFileFixtureAction.execute(new ModuleTestFixtureContext(context.getRuntime(), "fixture.sqlFile", cleanupArgs));

            Map<String, Object> prepareArgs = new LinkedHashMap<String, Object>();
            prepareArgs.put("resource", "moduletest/sql/demo-prepare.sql");
            sqlFileFixtureAction.execute(new ModuleTestFixtureContext(context.getRuntime(), "fixture.sqlFile", prepareArgs));

            Map<String, Object> fixture = new LinkedHashMap<String, Object>();
            fixture.putAll(context.getArgs());
            return fixture;
        }
    }

    private static class SupportMetadataFixtureAction implements ModuleTestFixtureAction {

        private final JdbcTemplate jdbcTemplate;
        private final String sourceSchema;
        private final String targetSchema;

        private SupportMetadataFixtureAction(JdbcTemplate jdbcTemplate, String sourceSchema, String targetSchema) {
            this.jdbcTemplate = jdbcTemplate;
            this.sourceSchema = sourceSchema;
            this.targetSchema = targetSchema;
        }

        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Long chainId = longValue(context.getArgs().get("chainId"));
            Long ecosystemId = longValue(context.getArgs().get("ecosystemId"));
            List<Long> coinIds = longValues(context.getArgs().get("coinIds"));
            if (coinIds.isEmpty() && context.getArgs().containsKey("coinId")) {
                coinIds = Collections.singletonList(longValue(context.getArgs().get("coinId")));
            }
            copyMetadata(ecosystemId, chainId, coinIds);

            Map<String, Object> result = new LinkedHashMap<String, Object>();
            result.put("sourceSchema", sourceSchema);
            result.put("targetSchema", targetSchema);
            result.put("ecosystemId", ecosystemId);
            result.put("chainId", chainId);
            result.put("coinIds", coinIds);
            return result;
        }

        private void copyMetadata(Long ecosystemId, Long chainId, List<Long> coinIds) {
            if (ecosystemId != null) {
                upsertById("asset_meta_ecosystem", "id", ecosystemId);
            }
            if (chainId != null) {
                upsertById("asset_meta_chain", "id", chainId);
            }
            for (Long coinId : coinIds) {
                upsertById("asset_meta_coin", "id", coinId);
                upsertChainCoin(chainId, coinId);
                upsertFeePolicy(chainId, coinId);
            }
            for (Long fromCoinId : coinIds) {
                for (Long toCoinId : coinIds) {
                    upsertExchangeRate(fromCoinId, toCoinId);
                }
            }
        }

        private void upsertById(String tableName, String idColumn, Long idValue) {
            if (idValue == null) {
                return;
            }
            String sql = "insert into " + targetSchema + "." + tableName
                    + " select * from " + sourceSchema + "." + tableName
                    + " where " + idColumn + " = ?"
                    + " on conflict (" + idColumn + ") do nothing";
            jdbcTemplate.update(sql, idValue);
        }

        private void upsertChainCoin(Long chainId, Long coinId) {
            if (chainId == null || coinId == null) {
                return;
            }
            String sql = "insert into " + targetSchema + ".asset_meta_chain_coin"
                    + " select * from " + sourceSchema + ".asset_meta_chain_coin"
                    + " where chain_id = ? and coin_id = ?"
                    + " on conflict (id) do nothing";
            jdbcTemplate.update(sql, chainId, coinId);
        }

        private void upsertFeePolicy(Long chainId, Long coinId) {
            if (chainId == null || coinId == null) {
                return;
            }
            String sql = "insert into " + targetSchema + ".asset_fee_policy"
                    + " select * from " + sourceSchema + ".asset_fee_policy"
                    + " where chain_id = ? and coin_id = ?"
                    + " on conflict (id) do nothing";
            jdbcTemplate.update(sql, chainId, coinId);
        }

        private void upsertExchangeRate(Long fromCoinId, Long toCoinId) {
            if (fromCoinId == null || toCoinId == null) {
                return;
            }
            String sql = "insert into " + targetSchema + ".asset_exchange_rate"
                    + " select * from " + sourceSchema + ".asset_exchange_rate"
                    + " where from_coin_id = ? and to_coin_id = ?"
                    + " on conflict (id) do nothing";
            jdbcTemplate.update(sql, fromCoinId, toCoinId);
        }

        private List<Long> longValues(Object value) {
            if (value == null) {
                return Collections.emptyList();
            }
            if (value instanceof List<?> values) {
                List<Long> result = new ArrayList<Long>();
                for (Object item : values) {
                    result.add(longValue(item));
                }
                return result;
            }
            return Collections.singletonList(longValue(value));
        }
    }

    private static class CustodyWalletFixtureAction implements ModuleTestFixtureAction {

        private final CustodyWalletClient custodyWalletClient;

        private CustodyWalletFixtureAction(CustodyWalletClient custodyWalletClient) {
            this.custodyWalletClient = custodyWalletClient;
        }

        @Override
        public Object execute(ModuleTestFixtureContext context) {
            String requestPrefix = String.valueOf(context.getArgs().getOrDefault("requestPrefix", "fixture"));
            Long coldhotWalletId = longValue(context.getArgs().get("coldhotWalletId"));
            Long chainId = longValue(context.getArgs().get("chainId"));
            Long coinId = longValue(context.getArgs().get("coinId"));
            BigDecimal ledgerBalance = decimalValue(context.getArgs().containsKey("ledgerBalance")
                    ? context.getArgs().get("ledgerBalance")
                    : context.getArgs().get("initialBalance"));
            String requestNonce = UUID.randomUUID().toString().replace("-", "");

            CustodyWalletAddDTO addDTO = new CustodyWalletAddDTO();
            addDTO.setRequestId(requestPrefix + "_create_wallet_" + requestNonce);
            addDTO.setColdhotWalletId(coldhotWalletId);
            addDTO.setWalletName(String.valueOf(context.getArgs().getOrDefault("walletName", requestPrefix + "_wallet")));
            addDTO.setMetadata(Collections.<String, Object>singletonMap("source", "module-test-fixture"));
            Long custodyWalletId = requireSuccess("asset.seed.custodyWalletFixture.add", custodyWalletClient.add(addDTO)).getResult();

            CustodyWalletInitDTO initDTO = new CustodyWalletInitDTO();
            initDTO.setRequestId(requestPrefix + "_init_wallet_" + requestNonce);
            initDTO.setCustodyWalletId(custodyWalletId);
            ChainCoinDTO chainCoinDTO = new ChainCoinDTO();
            chainCoinDTO.setChainId(chainId);
            chainCoinDTO.setCoinId(coinId);
            List<ChainCoinDTO> chainCoinList = new ArrayList<ChainCoinDTO>();
            chainCoinList.add(chainCoinDTO);
            initDTO.setChainCoinList(chainCoinList);
            requireSuccess("asset.seed.custodyWalletFixture.init", custodyWalletClient.init(initDTO));

            if (ledgerBalance != null && ledgerBalance.compareTo(BigDecimal.ZERO) != 0) {
                CustodyLedgerAdjustDTO adjustDTO = new CustodyLedgerAdjustDTO();
                adjustDTO.setRequestId(requestPrefix + "_adjust_ledger_" + requestNonce);
                adjustDTO.setCustodyWalletId(custodyWalletId);
                adjustDTO.setChainId(chainId);
                adjustDTO.setCoinId(coinId);
                adjustDTO.setDeltaAmount(ledgerBalance);
                adjustDTO.setReason(AdjustReasonEnum.MANUAL_ADJUST);
                adjustDTO.setMetadata(Collections.<String, Object>singletonMap("source", "module-test-fixture"));
                requireSuccess("asset.seed.custodyWalletFixture.adjustLedger", custodyWalletClient.adjustLedger(adjustDTO));
            }

            Map<String, Object> fixture = new LinkedHashMap<String, Object>();
            fixture.put("custodyWalletId", custodyWalletId);
            fixture.put("coldhotWalletId", coldhotWalletId);
            fixture.put("chainId", chainId);
            fixture.put("coinId", coinId);
            fixture.put("ledgerBalance", ledgerBalance);
            return fixture;
        }

        private static Long longValue(Object value) {
            return value == null ? null : Long.valueOf(String.valueOf(value));
        }

        private static BigDecimal decimalValue(Object value) {
            return value == null ? null : new BigDecimal(String.valueOf(value));
        }
    }

    private static class ColdHotWalletFixtureAction implements ModuleTestFixtureAction {

        private final ColdHotWalletClient coldHotWalletClient;

        private ColdHotWalletFixtureAction(ColdHotWalletClient coldHotWalletClient) {
            this.coldHotWalletClient = coldHotWalletClient;
        }

        @Override
        public Object execute(ModuleTestFixtureContext context) {
            String requestPrefix = String.valueOf(context.getArgs().getOrDefault("requestPrefix", "coldhot"));
            Long ecosystemId = longValue(context.getArgs().getOrDefault("ecosystemId", 1L));
            Long chainId = longValue(context.getArgs().get("chainId"));
            Long coinId = longValue(context.getArgs().get("coinId"));
            Long onlineVaultId = longValue(context.getArgs().getOrDefault("onlineVaultId", 10001L));
            Long offlineVaultId = longValue(context.getArgs().getOrDefault("offlineVaultId", 10002L));
            String requestNonce = UUID.randomUUID().toString().replace("-", "");

            ColdHotWalletAddDTO addDTO = new ColdHotWalletAddDTO();
            addDTO.setRequestId(requestPrefix + "_create_wallet_" + requestNonce);
            addDTO.setWalletScene(WalletSceneEnum.CUSTODY_FUNDS);
            addDTO.setOnlineVaultId(onlineVaultId);
            addDTO.setOfflineVaultId(offlineVaultId);
            addDTO.setMetadata(Collections.<String, Object>singletonMap("source", "module-test-fixture"));
            Long coldhotWalletId = requireSuccess("asset.seed.coldHotWalletFixture.add", coldHotWalletClient.add(addDTO)).getResult();

            List<ColdHotWalletCapabilityDTO> capabilities = new ArrayList<ColdHotWalletCapabilityDTO>();
            capabilities.add(newCapability(ecosystemId, chainId, coinId, AddressRoleEnum.TEMP, Boolean.FALSE));
            capabilities.add(newCapability(ecosystemId, chainId, coinId, AddressRoleEnum.HOT, Boolean.TRUE));
            capabilities.add(newCapability(ecosystemId, chainId, coinId, AddressRoleEnum.COLD, Boolean.FALSE));

            List<ColdHotWalletAddressDeriveDTO> derives = new ArrayList<ColdHotWalletAddressDeriveDTO>();
            derives.add(newDerive(ecosystemId, AddressRoleEnum.TEMP,
                    intValue(context.getArgs().getOrDefault("tempAddressCount", 1))));
            derives.add(newDerive(ecosystemId, AddressRoleEnum.HOT,
                    intValue(context.getArgs().getOrDefault("hotAddressCount", 1))));
            derives.add(newDerive(ecosystemId, AddressRoleEnum.COLD,
                    intValue(context.getArgs().getOrDefault("coldAddressCount", 1))));

            ColdHotWalletInitSpecDTO initSpec = new ColdHotWalletInitSpecDTO();
            initSpec.setChainCoins(capabilities);
            initSpec.setAddressDerives(derives);

            ColdHotWalletInitDTO initDTO = new ColdHotWalletInitDTO();
            initDTO.setRequestId(requestPrefix + "_init_wallet_" + requestNonce);
            initDTO.setColdhotWalletId(coldhotWalletId);
            initDTO.setInitSpec(initSpec);
            requireSuccess("asset.seed.coldHotWalletFixture.init", coldHotWalletClient.init(initDTO));

            Map<String, Object> fixture = new LinkedHashMap<String, Object>();
            fixture.put("coldhotWalletId", coldhotWalletId);
            fixture.put("ecosystemId", ecosystemId);
            fixture.put("chainId", chainId);
            fixture.put("coinId", coinId);
            fixture.put("onlineVaultId", onlineVaultId);
            fixture.put("offlineVaultId", offlineVaultId);
            return fixture;
        }

        private ColdHotWalletCapabilityDTO newCapability(Long ecosystemId,
                                                         Long chainId,
                                                         Long coinId,
                                                         AddressRoleEnum addressRole,
                                                         Boolean payoutEnabled) {
            ColdHotWalletCapabilityDTO capability = new ColdHotWalletCapabilityDTO();
            capability.setEcosystemId(ecosystemId);
            capability.setChainId(chainId);
            capability.setCoinId(coinId);
            capability.setAddressRole(addressRole);
            capability.setPayoutEnabled(payoutEnabled);
            return capability;
        }

        private ColdHotWalletAddressDeriveDTO newDerive(Long ecosystemId,
                                                        AddressRoleEnum addressRole,
                                                        Integer count) {
            ColdHotWalletAddressDeriveDTO derive = new ColdHotWalletAddressDeriveDTO();
            derive.setEcosystemId(ecosystemId);
            derive.setAddressRole(addressRole);
            derive.setCount(count);
            return derive;
        }
    }

    private static class CustodyPayoutAddressFundsFixtureAction implements ModuleTestFixtureAction {

        private final AddressFundsRepository addressFundsRepository;
        private final ChainCoinCapabilityRepository chainCoinCapabilityRepository;
        private final AddressPoolRepository addressPoolRepository;
        private final AddressEntityRepository addressEntityRepository;

        private CustodyPayoutAddressFundsFixtureAction(AddressFundsRepository addressFundsRepository,
                                                       ChainCoinCapabilityRepository chainCoinCapabilityRepository,
                                                       AddressPoolRepository addressPoolRepository,
                                                       AddressEntityRepository addressEntityRepository) {
            this.addressFundsRepository = addressFundsRepository;
            this.chainCoinCapabilityRepository = chainCoinCapabilityRepository;
            this.addressPoolRepository = addressPoolRepository;
            this.addressEntityRepository = addressEntityRepository;
        }

        @Override
        public Object execute(ModuleTestFixtureContext context) {
            Long coldhotWalletId = longValue(context.getArgs().get("coldhotWalletId"));
            Long chainId = longValue(context.getArgs().get("chainId"));
            Long coinId = longValue(context.getArgs().get("coinId"));
            String tokenContract = stringValue(context.getArgs().get("tokenContract"));
            BigDecimal assetBalance = decimalValue(context.getArgs().get("assetBalance"));
            Long nativeCoinId = longValue(context.getArgs().getOrDefault("nativeCoinId", coinId));
            BigDecimal nativeBalance = decimalValue(context.getArgs().get("nativeBalance"));
            com.secow.domain.asset.domain.api.enums.AddressRoleEnum payoutRole =
                    resolvePayoutRole(context.getArgs().getOrDefault("payoutRole", "HOT"));

            Long ecosystemId = resolveEcosystemId(coldhotWalletId, chainId, coinId, payoutRole);
            List<AddressPoolItem> poolItems = addressPoolRepository.listByWalletAndRole(
                    coldhotWalletId,
                    ecosystemId,
                    payoutRole,
                    Arrays.asList(AddressStatus.AVAILABLE, AddressStatus.ASSIGNED));
            if (poolItems == null || poolItems.isEmpty()) {
                throw new IllegalStateException("no payout address available for coldhot wallet " + coldhotWalletId);
            }
            AddressEntity addressEntity = addressEntityRepository.findById(poolItems.get(0).getAddressId());
            if (addressEntity == null || addressEntity.getAddress() == null || addressEntity.getAddress().trim().isEmpty()) {
                throw new IllegalStateException("payout address entity not found for coldhot wallet " + coldhotWalletId);
            }

            if (assetBalance != null && assetBalance.compareTo(BigDecimal.ZERO) > 0) {
                creditAddressFunds(chainId, coinId, tokenContract, addressEntity.getAddress(), assetBalance);
            }
            if (nativeBalance != null && nativeBalance.compareTo(BigDecimal.ZERO) > 0
                    && (nativeCoinId != null && !Objects.equals(nativeCoinId, coinId) || tokenContract != null)) {
                creditAddressFunds(chainId, nativeCoinId, null, addressEntity.getAddress(), nativeBalance);
            }

            Map<String, Object> fixture = new LinkedHashMap<String, Object>();
            fixture.put("addressId", addressEntity.getId());
            fixture.put("address", addressEntity.getAddress());
            fixture.put("addressIndex", addressEntity.getAddressIndex());
            fixture.put("coldhotWalletId", coldhotWalletId);
            fixture.put("chainId", chainId);
            fixture.put("coinId", coinId);
            fixture.put("nativeCoinId", nativeCoinId);
            fixture.put("tokenContract", tokenContract);
            fixture.put("assetBalance", assetBalance);
            fixture.put("nativeBalance", nativeBalance);
            return fixture;
        }

        private Long resolveEcosystemId(Long coldhotWalletId,
                                        Long chainId,
                                        Long coinId,
                                        com.secow.domain.asset.domain.api.enums.AddressRoleEnum payoutRole) {
            List<ChainCoinCapability> capabilities = chainCoinCapabilityRepository.listByWalletAndChainCoin(coldhotWalletId, chainId, coinId);
            if (capabilities == null || capabilities.isEmpty()) {
                throw new IllegalStateException("no chain coin capability for coldhot wallet " + coldhotWalletId);
            }
            return capabilities.stream()
                    .filter(item -> item.getAddressRole() == payoutRole)
                    .filter(item -> item.getCapabilityStatus() == CapabilityStatus.ENABLED)
                    .filter(item -> Boolean.TRUE.equals(item.getPayoutEnabled()))
                    .map(ChainCoinCapability::getEcosystemId)
                    .filter(Objects::nonNull)
                    .findFirst()
                    .orElseGet(() -> capabilities.stream()
                            .filter(item -> item.getAddressRole() == payoutRole)
                            .filter(item -> item.getOwnerScope() == OwnerScope.COLDHOT_WALLET)
                            .map(ChainCoinCapability::getEcosystemId)
                            .filter(Objects::nonNull)
                            .findFirst()
                            .orElseThrow(() -> new IllegalStateException("no enabled payout capability for coldhot wallet " + coldhotWalletId)));
        }

        private void creditAddressFunds(Long chainId, Long coinId, String tokenContract, String address, BigDecimal amount) {
            if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
                return;
            }
            AddressFunds funds = addressFundsRepository.findByAddress(chainId, coinId, tokenContract, address);
            if (funds == null) {
                funds = AddressFunds.create(chainId, coinId, tokenContract, address);
                funds.increaseBalance(amount);
                addressFundsRepository.save(funds);
                return;
            }
            funds.increaseBalance(amount);
            addressFundsRepository.updateWithVersion(funds);
        }

        private com.secow.domain.asset.domain.api.enums.AddressRoleEnum resolvePayoutRole(Object value) {
            return com.secow.domain.asset.domain.api.enums.AddressRoleEnum.fromCode(String.valueOf(value));
        }
    }

    private static class SqlFileFixtureAction implements ModuleTestFixtureAction {

        private final JdbcTemplate jdbcTemplate;

        private SqlFileFixtureAction(JdbcTemplate jdbcTemplate) {
            this.jdbcTemplate = jdbcTemplate;
        }

        @Override
        public Object execute(ModuleTestFixtureContext context) {
            String resourcePath = String.valueOf(context.getArgs().get("resource"));
            ClassPathResource resource = new ClassPathResource(resourcePath);
            try (InputStream inputStream = resource.getInputStream()) {
                String content = new String(inputStream.readAllBytes(), StandardCharsets.UTF_8);
                content = content.replaceAll("(?m)^\\s*--.*$", "");
                String[] segments = content.split(";");
                int executed = 0;
                for (String segment : segments) {
                    String statement = segment.trim();
                    if (statement.isEmpty() || statement.startsWith("--")) {
                        continue;
                    }
                    jdbcTemplate.execute(statement);
                    executed++;
                }
                Map<String, Object> result = new LinkedHashMap<String, Object>();
                result.put("resource", resourcePath);
                result.put("executedStatements", executed);
                return result;
            } catch (IOException exception) {
                throw new IllegalStateException("failed to execute sql file fixture: " + resourcePath, exception);
            }
        }
    }

    private static String stringValue(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private static <T> SecRestResponse<T> requireSuccess(String actionName, SecRestResponse<T> response) {
        if (response == null) {
            throw new IllegalStateException(actionName + " returned null response");
        }
        if (!Objects.equals("0", response.getCode())) {
            throw new IllegalStateException(actionName + " failed, code="
                    + response.getCode() + ", message=" + response.getMessage());
        }
        return response;
    }

    private static Integer intValue(Object value) {
        return value == null ? null : Integer.valueOf(String.valueOf(value));
    }

    private static Long longValue(Object value) {
        return value == null ? null : Long.valueOf(String.valueOf(value));
    }

    private static BigDecimal decimalValue(Object value) {
        return value == null ? null : new BigDecimal(String.valueOf(value));
    }
}
