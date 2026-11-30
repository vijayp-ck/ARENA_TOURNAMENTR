#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "ArenaLeagueBridge.generated.h"

USTRUCT(BlueprintType)
struct FArenaLeagueMatchSnapshot
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    FString MatchId;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    FString TournamentId;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    FString Format;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    FString Stage;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    int32 Round = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    int32 MatchOrder = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    FString TeamA;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    FString TeamB;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    FString Status;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    int32 ScoreA = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Match")
    int32 ScoreB = 0;
};

USTRUCT(BlueprintType)
struct FArenaLeagueTournamentSnapshot
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Tournament")
    FString TournamentId;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Tournament")
    FString Title;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Tournament")
    FString Format;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Tournament")
    int32 TeamCount = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Tournament")
    int32 BracketSize = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Tournament")
    int32 MatchCount = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Arena League|Tournament")
    TArray<FArenaLeagueMatchSnapshot> Matches;
};

UCLASS()
class ARENALEAGUE_API UArenaLeagueBridge : public UBlueprintFunctionLibrary
{
    GENERATED_BODY()

public:
    UFUNCTION(BlueprintPure, Category = "Arena League|Bridge")
    static TArray<FArenaLeagueTournamentSnapshot> ReadTournamentSnapshots();

    UFUNCTION(BlueprintPure, Category = "Arena League|Bridge")
    static FArenaLeagueTournamentSnapshot ReadDemoTournamentSnapshot();

    UFUNCTION(BlueprintPure, Category = "Arena League|Bridge")
    static bool IsDashboardUrlAllowed();

    UFUNCTION(BlueprintPure, Category = "Arena League|Bridge")
    static bool IsPublicBracketUrlAllowed();

    UFUNCTION(BlueprintCallable, Category = "Arena League|Bridge")
    static bool OpenDashboardInBrowser(FString& OutReason);

    UFUNCTION(BlueprintCallable, Category = "Arena League|Bridge")
    static bool OpenPublicBracketsInBrowser(FString& OutReason);

    static bool OpenConfiguredUrlInBrowser(const FString& Url, FString& OutReason);
};
