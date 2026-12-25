# Stand-ins for the engine

Small headers of this project's own, at the paths Unreal has its headers at, with as much in them as the plugin
calls. They let a compiler read the engine side where there is no engine, and let a test play it. Nothing was copied
from Epic: no header, source or generated file was fetched or opened for them. Names, arguments and kinds are as
Epic's public documentation for 5.8 has them where a page was found, and otherwise from memory.

**What that is worth.** A missing include was found this way before anybody had to find it on the PC; a misspelt
name, a wrong argument or a null pointer on the first frame would be too. What cannot be found is where the author's
belief about the engine was wrong, since the stand-in has the same belief. So a test that passes here is not a claim
about Unreal, and no file here may be given as a reason for one.

They are strict where strictness is cheap:

- each header declares only its own classes, and names the rest, so that a missing include is an error;
- text is wide, as on Windows: a narrow literal where the engine wants `TEXT()` does not compile, nor does an
  `FString` handed to a format;
- `BeginPlay`, `SetupInputComponent` and a tickable subsystem's `Initialize` check that the base class was called;
- a transform with a NaN in it, a turn that is not one, arrays of a mesh that do not go together, an index out of
  range, all stop the test at the line.

| file | |
|---|---|
| `Engine/` | the headers, at the engine's paths |
| `Engine.cpp`, `Mock.h` | what is behind them, and a play session for `../test/test_engine.cpp` |
| `uht.mjs` | reads the classes' marks (`UCLASS`, `UPROPERTY`, ...) as Unreal's header tool has to, refuses what breaks the rules it knows, and writes what the stand-ins need |
| `UnrealBuildTool.cs` | the build tool's types that the `.Build.cs` and `.Target.cs` files use |

None of it goes into an Unreal project: `Install-Plugin.ps1` takes `RunwayToRing/` and `Project/` only.
