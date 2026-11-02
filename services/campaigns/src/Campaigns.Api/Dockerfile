FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props Directory.Packages.props .editorconfig ./
COPY src/Campaigns.Api/Campaigns.Api.csproj src/Campaigns.Api/
RUN dotnet restore src/Campaigns.Api/Campaigns.Api.csproj
COPY src/ src/
RUN dotnet publish src/Campaigns.Api/Campaigns.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080
COPY --from=build /app/publish .
USER $APP_UID
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=3 \
    CMD ["dotnet", "Campaigns.Api.dll", "--health"]
ENTRYPOINT ["dotnet", "Campaigns.Api.dll"]
