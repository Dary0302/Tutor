using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using Tutor.Application.Configurations;
using Tutor.Controllers;

namespace Tutor.Tests.Architecture;

public sealed class DependencyTests
{
    [Test]
    public void ApplicationServicesAreInternalAndRegisteredByInterface()
    {
        var registrations = new ServiceCollection().AddApplicationServices();
        var services = typeof(ApplicationConfiguration).Assembly.GetTypes()
            .Where(t => t.IsClass && !t.IsAbstract && t.Name.EndsWith("Service", StringComparison.Ordinal));

        foreach (var service in services)
        {
            var contract = service.GetInterface("I" + service.Name);
            Assert.That(contract, Is.Not.Null, service.FullName);
            Assert.That(service.IsNotPublic && service.IsSealed, Is.True, service.FullName);
            var registration = registrations.Single(r => r.ImplementationType == service);
            Assert.That(registration.ServiceType, Is.EqualTo(contract));
            Assert.That(registration.Lifetime, Is.EqualTo(ServiceLifetime.Scoped));
        }
    }

    [Test]
    public void ControllersDependOnApplicationServiceInterfaces()
    {
        var controllers = typeof(TutorControllerBase).Assembly.GetTypes()
            .Where(t => !t.IsAbstract && t.IsAssignableTo(typeof(TutorControllerBase)));

        foreach (var controller in controllers)
        foreach (var parameter in controller.GetConstructors().Single().GetParameters())
        {
            var dependency = parameter.ParameterType;
            Assert.That(dependency.IsInterface, Is.True, controller.FullName);
            Assert.That(dependency.Assembly, Is.EqualTo(typeof(ApplicationConfiguration).Assembly), controller.FullName);
            Assert.That(dependency.Name, Does.EndWith("Service"), controller.FullName);
        }
    }
}
