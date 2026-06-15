package ${basePackage}.moduletest.project.registry;

import ${basePackage}.moduletest.engine.ModuleTestFixtureAction;
import ${basePackage}.moduletest.engine.ModuleTestOperation;

import java.util.LinkedHashMap;
import java.util.Map;

public class ProjectModuleCaseRegistry {

    private final Map<String, ModuleTestOperation> operations = new LinkedHashMap<>();
    private final Map<String, ModuleTestFixtureAction> fixtureActions = new LinkedHashMap<>();

    public ProjectModuleCaseRegistry() {
        registerOperations();
        registerFixtureActions();
    }

    private void registerOperations() {
        ${operationRegistrations}
    }

    private void registerFixtureActions() {
        ${fixtureActionRegistrations}
    }

    public Map<String, ModuleTestOperation> getOperations() {
        return operations;
    }

    public Map<String, ModuleTestFixtureAction> getFixtureActions() {
        return fixtureActions;
    }

    private void registerOperation(String operationId, ModuleTestOperation operation) {
        if (operationId == null || operationId.trim().isEmpty()) {
            throw new IllegalArgumentException("operationId must not be blank");
        }
        if (operation == null) {
            throw new IllegalArgumentException("operation must not be null: " + operationId);
        }
        if (operations.put(operationId, operation) != null) {
            throw new IllegalStateException("duplicate operationId: " + operationId);
        }
    }

    private void registerFixtureAction(String actionId, ModuleTestFixtureAction action) {
        if (actionId == null || actionId.trim().isEmpty()) {
            throw new IllegalArgumentException("actionId must not be blank");
        }
        if (action == null) {
            throw new IllegalArgumentException("fixture action must not be null: " + actionId);
        }
        if (fixtureActions.put(actionId, action) != null) {
            throw new IllegalStateException("duplicate fixture actionId: " + actionId);
        }
    }
}
