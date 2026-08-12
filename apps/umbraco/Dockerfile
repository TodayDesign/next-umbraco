FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
COPY ["MyDockerProject/MyDockerProject.csproj", "MyDockerProject/Directory.Packages.props", "MyDockerProject/"]
RUN dotnet restore "MyDockerProject/MyDockerProject.csproj"
COPY . .
WORKDIR "/src/MyDockerProject"
RUN dotnet build "MyDockerProject.csproj" -c  $BUILD_CONFIGURATION -o /app/build

FROM build AS publish
RUN dotnet publish "MyDockerProject.csproj" -c  $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
ENV ASPNETCORE_ENVIRONMENT=Development
# Credentials for Umbraco's unattended install (override at `docker run` for anything real).
ENV Umbraco__CMS__Unattended__UnattendedUserName="Administrator" \
    Umbraco__CMS__Unattended__UnattendedUserEmail="admin@example.com" \
    Umbraco__CMS__Unattended__UnattendedUserPassword="ChangeThis1234!"
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "MyDockerProject.dll"]