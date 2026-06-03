package ${basePackage}.moduletest.boot;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.util.DigestUtils;
import org.springframework.util.StreamUtils;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

/**
 * Runs module-test baseline SQL before any suite/case executes.
 *
 * Keep system baseline data here, not in YAML prepare.actions[].
 */
public class ModuleTestBaselineInitializer implements InitializingBean {

    private static final Logger log = LoggerFactory.getLogger(ModuleTestBaselineInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final String datasourceUrl;
    private final String targetSchema;
    private final boolean enabled;
    private final boolean requireSafeDatasource;
    private final String locationPattern;

    public ModuleTestBaselineInitializer(JdbcTemplate jdbcTemplate,
                                         @Value("${spring.datasource.url:}") String datasourceUrl,
                                         @Value("${moduletest.db.schema:${${projectPropertyPrefix}.moduletest.db.schema:}}") String targetSchema,
                                         @Value("${moduletest.baseline.enabled:${${projectPropertyPrefix}.moduletest.baseline.enabled:true}}") boolean enabled,
                                         @Value("${moduletest.baseline.require-safe-datasource:${${projectPropertyPrefix}.moduletest.baseline.require-safe-datasource:true}}") boolean requireSafeDatasource,
                                         @Value("${moduletest.baseline.location:${${projectPropertyPrefix}.moduletest.baseline.location:classpath*:moduletest/baseline/*.sql}}") String locationPattern) {
        this.jdbcTemplate = jdbcTemplate;
        this.datasourceUrl = datasourceUrl;
        this.targetSchema = targetSchema;
        this.enabled = enabled;
        this.requireSafeDatasource = requireSafeDatasource;
        this.locationPattern = locationPattern;
    }

    @Override
    public void afterPropertiesSet() throws Exception {
        if (!enabled) {
            log.info("module-test baseline initializer disabled");
            return;
        }
        assertSafeDatasource();
        ensureHistoryTable();

        Resource[] resources = new PathMatchingResourcePatternResolver().getResources(locationPattern);
        List<Resource> scripts = Arrays.stream(resources)
                .filter(Resource::isReadable)
                .sorted(Comparator.comparing(this::resourceName))
                .collect(Collectors.toList());

        if (scripts.isEmpty()) {
            log.warn("no module-test baseline sql found, locationPattern={}; confirm whether baseline is not required", locationPattern);
            return;
        }

        for (Resource script : scripts) {
            executeIfNecessary(script);
        }
    }

    private void assertSafeDatasource() {
        if (!requireSafeDatasource) {
            log.warn("module-test baseline safe datasource check disabled explicitly");
            return;
        }
        String normalized = (datasourceUrl + " " + targetSchema).toLowerCase(Locale.ROOT);
        boolean safe = normalized.contains("test")
                || normalized.contains("moduletest")
                || normalized.contains("local")
                || normalized.contains("dev");
        if (!safe) {
            throw new IllegalStateException("refuse to run module-test baseline sql on unsafe datasource: url="
                    + datasourceUrl + ", schema=" + targetSchema);
        }
    }

    private void ensureHistoryTable() {
        jdbcTemplate.execute("create table if not exists moduletest_baseline_history (\n"
                + "    script_name varchar(512) primary key,\n"
                + "    checksum varchar(64) not null,\n"
                + "    executed_at timestamp not null,\n"
                + "    status varchar(32) not null\n"
                + ")\n");
    }

    private void executeIfNecessary(Resource script) throws Exception {
        String scriptName = resourceName(script);
        String sql = StreamUtils.copyToString(script.getInputStream(), StandardCharsets.UTF_8);
        String checksum = DigestUtils.md5DigestAsHex(sql.getBytes(StandardCharsets.UTF_8));

        List<String> existing = jdbcTemplate.query(
                "select checksum from moduletest_baseline_history where script_name = ? and status = 'SUCCESS'",
                (rs, rowNum) -> rs.getString(1),
                scriptName);
        if (!existing.isEmpty()) {
            if (!checksum.equals(existing.get(0))) {
                throw new IllegalStateException("module-test baseline sql checksum changed after execution: " + scriptName);
            }
            log.info("module-test baseline sql already executed: {}", scriptName);
            return;
        }

        log.info("executing module-test baseline sql: {}", scriptName);
        for (String statement : splitStatements(sql)) {
            String trimmed = statement.trim();
            if (!trimmed.isEmpty()) {
                jdbcTemplate.execute(trimmed);
            }
        }
        jdbcTemplate.update("insert into moduletest_baseline_history(script_name, checksum, executed_at, status)\n"
                + "values (?, ?, ?, 'SUCCESS')\n", scriptName, checksum, LocalDateTime.now());
    }

    private List<String> splitStatements(String sql) {
        return Arrays.stream(sql.split(";"))
                .map(String::trim)
                .filter(item -> !item.isEmpty())
                .collect(Collectors.toList());
    }

    private String resourceName(Resource resource) {
        try {
            return resource.getURL().toString();
        } catch (Exception ignored) {
            return resource.getFilename();
        }
    }
}
