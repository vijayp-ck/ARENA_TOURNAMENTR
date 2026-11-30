#include "ArenaLeagueBridge.h"

#include "ArenaLeagueModule.h"
#include "ArenaLeagueSettings.h"
#include "HAL/PlatformProcess.h"

namespace
{
FString NormalizeToken(const FString& Value)
{
    FString Result;
    Result.Reserve(Value.Len());

    for (TCHAR Ch : Value)
    {
        if (Ch >= TCHAR('A') && Ch <= TCHAR('Z'))
        {
            Result.AppendChar(static_cast<TCHAR>(Ch + (TCHAR('a') - TCHAR('A'))));
        }
        else if ((Ch >= TCHAR('a') && Ch <= TCHAR('z'))
            || (Ch >= TCHAR('0') && Ch <= TCHAR('9'))
            || Ch == TCHAR('-')
            || Ch == TCHAR('_'))
        {
            Result.AppendChar(Ch);
        }
        else
        {
            Result.AppendChar(TCHAR('-'));
        }
    }

    FString Previous;
    do
    {
        Previous = Result;
        Result = Result.Replace(TEXT("--"), TEXT("-"));
    }
    while (Result != Previous);

    while (Result.Len() > 0 && Result.StartsWith(TEXT("-")))
    {
        Result.RemoveAt(0);
    }

    while (Result.Len() > 0 && Result.EndsWith(TEXT("-")))
    {
        Result.RemoveAt(Result.Len() - 1);
    }

    return Result.IsEmpty() ? TEXT("unnamed") : Result;
}

FString MakeMatchId(const FString& TournamentId, const FString& Format, int32 Round, int32 MatchOrder)
{
    return FString::Printf(
        TEXT("%s_%s_bracket_r%02d_m%02d"),
        *NormalizeToken(TournamentId),
        *NormalizeToken(Format),
        Round,
        MatchOrder);
}

FArenaLeagueTournamentSnapshot BuildDemoTournamentSnapshot(const UArenaLeagueSettings& Settings)
{
    FArenaLeagueTournamentSnapshot Snapshot;
    Snapshot.TournamentId = NormalizeToken(Settings.DemoTournamentId);
    Snapshot.Title = Settings.DemoTournamentTitle.IsEmpty() ? TEXT("Untitled Tournament") : Settings.DemoTournamentTitle;
    Snapshot.Format = NormalizeToken(Settings.DemoTournamentFormat);
    Snapshot.TeamCount = FMath::Clamp(Settings.DemoTournamentTeamCount, 2, 32);

    int32 BracketSize = 2;
    while (BracketSize < Snapshot.TeamCount)
    {
        BracketSize *= 2;
    }
    Snapshot.BracketSize = BracketSize;

    int32 Round = 1;
    int32 MatchCount = BracketSize / 2;
    while (MatchCount > 0)
    {
        for (int32 MatchOrder = 0; MatchOrder < MatchCount; ++MatchOrder)
        {
            FArenaLeagueMatchSnapshot Match;
            Match.MatchId = MakeMatchId(Snapshot.TournamentId, Snapshot.Format, Round, MatchOrder);
            Match.TournamentId = Snapshot.TournamentId;
            Match.Format = Snapshot.Format;
            Match.Stage = TEXT("bracket");
            Match.Round = Round;
            Match.MatchOrder = MatchOrder;

            const int32 FirstTeamNumber = MatchOrder * 2 + 1;
            const int32 SecondTeamNumber = FirstTeamNumber + 1;
            Match.TeamA = FirstTeamNumber <= Snapshot.TeamCount
                ? FString::Printf(TEXT("Team %02d"), FirstTeamNumber)
                : TEXT("TBD");
            Match.TeamB = SecondTeamNumber <= Snapshot.TeamCount
                ? FString::Printf(TEXT("Team %02d"), SecondTeamNumber)
                : TEXT("TBD");
            Match.Status = TEXT("pending");
            Match.ScoreA = 0;
            Match.ScoreB = 0;

            Snapshot.Matches.Add(Match);
        }

        MatchCount /= 2;
        ++Round;
    }

    Snapshot.MatchCount = Snapshot.Matches.Num();
    return Snapshot;
}
}

TArray<FArenaLeagueTournamentSnapshot> UArenaLeagueBridge::ReadTournamentSnapshots()
{
    TArray<FArenaLeagueTournamentSnapshot> Snapshots;
    const UArenaLeagueSettings* Settings = GetDefault<UArenaLeagueSettings>();
    if (Settings == nullptr || !Settings->bIncludeDemoTournaments)
    {
        return Snapshots;
    }

    Snapshots.Add(BuildDemoTournamentSnapshot(*Settings));
    return Snapshots;
}

FArenaLeagueTournamentSnapshot UArenaLeagueBridge::ReadDemoTournamentSnapshot()
{
    const TArray<FArenaLeagueTournamentSnapshot> Snapshots = ReadTournamentSnapshots();
    return Snapshots.IsEmpty() ? FArenaLeagueTournamentSnapshot() : Snapshots[0];
}

bool UArenaLeagueBridge::IsDashboardUrlAllowed()
{
    const UArenaLeagueSettings* Settings = GetDefault<UArenaLeagueSettings>();
    return Settings != nullptr && Settings->IsUrlAllowed(Settings->DashboardUrl);
}

bool UArenaLeagueBridge::IsPublicBracketUrlAllowed()
{
    const UArenaLeagueSettings* Settings = GetDefault<UArenaLeagueSettings>();
    return Settings != nullptr && Settings->IsUrlAllowed(Settings->PublicBracketUrl);
}

bool UArenaLeagueBridge::OpenDashboardInBrowser(FString& OutReason)
{
    const UArenaLeagueSettings* Settings = GetDefault<UArenaLeagueSettings>();
    if (Settings == nullptr)
    {
        OutReason = TEXT("Arena League settings are unavailable.");
        return false;
    }

    return OpenConfiguredUrlInBrowser(Settings->DashboardUrl, OutReason);
}

bool UArenaLeagueBridge::OpenPublicBracketsInBrowser(FString& OutReason)
{
    const UArenaLeagueSettings* Settings = GetDefault<UArenaLeagueSettings>();
    if (Settings == nullptr)
    {
        OutReason = TEXT("Arena League settings are unavailable.");
        return false;
    }

    return OpenConfiguredUrlInBrowser(Settings->PublicBracketUrl, OutReason);
}

bool UArenaLeagueBridge::OpenConfiguredUrlInBrowser(const FString& Url, FString& OutReason)
{
    const UArenaLeagueSettings* Settings = GetDefault<UArenaLeagueSettings>();
    if (Settings == nullptr)
    {
        OutReason = TEXT("Arena League settings are unavailable.");
        return false;
    }

    if (!Settings->ValidateUrl(Url, OutReason))
    {
        UE_LOG(LogArenaLeague, Warning, TEXT("%s"), *OutReason);
        return false;
    }

    FString LaunchError;
    if (!FPlatformProcess::LaunchURL(*Url, nullptr, &LaunchError))
    {
        OutReason = LaunchError.IsEmpty()
            ? TEXT("Unable to open the default browser.")
            : FString::Printf(TEXT("Unable to open the default browser: %s"), *LaunchError);
        UE_LOG(LogArenaLeague, Warning, TEXT("%s"), *OutReason);
        return false;
    }

    OutReason.Empty();
    UE_LOG(LogArenaLeague, Log, TEXT("Opened a configured Arena League URL."));
    return true;
}
