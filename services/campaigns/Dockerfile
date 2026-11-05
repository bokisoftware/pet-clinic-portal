FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY global.json Directory.Build.props Directory.Packages.props .editorconfig ./
COPY libraries/PetPortal.Messaging.Abstractions/src/PetPortal.Messaging.Abstractions.csproj libraries/PetPortal.Messaging.Abstractions/src/
COPY libraries/PetPortal.Hosting/src/PetPortal.Hosting.csproj libraries/PetPortal.Hosting/src/
COPY libraries/PetPortal.Messaging.Kafka/src/PetPortal.Messaging.Kafka.csproj libraries/PetPortal.Messaging.Kafka/src/
COPY libraries/PetPortal.Hosting.AspNetCore/src/PetPortal.Hosting.AspNetCore.csproj libraries/PetPortal.Hosting.AspNetCore/src/
COPY campaigns/src/Campaigns.Domain/Campaigns.Domain.csproj campaigns/src/Campaigns.Domain/
COPY campaigns/src/Campaigns.Contracts/Campaigns.Contracts.csproj campaigns/src/Campaigns.Contracts/
COPY campaigns/src/Campaigns.Application/Campaigns.Application.csproj campaigns/src/Campaigns.Application/
COPY campaigns/src/Campaigns.Infrastructure/Campaigns.Infrastructure.csproj campaigns/src/Campaigns.Infrastructure/
COPY campaigns/src/Campaigns.Api/Campaigns.Api.csproj campaigns/src/Campaigns.Api/
RUN dotnet restore campaigns/src/Campaigns.Api/Campaigns.Api.csproj
COPY libraries/ libraries/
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
