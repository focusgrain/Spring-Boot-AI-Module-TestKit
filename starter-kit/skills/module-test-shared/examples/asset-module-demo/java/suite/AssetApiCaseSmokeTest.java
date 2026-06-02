package com.secow.domain.asset.moduletest.suite;

import com.secow.domain.asset.moduletest.boot.BaseAssetModuleCaseTest;
import org.junit.jupiter.api.Test;

public class AssetApiCaseSmokeTest extends BaseAssetModuleCaseTest {

    @Test
    public void shouldRunInternalCustodyPrepareCase() {
        runSingleCase("moduletest/cases/api/TransferClient/prepareCustodyTransfer/success/custody-prepare.yaml", "API-CUSTODY-PREPARE-001");
    }
}
