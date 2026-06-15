# Module-test baseline initializer switches.
# Copy the needed keys to src/test/resources/application-moduletest.properties.

moduletest.baseline.enabled=true
moduletest.baseline.location=classpath*:moduletest/baseline/*.*

# Optional project-prefixed aliases. Replace ${projectPropertyPrefix} before use.
${projectPropertyPrefix}.moduletest.baseline.enabled=true
${projectPropertyPrefix}.moduletest.baseline.location=classpath*:moduletest/baseline/*.*
