#pragma once

#include "CoreMinimal.h"
#include "DeveloperSettings/DeveloperSettings.h"
#include "ArenaLeagueSettings.generated.h"

UCLASS(Config = Editor, DefaultConfig, meta = (DisplayName = "Arena League"))
class ARENALEAGUE_API UArenaLeagueSettings : public UDeveloperSettings
{
    GENERATED_BODY()

public:
    UArenaLeagueSettings();

    virtual FName GetCategoryName() const override;
    virtual FName GetSectionName() const override;

    UFUNCTION(BlueprintPure, Category = "Arena League|URLs")
    FString GetDashboardUrl() const;

    UFUNCTION(BlueprintPure, Category = "Arena League|URLs")
    FString GetPublicBracketUrl() const;

    bool ValidateUrl(const FString& Url, FString& OutReason) const;
    bool IsUrlAllowed(const FString& Url) const;

    UPROPERTY(EditAnywhere, Config, Category = "URLs", meta = (DisplayName = "Dashboard URL"))
    FString DashboardUrl;

    UPROPERTY(EditAnywhere, Config, Category = "URLs", meta = (DisplayName = "Public Bracket URL"))
    FString PublicBracketUrl;

    UPROPERTY(EditAnywhere, Config, Category = "URLs", meta = (DisplayName = "Allow Remote URLs"))
    bool bAllowRemoteUrls;

    UPROPERTY(EditAnywhere, Config, Category = "Bridge", meta = (DisplayName = "Include Demo Tournaments"))
    bool bIncludeDemoTournaments;

    UPROPERTY(EditAnywhere, Config, Category = "Bridge", meta = (DisplayName = "Demo Tournament Id"))
    FString DemoTournamentId;

    UPROPERTY(EditAnywhere, Config, Category = "Bridge", meta = (DisplayName = "Demo Tournament Title"))
    FString DemoTournamentTitle;

    UPROPERTY(EditAnywhere, Config, Category = "Bridge", meta = (DisplayName = "Demo Tournament Format"))
    FString DemoTournamentFormat;

    UPROPERTY(EditAnywhere, Config, Category = "Bridge", meta = (DisplayName = "Demo Team Count", ClampMin = "2", ClampMax = "32", UIMin = "2", UIMax = "32"))
    int32 DemoTournamentTeamCount;
};
