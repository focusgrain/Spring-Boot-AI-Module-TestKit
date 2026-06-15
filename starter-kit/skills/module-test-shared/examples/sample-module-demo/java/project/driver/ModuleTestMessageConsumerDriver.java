package com.example.sample.moduletest.project.driver;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.List;

public class ModuleTestMessageConsumerDriver {

    private final ObjectMapper objectMapper;

    public ModuleTestMessageConsumerDriver(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public void deliver(String channel, Object messageKey, Object body, MessageBatchConsumer consumer) {
        consumer.accept(singleRecord(channel, messageKey, serialize(body)));
    }

    private List<MessageRecord> singleRecord(String channel, Object messageKey, String body) {
        List<MessageRecord> records = new ArrayList<MessageRecord>();
        records.add(new MessageRecord(channel, messageKey == null ? null : String.valueOf(messageKey), body));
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
        void accept(List<MessageRecord> records);
    }

    public static class MessageRecord {
        private final String channel;
        private final String messageKey;
        private final String body;

        public MessageRecord(String channel, String messageKey, String body) {
            this.channel = channel;
            this.messageKey = messageKey;
            this.body = body;
        }

        public String getChannel() {
            return channel;
        }

        public String getMessageKey() {
            return messageKey;
        }

        public String getBody() {
            return body;
        }
    }
}
