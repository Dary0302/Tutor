namespace Tutor.Application.Articles;

public interface IS3Repository
{
    Task UploadAsync(string key, string content, CancellationToken ct);
    Task DeleteAsync(string key, CancellationToken ct);
    string GetPreSignedUrl(string s3Key);
}
