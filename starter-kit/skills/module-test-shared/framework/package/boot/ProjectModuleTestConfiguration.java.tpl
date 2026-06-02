package ${basePackage}.moduletest.boot;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

@Configuration
public class ProjectModuleTestConfiguration {

    @Bean
    @Primary
    public ${primaryClientType} moduletestPrimaryClient() {
        return ${primaryClientFactory};
    }

    @Bean
    @Primary
    public ${secondaryClientType} moduletestSecondaryClient() {
        return ${secondaryClientFactory};
    }
}
