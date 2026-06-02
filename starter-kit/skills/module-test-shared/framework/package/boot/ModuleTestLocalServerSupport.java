package ${basePackage}.moduletest.boot;

import java.io.IOException;
import java.net.ServerSocket;

public final class ModuleTestLocalServerSupport {

    private ModuleTestLocalServerSupport() {
    }

    public static int allocatePort() {
        try (ServerSocket serverSocket = new ServerSocket(0)) {
            serverSocket.setReuseAddress(true);
            return serverSocket.getLocalPort();
        } catch (IOException exception) {
            throw new IllegalStateException("failed to allocate local port for module test server", exception);
        }
    }
}
