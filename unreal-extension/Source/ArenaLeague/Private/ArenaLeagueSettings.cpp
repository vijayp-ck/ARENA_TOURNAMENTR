#include "ArenaLeagueSettings.h"

namespace
{
bool IsAsciiDigit(TCHAR Ch)
{
    return Ch >= TCHAR('0') && Ch <= TCHAR('9');
}

bool IsLocalHostName(const FString& Host)
{
    return Host.Equals(TEXT("localhost"), ESearchCase::IgnoreCase)
        || Host.Equals(TEXT("127.0.0.1"), ESearchCase::CaseSensitive)
        || Host.Equals(TEXT("::1"), ESearchCase::CaseSensitive);
}

bool TryParseAuthority(const FString& Authority, FString& OutHost, FString& OutPort, FString& OutReason)
{
    OutHost.Empty();
    OutPort.Empty();

    if (Authority.StartsWith(TEXT("[")))
    {
        const int32 CloseIndex = Authority.Find(TEXT("]"), ESearchCase::CaseSensitive);
        if (CloseIndex == INDEX_NONE || CloseIndex <= 1)
        {
            OutReason = TEXT("URL contains an invalid IPv6 host.");
            return false;
        }

        OutHost = Authority.Mid(1, CloseIndex - 1);
        const FString Tail = Authority.Mid(CloseIndex + 1);
        if (!Tail.IsEmpty())
        {
            if (!Tail.StartsWith(TEXT(":")))
            {
                OutReason = TEXT("URL contains an invalid port.");
                return false;
            }
            OutPort = Tail.Mid(1);
        }
    }
    else
    {
        const int32 FirstColon = Authority.Find(TEXT(":"), ESearchCase::CaseSensitive);
        const int32 LastColon = Authority.Find(TEXT(":"), ESearchCase::CaseSensitive, ESearchDir::FromEnd);
        if (FirstColon != LastColon || FirstColon == INDEX_NONE)
        {
            OutHost = Authority;
        }
        else
        {
            OutHost = Authority.Left(FirstColon);
            OutPort = Authority.Mid(FirstColon + 1);
        }
    }

    if (OutHost.IsEmpty())
    {
        OutReason = TEXT("URL does not contain a host.");
        return false;
    }

    return true;
}
}

UArenaLeagueSettings::UArenaLeagueSettings()
    : DashboardUrl(TEXT("http://127.0.0.1:5173/"))
    , PublicBracketUrl(TEXT("http://127.0.0.1:5173/brackets"))
    , bAllowRemoteUrls(false)
    , bIncludeDemoTournaments(true)
    , DemoTournamentId(TEXT("local-demo"))
    , DemoTournamentTitle(TEXT("Local Demo Tournament"))
    , DemoTournamentFormat(TEXT("single_elimination"))
    , DemoTournamentTeamCount(8)
{
}

FName UArenaLeagueSettings::GetCategoryName() const
{
    return FName(TEXT("Plugins"));
}

FName UArenaLeagueSettings::GetSectionName() const
{
    return FName(TEXT("ArenaLeague"));
}

FString UArenaLeagueSettings::GetDashboardUrl() const
{
    return DashboardUrl;
}

FString UArenaLeagueSettings::GetPublicBracketUrl() const
{
    return PublicBracketUrl;
}

bool UArenaLeagueSettings::ValidateUrl(const FString& Url, FString& OutReason) const
{
    OutReason.Empty();

    if (Url.IsEmpty())
    {
        OutReason = TEXT("URL is empty.");
        return false;
    }

    const FString Trimmed = Url.TrimStartAndEnd();
    if (Trimmed != Url)
    {
        OutReason = TEXT("URL must not contain leading or trailing whitespace.");
        return false;
    }

    if (Trimmed.Len() > 2048)
    {
        OutReason = TEXT("URL is too long.");
        return false;
    }

    for (TCHAR Ch : Trimmed)
    {
        if (Ch < TCHAR(0x20) || Ch == TCHAR(0x7F) || Ch == TCHAR(' ') || Ch == TCHAR('\\'))
        {
            OutReason = TEXT("URL contains unsupported characters.");
            return false;
        }
    }

    const int32 SchemeEnd = Trimmed.Find(TEXT("://"), ESearchCase::IgnoreCase);
    if (SchemeEnd <= 0)
    {
        OutReason = TEXT("URL must include an http or https scheme.");
        return false;
    }

    const FString Scheme = Trimmed.Left(SchemeEnd).ToLower();
    if (!Scheme.Equals(TEXT("http"), ESearchCase::CaseSensitive)
        && !Scheme.Equals(TEXT("https"), ESearchCase::CaseSensitive))
    {
        OutReason = TEXT("Only http and https URLs are allowed.");
        return false;
    }

    const FString Remainder = Trimmed.Mid(SchemeEnd + 3);
    if (Remainder.IsEmpty())
    {
        OutReason = TEXT("URL does not contain a host.");
        return false;
    }

    int32 AuthorityEnd = Remainder.Len();
    const TCHAR* Delimiters = TEXT("/?#");
    for (int32 Index = 0; Delimiters[Index] != TCHAR('\0'); ++Index)
    {
        FString Delimiter;
        Delimiter.AppendChar(Delimiters[Index]);
        const int32 DelimiterIndex = Remainder.Find(Delimiter, ESearchCase::CaseSensitive);
        if (DelimiterIndex != INDEX_NONE && DelimiterIndex < AuthorityEnd)
        {
            AuthorityEnd = DelimiterIndex;
        }
    }

    const FString Authority = Remainder.Left(AuthorityEnd);
    if (Authority.IsEmpty())
    {
        OutReason = TEXT("URL does not contain a host.");
        return false;
    }

    if (Authority.Contains(TEXT("@")))
    {
        OutReason = TEXT("URL credentials are not allowed.");
        return false;
    }

    FString Host;
    FString Port;
    if (!TryParseAuthority(Authority, Host, Port, OutReason))
    {
        return false;
    }

    if (Host.Contains(TEXT("%")))
    {
        OutReason = TEXT("URL host must not contain encoded characters.");
        return false;
    }

    if (!Port.IsEmpty())
    {
        if (Port.Len() > 5)
        {
            OutReason = TEXT("URL port is invalid.");
            return false;
        }

        for (TCHAR Ch : Port)
        {
            if (!IsAsciiDigit(Ch))
            {
                OutReason = TEXT("URL port is invalid.");
                return false;
            }
        }

        const int32 PortNumber = FCString::Atoi(*Port);
        if (PortNumber < 1 || PortNumber > 65535)
        {
            OutReason = TEXT("URL port is out of range.");
            return false;
        }
    }

    if (!bAllowRemoteUrls && !IsLocalHostName(Host))
    {
        OutReason = TEXT("Remote URLs are disabled. Enable Allow Remote URLs only for trusted hosts.");
        return false;
    }

    return true;
}

bool UArenaLeagueSettings::IsUrlAllowed(const FString& Url) const
{
    FString Reason;
    return ValidateUrl(Url, Reason);
}
