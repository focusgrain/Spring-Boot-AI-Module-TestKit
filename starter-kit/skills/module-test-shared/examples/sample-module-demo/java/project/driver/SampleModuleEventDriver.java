package com.example.sample.moduletest.project.driver;

import java.math.BigDecimal;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

public class SampleModuleEventDriver {

    private final SampleOperationExecutionConsumer sampleOperationExecutionConsumer;
    private final SampleSignalConsumer sampleSignalConsumer;
    private final ModuleTestMessageConsumerDriver messageConsumerDriver;

    public SampleModuleEventDriver(SampleOperationExecutionConsumer sampleOperationExecutionConsumer,
                                   SampleSignalConsumer sampleSignalConsumer,
                                   ModuleTestMessageConsumerDriver messageConsumerDriver) {
        this.sampleOperationExecutionConsumer = sampleOperationExecutionConsumer;
        this.sampleSignalConsumer = sampleSignalConsumer;
        this.messageConsumerDriver = messageConsumerDriver;
    }

    public Map<String, Object> consumeSampleOperationExecution(Map<String, Object> args) {
        SampleOperationExecutionEvent event = new SampleOperationExecutionEvent();
        event.setEventId(stringValue(args.get("eventId"), "evt_" + UUID.randomUUID().toString().replace("-", "")));
        event.setRequestId(stringValue(args.get("requestId"), event.getEventId()));
        event.setOperationId(longValue(args.get("operationId")));
        event.setFlowId(stringValue(args.get("flowId"), null));
        event.setOperationType(stringValue(args.get("operationType"), "SAMPLE_OPERATION"));
        event.setSourceType(stringValue(args.get("sourceType"), "MODULE_TEST"));
        event.setOccurredAt(new Date());
        messageConsumerDriver.deliver("sample_operation_execute", event.getOperationId(), event, sampleOperationExecutionConsumer::onMessage);
        Map<String, Object> result = new LinkedHashMap<String, Object>();
        result.put("eventId", event.getEventId());
        result.put("operationId", event.getOperationId());
        return result;
    }

    public Map<String, Object> consumeSampleSignal(Map<String, Object> args) {
        SampleSignalEvent event = new SampleSignalEvent();
        event.setSchemaVersion(1L);
        event.setMessageType("SAMPLE_SIGNAL");
        event.setEventId(stringValue(args.get("eventId"), "obs_" + UUID.randomUUID().toString().replace("-", "")));
        event.setEventKey(stringValue(args.get("eventKey"), "operation:" + stringValue(args.get("operationId"), "unknown")));
        event.setEventReference(stringValue(args.get("eventReference"), "SAMPLE-REF-" + UUID.randomUUID().toString().replace("-", "")));
        event.setSignalCode(stringValue(args.get("signalCode"), "SAMPLE"));
        event.setSecondaryId(longValue(args.get("secondaryId")));
        event.setTypeCode(longValue(args.get("typeCode")));
        event.setReferenceRef(stringValue(args.get("referenceRef"), null));
        event.setPrimaryRef(stringValue(args.get("primaryRef"), null));
        event.setSecondaryRef(stringValue(args.get("secondaryRef"), null));
        event.setValue(decimalValue(args.get("sampleValue")));
        event.setOccurredAt(new Date());
        messageConsumerDriver.deliver("sample_signal", event.getEventKey(), event, sampleSignalConsumer::onMessage);
        Map<String, Object> result = new LinkedHashMap<String, Object>();
        result.put("eventId", event.getEventId());
        result.put("eventKey", event.getEventKey());
        return result;
    }

    private String stringValue(Object value, String defaultValue) {
        return value == null ? defaultValue : String.valueOf(value);
    }

    private Long longValue(Object value) {
        return value == null ? null : Long.valueOf(String.valueOf(value));
    }

    private BigDecimal decimalValue(Object value) {
        return value == null ? null : new BigDecimal(String.valueOf(value));
    }

    public interface SampleOperationExecutionConsumer {
        void onMessage(Object records);
    }

    public interface SampleSignalConsumer {
        void onMessage(Object records);
    }

    public static class SampleOperationExecutionEvent {
        private String eventId;
        private String requestId;
        private Long operationId;
        private String flowId;
        private String operationType;
        private String sourceType;
        private Date occurredAt;
        public String getEventId() { return eventId; }
        public void setEventId(String eventId) { this.eventId = eventId; }
        public String getRequestId() { return requestId; }
        public void setRequestId(String requestId) { this.requestId = requestId; }
        public Long getOperationId() { return operationId; }
        public void setOperationId(Long operationId) { this.operationId = operationId; }
        public String getFlowId() { return flowId; }
        public void setFlowId(String flowId) { this.flowId = flowId; }
        public String getOperationType() { return operationType; }
        public void setOperationType(String operationType) { this.operationType = operationType; }
        public String getSourceType() { return sourceType; }
        public void setSourceType(String sourceType) { this.sourceType = sourceType; }
        public Date getOccurredAt() { return occurredAt; }
        public void setOccurredAt(Date occurredAt) { this.occurredAt = occurredAt; }
    }

    public static class SampleSignalEvent {
        private Long schemaVersion;
        private String messageType;
        private String eventId;
        private String eventKey;
        private String eventReference;
        private String signalCode;
        private Long secondaryId;
        private Long typeCode;
        private String referenceRef;
        private String primaryRef;
        private String secondaryRef;
        private BigDecimal sampleValue;
        private Date occurredAt;
        public Long getSchemaVersion() { return schemaVersion; }
        public void setSchemaVersion(Long schemaVersion) { this.schemaVersion = schemaVersion; }
        public String getMessageType() { return messageType; }
        public void setMessageType(String messageType) { this.messageType = messageType; }
        public String getEventId() { return eventId; }
        public void setEventId(String eventId) { this.eventId = eventId; }
        public String getEventKey() { return eventKey; }
        public void setEventKey(String eventKey) { this.eventKey = eventKey; }
        public String getEventReference() { return eventReference; }
        public void setEventReference(String eventReference) { this.eventReference = eventReference; }
        public String getSignalCode() { return signalCode; }
        public void setSignalCode(String signalCode) { this.signalCode = signalCode; }
        public Long getSecondaryId() { return secondaryId; }
        public void setSecondaryId(Long secondaryId) { this.secondaryId = secondaryId; }
        public Long getTypeCode() { return typeCode; }
        public void setTypeCode(Long typeCode) { this.typeCode = typeCode; }
        public String getReferenceRef() { return referenceRef; }
        public void setReferenceRef(String referenceRef) { this.referenceRef = referenceRef; }
        public String getPrimaryRef() { return primaryRef; }
        public void setPrimaryRef(String primaryRef) { this.primaryRef = primaryRef; }
        public String getSecondaryRef() { return secondaryRef; }
        public void setSecondaryRef(String secondaryRef) { this.secondaryRef = secondaryRef; }
        public BigDecimal getValue() { return sampleValue; }
        public void setValue(BigDecimal sampleValue) { this.sampleValue = sampleValue; }
        public Date getOccurredAt() { return occurredAt; }
        public void setOccurredAt(Date occurredAt) { this.occurredAt = occurredAt; }
    }
}
