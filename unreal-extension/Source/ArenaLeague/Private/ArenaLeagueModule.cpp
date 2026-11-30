#include "ArenaLeagueModule.h"

#include "ArenaLeagueBridge.h"
#include "Framework/Commands/Commands.h"
#include "Framework/Commands/UICommandList.h"
#include "HAL/IConsoleManager.h"
#include "Styling/AppStyle.h"
#include "ToolMenus.h"

#define LOCTEXT_NAMESPACE "FArenaLeagueModule"

DEFINE_LOG_CATEGORY(LogArenaLeague);

class FArenaLeagueCommands : public TCommands<FArenaLeagueCommands>
{
public:
    FArenaLeagueCommands()
        : TCommands<FArenaLeagueCommands>(
            TEXT("ArenaLeague"),
            NSLOCTEXT("Contexts", "ArenaLeague", "Arena League"),
            NAME_None,
            FAppStyle::GetAppStyleSetName())
    {
    }

    virtual void RegisterCommands() override
    {
        UI_COMMAND(
            OpenDashboard,
            "Open Dashboard",
            "Opens the configured Arena League dashboard in the default browser.",
            EUserInterfaceActionType::Button,
            FInputChord());

        UI_COMMAND(
            OpenPublicBrackets,
            "Open Public Brackets",
            "Opens the configured Arena League public bracket view in the default browser.",
            EUserInterfaceActionType::Button,
            FInputChord());
    }

    TSharedPtr<FUICommandInfo> OpenDashboard;
    TSharedPtr<FUICommandInfo> OpenPublicBrackets;
};

void FArenaLeagueModule::StartupModule()
{
    FArenaLeagueCommands::Register();

    CommandList = MakeShared<FUICommandList>();
    CommandList->MapAction(
        FArenaLeagueCommands::Get().OpenDashboard,
        FExecuteAction::CreateRaw(this, &FArenaLeagueModule::HandleOpenDashboard),
        FCanExecuteAction::CreateRaw(this, &FArenaLeagueModule::CanOpenDashboard));

    CommandList->MapAction(
        FArenaLeagueCommands::Get().OpenPublicBrackets,
        FExecuteAction::CreateRaw(this, &FArenaLeagueModule::HandleOpenPublicBrackets),
        FCanExecuteAction::CreateRaw(this, &FArenaLeagueModule::CanOpenPublicBrackets));

    ConsoleObjects.Add(IConsoleManager::Get().RegisterConsoleCommand(
        TEXT("ArenaLeague.OpenDashboard"),
        TEXT("Opens the configured Arena League dashboard in the default browser."),
        FConsoleCommandDelegate::CreateRaw(this, &FArenaLeagueModule::HandleOpenDashboard),
        ECVF_Default));

    ConsoleObjects.Add(IConsoleManager::Get().RegisterConsoleCommand(
        TEXT("ArenaLeague.OpenPublicBrackets"),
        TEXT("Opens the configured Arena League public bracket view in the default browser."),
        FConsoleCommandDelegate::CreateRaw(this, &FArenaLeagueModule::HandleOpenPublicBrackets),
        ECVF_Default));

    if (UToolMenus::IsToolMenuUIEnabled())
    {
        FToolMenuOwnerScoped OwnerScoped(this);
        UToolMenu* Menu = UToolMenus::Get()->ExtendMenu(TEXT("LevelEditor.MainMenu.Tools"));
        Menu->Context.AppendCommandList(CommandList);
        FToolMenuSection& Section = Menu->AddSection(
            TEXT("ArenaLeague"),
            LOCTEXT("ArenaLeagueSectionLabel", "Arena League"));
        Section.AddMenuEntry(FArenaLeagueCommands::Get().OpenDashboard);
        Section.AddMenuEntry(FArenaLeagueCommands::Get().OpenPublicBrackets);
    }
}

void FArenaLeagueModule::ShutdownModule()
{
    for (IConsoleObject* ConsoleObject : ConsoleObjects)
    {
        if (ConsoleObject != nullptr)
        {
            IConsoleManager::Get().UnregisterConsoleObject(ConsoleObject);
        }
    }
    ConsoleObjects.Reset();

    CommandList.Reset();
    FArenaLeagueCommands::Unregister();
}

void FArenaLeagueModule::HandleOpenDashboard()
{
    FString Reason;
    UArenaLeagueBridge::OpenDashboardInBrowser(Reason);
}

void FArenaLeagueModule::HandleOpenPublicBrackets()
{
    FString Reason;
    UArenaLeagueBridge::OpenPublicBracketsInBrowser(Reason);
}

bool FArenaLeagueModule::CanOpenDashboard() const
{
    return UArenaLeagueBridge::IsDashboardUrlAllowed();
}

bool FArenaLeagueModule::CanOpenPublicBrackets() const
{
    return UArenaLeagueBridge::IsPublicBracketUrlAllowed();
}

#undef LOCTEXT_NAMESPACE

IMPLEMENT_MODULE(FArenaLeagueModule, ArenaLeague)
