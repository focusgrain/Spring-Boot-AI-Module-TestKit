package com.secow.domain.asset.moduletest.project.driver;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.kafka.clients.consumer.ConsumerRecord;

import java.util.ArrayList;
import java.util.List;

public class ModuleTestMessageConsumerDriver {

    private final ObjectMapper objectMapper;

    public ModuleTestMessageConsumerDriver(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public void deliver(String topic,
                        Object key,
                        Object payload,
                        MessageBatchConsumer consumer) {
        consumer.accept(singleRecord(topic, key, serialize(payload)));
    }

    private List<ConsumerRecord<String, String>> singleRecord(String topic, Object key, String payload) {
        List<ConsumerRecord<String, String>> records = new ArrayList<ConsumerRecord<String, String>>();
        records.add(new ConsumerRecord<String, String>(topic, 0, 0L, key == null ? null : String.valueOf(key), payload));
        return records;
    }

    private String serialize(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("failed to serialize module test event", exception);
        }
    }

    public interface MessageBatchConsumer {
        void accept(List<ConsumerRecord<String, String>> records);
    }
}
