FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY global.json Directory.Build.props Directory.Packages.props .editorconfig ./
COPY building-blocks/src/PetPortal.BuildingBlocks.Application/PetPortal.BuildingBlocks.Application.csproj building-blocks/src/PetPortal.BuildingBlocks.Application/
COPY building-blocks/src/PetPortal.BuildingBlocks.Infrastructure/PetPortal.BuildingBlocks.Infrastructure.csproj building-blocks/src/PetPortal.BuildingBlocks.Infrastructure/
COPY building-blocks/src/PetPortal.BuildingBlocks.Api/PetPortal.BuildingBlocks.Api.csproj building-blocks/src/PetPortal.BuildingBlocks.Api/
COPY billing/src/Billing.Domain/Billing.Domain.csproj billing/src/Billing.Domain/
COPY billing/src/Billing.Contracts/Billing.Contracts.csproj billing/src/Billing.Contracts/
COPY billing/src/Billing.Application/Billing.Application.csproj billing/src/Billing.Application/
COPY billing/src/Billing.Infrastructure/Billing.Infrastructure.csproj billing/src/Billing.Infrastructure/
COPY billing/src/Billing.Api/Billing.Api.csproj billing/src/Billing.Api/
RUN dotnet restore billing/src/Billing.Api/Billing.Api.csproj
COPY building-blocks/src/ building-blocks/src/
COPY billing/src/ billing/src/
RUN dotnet publish billing/src/Billing.Api/Billing.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    -p:UseAppHost=false \
    -p:OpenApiGenerateDocuments=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080
COPY --from=build /app/publish .
COPY billing/demo-billing.json /app/demo-billing.json
USER $APP_UID
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=3 \
    CMD ["dotnet", "Billing.Api.dll", "--health"]
ENTRYPOINT ["dotnet", "Billing.Api.dll"]
