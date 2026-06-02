package ${basePackage}.moduletest.boot;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;

public class ModuleTestClientStubFactory {

    private final ModuleTestStubRegistry stubRegistry;

    public ModuleTestClientStubFactory(ModuleTestStubRegistry stubRegistry) {
        this.stubRegistry = stubRegistry;
    }

    @SuppressWarnings("unchecked")
    public <T> T createClientStub(final String clientName, Class<T> interfaceType) {
        InvocationHandler handler = new InvocationHandler() {
            @Override
            public Object invoke(Object proxy, Method method, Object[] args) {
                if (Object.class.equals(method.getDeclaringClass())) {
                    if ("toString".equals(method.getName())) {
                        return "ModuleTestStub[" + clientName + "]";
                    }
                    if ("hashCode".equals(method.getName())) {
                        return clientName.hashCode();
                    }
                    if ("equals".equals(method.getName())) {
                        return proxy == args[0];
                    }
                }
                return stubRegistry.handleInvocation(clientName, method, args);
            }
        };
        return (T) Proxy.newProxyInstance(interfaceType.getClassLoader(), new Class<?>[]{interfaceType}, handler);
    }
}
