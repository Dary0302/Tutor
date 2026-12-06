using Core.Common.DbHelpers.Interfaces;
using Npgsql;

namespace Core.Common.DbHelpers;

public class UnitOfWork(IPostgresConnectionFactory connectionFactory) : IUnitOfWork
{
    public NpgsqlConnection? Connection { get; private set; }
    public NpgsqlTransaction? Transaction { get; private set; }
    
    public NpgsqlConnection CurrentConnection =>
        Connection ?? throw new InvalidOperationException("No active connection");

    public NpgsqlTransaction CurrentTransaction =>
        Transaction ?? throw new InvalidOperationException("No active transaction");
    
    public async Task BeginTransactionAsync()
    {
        if (Transaction is not null)
            throw new InvalidOperationException("Transaction is already started");
        if (Connection is not null)
            throw new InvalidOperationException("Connection is already started");
        Connection = connectionFactory.GetConnection();
        await Connection.OpenAsync();
        Transaction = await Connection.BeginTransactionAsync();
    }

    public async Task CommitTransactionAsync()
    {
        await CurrentTransaction.CommitAsync();
        await CleanupAsync();
    }

    public async Task RollbackTransactionAsync()
    {
        await CurrentTransaction.RollbackAsync();
        await CleanupAsync();
    }
    
    public ValueTask DisposeAsync() => CleanupAsync();
    
    public async Task ExecuteInTransaction(Func<Task> action)
    {
        await BeginTransactionAsync();

        try
        {
            await action();
        }
        catch
        {
            await RollbackTransactionAsync();
            throw;
        }
        await CommitTransactionAsync();
    }
    
    private async ValueTask CleanupAsync()
    {
        if (Transaction is not null)
        {
            await Transaction.DisposeAsync();
            Transaction = null;
        }

        if (Connection is not null)
        {
            await Connection.DisposeAsync();
            Connection = null;
        }
    }
}
