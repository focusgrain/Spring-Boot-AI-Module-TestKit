package ${basePackage}.moduletest.project.registry;

import ${basePackage}.moduletest.engine.ModuleTestFixtureAction;
import ${basePackage}.moduletest.engine.ModuleTestOperation;

import java.util.LinkedHashMap;
import java.util.Map;

public class ProjectModuleCaseRegistry {

    private final Map<String, ModuleTestOperation> operations = new LinkedHashMap<>();
    private final Map<String, ModuleTestFixtureAction> fixtureActions = new LinkedHashMap<>();

    public Map<String, ModuleTestOperation> getOperations() {
        return operations;
    }

    public Map<String, ModuleTestFixtureAction> getFixtureActions() {
        return fixtureActions;
    }
}
