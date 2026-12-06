using Tutor.Application.Applications;

namespace Tutor.Controllers.Applications;

public sealed record DecisionText(string Text);
public sealed record PlaceApproveRequest(Guid Id, string ReasonForRefusal);
public sealed record ApplicationCreated(string Message, int Status, AppDetailDto AppDetail);
public sealed record ApplicationList(string Message, int Status, List<ApplicationItem>? ListApp,
    List<ApplicationItem>? ListForTutorApp);
public sealed record ApplicationUpdated(string Message, int Status);
