package ${basePackage}.moduletest.engine;

import lombok.Data;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Data
public class ModuleTestCaseFile {

    private String suite;

    private List<CaseDefinition> cases = new ArrayList<CaseDefinition>();

    @Data
    public static class CaseDefinition {
        private String caseId;
        private String title;
        private String type;
        private String operation;
        private String priority;
        private String caseNature;
        private String entryClass;
        private String entryMethod;
        private String businessDomain;
        private String businessFlow;
        private String scenarioVariant;
        private String primaryOperation;
        private List<String> coveredOperations = new ArrayList<String>();
        private List<String> tags = new ArrayList<String>();
        private PrepareDefinition prepare;
        private RequestDefinition request;
        private List<CaptureDefinition> capture = new ArrayList<CaptureDefinition>();
        private AssertionDefinition assertions;
        private List<StepDefinition> steps = new ArrayList<StepDefinition>();
        private AssertionDefinition finalAssert;
    }

    @Data
    public static class PrepareDefinition {
        private List<ActionDefinition> actions = new ArrayList<ActionDefinition>();
    }

    @Data
    public static class ActionDefinition {
        private String action;
        private Map<String, Object> args = new LinkedHashMap<String, Object>();
        private String saveAs;
    }

    @Data
    public static class RequestDefinition {
        private String dtoType;
        private Map<String, Object> body = new LinkedHashMap<String, Object>();
    }

    @Data
    public static class StepDefinition {
        private String stepId;
        private String operation;
        private Map<String, Object> args = new LinkedHashMap<String, Object>();
        private RequestDefinition request;
        private List<CaptureDefinition> capture = new ArrayList<CaptureDefinition>();
        private AssertionDefinition assertions;
    }

    @Data
    public static class CaptureDefinition {
        private String from;
        private String as;
    }

    @Data
    public static class AssertionDefinition {
        private List<ValueAssertion> response = new ArrayList<ValueAssertion>();
        private List<DbAssertion> db = new ArrayList<DbAssertion>();
    }

    @Data
    public static class ValueAssertion {
        private String path;
        private Object equals;
    }

    @Data
    public static class DbAssertion {
        private String table;
        private String where;
        private Integer count;
        private List<DbColumnAssertion> checks = new ArrayList<DbColumnAssertion>();
    }

    @Data
    public static class DbColumnAssertion {
        private String column;
        private Object equals;
    }
}
