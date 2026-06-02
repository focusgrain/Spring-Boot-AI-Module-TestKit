package com.secow.domain.asset.moduletest.project.driver;

import com.secow.domain.asset.app.chainfunds.event.TransferTaskExecutionEvent;
import com.secow.domain.asset.app.chainfunds.messaging.TransferTaskExecutionEventConsumer;
import com.secow.domain.asset.app.inbound.messaging.ChainTxObservedConsumer;
import com.secow.domain.asset.app.inbound.messaging.ChainTxObservedEvent;

import java.math.BigDecimal;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

public class AssetModuleEventDriver {

    private final TransferTaskExecutionEventConsumer transferTaskExecutionEventConsumer;
    private final ChainTxObservedConsumer chainTxObservedConsumer;
    private final ModuleTestMessageConsumerDriver messageConsumerDriver;

    public AssetModuleEventDriver(TransferTaskExecutionEventConsumer transferTaskExecutionEventConsumer,
                                  ChainTxObservedConsumer chainTxObservedConsumer,
                                  ModuleTestMessageConsumerDriver messageConsumerDriver) {
        this.transferTaskExecutionEventConsumer = transferTaskExecutionEventConsumer;
        this.chainTxObservedConsumer = chainTxObservedConsumer;
        this.messageConsumerDriver = messageConsumerDriver;
    }

    public Map<String, Object> consumeTransferTaskExecution(Map<String, Object> args) {
        TransferTaskExecutionEvent event = new TransferTaskExecutionEvent();
        event.setEventId(stringValue(args.get("eventId"), "evt_" + UUID.randomUUID().toString().replace("-", "")));
        event.setRequestId(stringValue(args.get("requestId"), event.getEventId()));
        event.setTaskId(longValue(args.get("taskId")));
        event.setFlowId(stringValue(args.get("flowId"), null));
        event.setTaskType(stringValue(args.get("taskType"), "TRANSFER"));
        event.setSourceType(stringValue(args.get("sourceType"), "MODULE_TEST"));
        event.setBroadcastScene(stringValue(args.get("broadcastScene"), "MODULE_TEST"));
        event.setOccurredAt(new Date());
        messageConsumerDriver.deliver("asset_chain_transfer_task_execute", event.getTaskId(), event, transferTaskExecutionEventConsumer::onMessage);
        Map<String, Object> result = new LinkedHashMap<String, Object>();
        result.put("eventId", event.getEventId());
        result.put("taskId", event.getTaskId());
        return result;
    }

    public Map<String, Object> consumeChainTxObservedSuccess(Map<String, Object> args) {
        ChainTxObservedEvent event = new ChainTxObservedEvent();
        event.setSchemaVersion(1L);
        event.setMessageType("CHAIN_TX_OBSERVED");
        event.setEventId(stringValue(args.get("eventId"), "obs_" + UUID.randomUUID().toString().replace("-", "")));
        event.setTxKey(stringValue(args.get("txKey"), "task:" + stringValue(args.get("taskId"), "unknown")));
        event.setTxHash(stringValue(args.get("txHash"), "0x" + UUID.randomUUID().toString().replace("-", "")));
        event.setResultStatus(stringValue(args.get("resultStatus"), "SUCCESS"));
        event.setChainId(longValue(args.get("chainId")));
        event.setCoinId(longValue(args.get("coinId")));
        event.setTokenContract(stringValue(args.get("tokenContract"), null));
        event.setFromAddress(stringValue(args.get("fromAddress"), null));
        event.setToAddress(stringValue(args.get("toAddress"), null));
        event.setAmount(decimalValue(args.get("amount")));
        event.setOccurredAt(new Date());
        messageConsumerDriver.deliver("chain_tx_observed", event.getTxKey(), event, chainTxObservedConsumer::onMessage);
        Map<String, Object> result = new LinkedHashMap<String, Object>();
        result.put("eventId", event.getEventId());
        result.put("txKey", event.getTxKey());
        return result;
    }

    private String stringValue(Object value, String defaultValue) {
        return value == null ? defaultValue : String.valueOf(value);
    }

    private Long longValue(Object value) {
        if (value == null) {
            return null;
        }
        return Long.valueOf(String.valueOf(value));
    }

    private BigDecimal decimalValue(Object value) {
        if (value == null) {
            return null;
        }
        return new BigDecimal(String.valueOf(value));
    }
}
