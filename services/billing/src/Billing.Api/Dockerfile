FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props Directory.Packages.props .editorconfig ./
COPY src/Billing.Api/Billing.Api.csproj src/Billing.Api/
RUN dotnet restore src/Billing.Api/Billing.Api.csproj
COPY src/ src/
RUN dotnet publish src/Billing.Api/Billing.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080
COPY --from=build /app/publish .
COPY demo-billing.json /app/demo-billing.json
USER $APP_UID
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=3 \
    CMD ["dotnet", "Billing.Api.dll", "--health"]
ENTRYPOINT ["dotnet", "Billing.Api.dll"]
