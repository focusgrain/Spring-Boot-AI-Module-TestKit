package com.secow.domain.asset.moduletest.suite;

import com.secow.domain.asset.moduletest.boot.BaseAssetModuleCaseTest;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

import java.util.Collection;

@Disabled("示例原型：补齐真实前置数据 SQL 和外部依赖 stub 后再启用")
public class AssetScenarioCaseSuiteTest extends BaseAssetModuleCaseTest {

    @TestFactory
    public Collection<DynamicTest> scenarioCases() {
        return loadDynamicTestsFromDirectory("moduletest/cases/scenario");
    }
}