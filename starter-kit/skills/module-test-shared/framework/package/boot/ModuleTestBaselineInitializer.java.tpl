package ${basePackage}.moduletest.boot;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.util.StreamUtils;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Loads module-test baseline resources before any suite/case executes.
 *
 * Keep system baseline data here, not in YAML prepare.actions[].
 * The concrete execution strategy is supplied by the project adapter.
 */
public class ModuleTestBaselineInitializer implements InitializingBean {

    private static final Logger log = LoggerFactory.getLogger(ModuleTestBaselineInitializer.class);

    private final ModuleTestBaselineExecutor baselineExecutor;
    private final boolean enabled;
    private final String locationPattern;

    public ModuleTestBaselineInitializer(ModuleTestBaselineExecutor baselineExecutor,
                                         @Value("${moduletest.baseline.enabled:${${projectPropertyPrefix}.moduletest.baseline.enabled:true}}") boolean enabled,
                                         @Value("${moduletest.baseline.location:${${projectPropertyPrefix}.moduletest.baseline.location:classpath*:moduletest/baseline/*.*}}") String locationPattern) {
        this.baselineExecutor = baselineExecutor;
        this.enabled = enabled;
        this.locationPattern = locationPattern;
    }

    @Override
    public void afterPropertiesSet() throws Exception {
        if (!enabled) {
            log.info("module-test baseline initializer disabled");
            return;
        }

        Resource[] resources = new PathMatchingResourcePatternResolver().getResources(locationPattern);
        List<Resource> scripts = Arrays.stream(resources)
                .filter(Resource::isReadable)
                .sorted(Comparator.comparing(this::resourceName))
                .collect(Collectors.toList());

        if (scripts.isEmpty()) {
            log.warn("no module-test baseline resource found, locationPattern={}; confirm whether baseline is not required", locationPattern);
            return;
        }

        for (Resource script : scripts) {
            execute(script);
        }
    }

    private void execute(Resource script) throws Exception {
        String scriptName = resourceName(script);
        String content = StreamUtils.copyToString(script.getInputStream(), StandardCharsets.UTF_8);
        log.info("executing module-test baseline resource: {}", scriptName);
        baselineExecutor.execute(scriptName, content);
    }

    private String resourceName(Resource resource) {
        try {
            return resource.getURL().toString();
        } catch (Exception ignored) {
            return resource.getFilename();
        }
    }

    public interface ModuleTestBaselineExecutor {
        void execute(String resourceName, String content) throws Exception;
    }
}
