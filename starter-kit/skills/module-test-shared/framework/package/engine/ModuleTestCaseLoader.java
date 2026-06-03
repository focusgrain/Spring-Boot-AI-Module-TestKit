package ${basePackage}.moduletest.engine;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

public class ModuleTestCaseLoader {

    private final ObjectMapper yamlMapper;
    private final PathMatchingResourcePatternResolver resourceResolver;

    public ModuleTestCaseLoader() {
        this.yamlMapper = new ObjectMapper(new YAMLFactory());
        this.yamlMapper.findAndRegisterModules();
        this.resourceResolver = new PathMatchingResourcePatternResolver();
    }

    public ModuleTestCaseFile load(String classpathLocation) {
        ClassPathResource resource = new ClassPathResource(classpathLocation);
        try (InputStream inputStream = resource.getInputStream()) {
            return yamlMapper.readValue(inputStream, ModuleTestCaseFile.class);
        } catch (IOException exception) {
            throw new IllegalStateException("failed to load module test case file: " + classpathLocation, exception);
        }
    }

    public List<String> expandClasspathLocations(String classpathLocationOrDirectory) {
        if (classpathLocationOrDirectory == null || classpathLocationOrDirectory.trim().isEmpty()) {
            return Collections.emptyList();
        }
        String normalized = classpathLocationOrDirectory.trim().replace('\\', '/');
        if (normalized.endsWith(".yaml") || normalized.endsWith(".yml")) {
            return Collections.singletonList(normalized);
        }
        String directory = normalized.endsWith("/") ? normalized.substring(0, normalized.length() - 1) : normalized;
        try {
            List<String> results = new ArrayList<String>();
            collectMatches(results, directory, "classpath*:" + directory + "/**/*.yaml");
            collectMatches(results, directory, "classpath*:" + directory + "/**/*.yml");
            results.sort(Comparator.naturalOrder());
            return results.stream().distinct().collect(Collectors.toList());
        } catch (IOException exception) {
            throw new IllegalStateException("failed to resolve module test case directory: " + classpathLocationOrDirectory, exception);
        }
    }

    private void collectMatches(List<String> results, String directory, String pattern) throws IOException {
        Resource[] resources = resourceResolver.getResources(pattern);
        String marker = directory + "/";
        for (Resource resource : resources) {
            String location = resource.getURL().toString().replace('\\', '/');
            int index = location.indexOf(marker);
            if (index < 0) {
                continue;
            }
            String relativePath = location.substring(index);
            if (relativePath.endsWith(".yaml") || relativePath.endsWith(".yml")) {
                results.add(relativePath);
            }
        }
    }
}
