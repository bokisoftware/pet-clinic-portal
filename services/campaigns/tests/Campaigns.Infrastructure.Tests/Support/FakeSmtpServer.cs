using System.Net;
using System.Net.Sockets;
using System.Text;

namespace Campaigns.Infrastructure.Tests.Support;

internal sealed class FakeSmtpServer : IAsyncDisposable
{
    private readonly TcpListener _listener = new(IPAddress.Loopback, 0);
    private readonly CancellationTokenSource _stop = new();
    private readonly List<string> _lines = [];
    private readonly bool _offersAuth;
    private readonly bool _acceptsAuth;
    private readonly Task _serving;

    public FakeSmtpServer(bool offersAuth = true, bool acceptsAuth = true)
    {
        _offersAuth = offersAuth;
        _acceptsAuth = acceptsAuth;
        _listener.Start();
        _serving = ServeAsync(_stop.Token);
    }

    public int Port => ((IPEndPoint)_listener.LocalEndpoint).Port;

    public IReadOnlyList<string> Lines
    {
        get
        {
            lock (_lines)
            {
                return [.. _lines];
            }
        }
    }

    public string? PlainCredentials
    {
        get
        {
            var auth = Lines.Select((line, index) => (line, index)).FirstOrDefault(entry => entry.line.StartsWith("AUTH PLAIN", StringComparison.OrdinalIgnoreCase));
            if (auth.line is null)
            {
                return null;
            }

            var inline = auth.line["AUTH PLAIN".Length..].Trim();
            var payload = inline.Length > 0 ? inline : Lines[auth.index + 1];
            return Encoding.UTF8.GetString(Convert.FromBase64String(payload)).Replace('\0', '|');
        }
    }

    public async ValueTask DisposeAsync()
    {
        await _stop.CancelAsync();
        _listener.Stop();
        try
        {
            await _serving;
        }
        catch (OperationCanceledException)
        {
        }

        _listener.Dispose();
        _stop.Dispose();
    }

    private void Record(string line)
    {
        lock (_lines)
        {
            _lines.Add(line);
        }
    }

    private async Task ServeAsync(CancellationToken cancellationToken)
    {
        while (!cancellationToken.IsCancellationRequested)
        {
            TcpClient client;
            try
            {
                client = await _listener.AcceptTcpClientAsync(cancellationToken);
            }
            catch (Exception exception) when (exception is OperationCanceledException or ObjectDisposedException or SocketException)
            {
                return;
            }

            using (client)
            {
                try
                {
                    await TalkAsync(client.GetStream(), cancellationToken);
                }
                catch (Exception exception) when (exception is IOException or OperationCanceledException)
                {
                }
            }
        }
    }

    private async Task TalkAsync(NetworkStream stream, CancellationToken cancellationToken)
    {
        using var reader = new StreamReader(stream, Encoding.ASCII, leaveOpen: true);
        await using var writer = new StreamWriter(stream, Encoding.ASCII, leaveOpen: true) { NewLine = "\r\n", AutoFlush = true };
        await writer.WriteLineAsync("220 fake.smtp ESMTP");
        var data = false;
        while (await reader.ReadLineAsync(cancellationToken) is { } line)
        {
            if (data)
            {
                if (line == ".")
                {
                    data = false;
                    await writer.WriteLineAsync("250 2.0.0 queued");
                }

                continue;
            }

            Record(line);
            var verb = line.Split(' ')[0].ToUpperInvariant();
            if (verb is "EHLO")
            {
                await writer.WriteLineAsync("250-fake.smtp");
                if (_offersAuth)
                {
                    await writer.WriteLineAsync("250-AUTH PLAIN");
                }

                await writer.WriteLineAsync("250 8BITMIME");
            }
            else if (verb is "AUTH")
            {
                if (string.Equals(line.Trim(), "AUTH PLAIN", StringComparison.OrdinalIgnoreCase))
                {
                    await writer.WriteLineAsync("334 ");
                    Record(await reader.ReadLineAsync(cancellationToken) ?? string.Empty);
                }

                await writer.WriteLineAsync(_acceptsAuth ? "235 2.7.0 accepted" : "535 5.7.8 bad credentials");
            }
            else if (verb is "DATA")
            {
                data = true;
                await writer.WriteLineAsync("354 go ahead");
            }
            else if (verb is "QUIT")
            {
                await writer.WriteLineAsync("221 bye");
                return;
            }
            else
            {
                await writer.WriteLineAsync("250 ok");
            }
        }
    }
}
