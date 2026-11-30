# Arena League Unreal Editor Extension

This directory is an optional Unreal Engine 5.9 editor plugin. It is self-contained and disabled by default. It does not modify the web application, Supabase configuration, or tournament data stores.

## Status

Engine compilation was not performed for these files. UnrealBuildTool, the Unreal Editor, plugin packaging, and editor smoke tests were not run in this environment. Treat this extension as unverified until it is built and exercised in a real Unreal Engine 5.9 project.

## Install

Copy this directory into an Unreal project as `Plugins/ArenaLeague/`, then enable `Arena League` in the project's plugin settings. The plugin is an editor-only module and does not contain game content.

## Settings

Open `Project Settings > Plugins > Arena League` to configure:

- `Dashboard URL`
- `Public Bracket URL`
- `Allow Remote URLs`
- `Include Demo Tournaments`
- demo tournament id, title, format, and team count

Defaults point only to a local development server on `127.0.0.1`. No production endpoint, token, username, password, or API key is included or stored by this plugin.

URLs are validated before a browser is launched. Only `http` and `https` are accepted. Embedded credentials, control characters, whitespace, backslashes, and invalid ports are rejected. While `Allow Remote URLs` is disabled, only localhost addresses are accepted.

## Editor commands

The module adds two `Tools > Arena League` menu entries:

- `Open Dashboard`
- `Open Public Brackets`

The same actions are available as console commands:

- `ArenaLeague.OpenDashboard`
- `ArenaLeague.OpenPublicBrackets`

Commands open the configured URL in the operating system default browser. If validation fails, no browser is launched and a warning is written to the Unreal log.

## Tournament data bridge

`UArenaLeagueBridge` exposes read-only BlueprintPure snapshot readers. It does not create, update, delete, or post tournament data. It performs no HTTP requests and contains no write RPCs.

The included snapshot source is deterministic local demo data generated in C++. It contains stable match ids derived from tournament id, format, stage, round, and match order. Disable `Include Demo Tournaments` to make readers return an empty set.
