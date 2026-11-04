FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY global.json Directory.Build.props Directory.Packages.props .editorconfig ./
COPY building-blocks/src/PetPortal.BuildingBlocks.Application/PetPortal.BuildingBlocks.Application.csproj building-blocks/src/PetPortal.BuildingBlocks.Application/
COPY building-blocks/src/PetPortal.BuildingBlocks.Infrastructure/PetPortal.BuildingBlocks.Infrastructure.csproj building-blocks/src/PetPortal.BuildingBlocks.Infrastructure/
COPY building-blocks/src/PetPortal.BuildingBlocks.Api/PetPortal.BuildingBlocks.Api.csproj building-blocks/src/PetPortal.BuildingBlocks.Api/
COPY campaigns/src/Campaigns.Domain/Campaigns.Domain.csproj campaigns/src/Campaigns.Domain/
COPY campaigns/src/Campaigns.Contracts/Campaigns.Contracts.csproj campaigns/src/Campaigns.Contracts/
COPY campaigns/src/Campaigns.Application/Campaigns.Application.csproj campaigns/src/Campaigns.Application/
COPY campaigns/src/Campaigns.Infrastructure/Campaigns.Infrastructure.csproj campaigns/src/Campaigns.Infrastructure/
COPY campaigns/src/Campaigns.Api/Campaigns.Api.csproj campaigns/src/Campaigns.Api/
RUN dotnet restore campaigns/src/Campaigns.Api/Campaigns.Api.csproj
COPY building-blocks/src/ building-blocks/src/
COPY campaigns/src/ campaigns/src/
RUN dotnet publish campaigns/src/Campaigns.Api/Campaigns.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    -p:UseAppHost=false \
    -p:OpenApiGenerateDocuments=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080
COPY --from=build /app/publish .
USER $APP_UID
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=3 \
    CMD ["dotnet", "Campaigns.Api.dll", "--health"]
ENTRYPOINT ["dotnet", "Campaigns.Api.dll"]
