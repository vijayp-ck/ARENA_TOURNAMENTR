#pragma once

#include "CoreMinimal.h"
#include "Modules/ModuleInterface.h"

class FUICommandList;
class IConsoleObject;

DECLARE_LOG_CATEGORY_EXTERN(LogArenaLeague, Log, All);

class ARENALEAGUE_API FArenaLeagueModule : public IModuleInterface
{
public:
    virtual void StartupModule() override;
    virtual void ShutdownModule() override;

private:
    void HandleOpenDashboard();
    void HandleOpenPublicBrackets();
    bool CanOpenDashboard() const;
    bool CanOpenPublicBrackets() const;

    TSharedPtr<FUICommandList> CommandList;
    TArray<IConsoleObject*> ConsoleObjects;
};
