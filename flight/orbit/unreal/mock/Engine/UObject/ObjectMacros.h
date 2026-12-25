// A stand-in of this project's own: see mock/README.md. MIT.
//
// The marks the engine's header tool reads mean nothing to a compiler. GENERATED_BODY stands for what the tool writes for
// the class, which here is this project's own tool's work (mock/uht.mjs): it finds it by the file and the line.
#pragma once

#define UCLASS(...)
#define USTRUCT(...)
#define UENUM(...)
#define UPROPERTY(...)
#define UFUNCTION(...)
#define UPARAM(...)

#define MOCK_PASTE_NOW(File, Line) File##_##Line##_BODY
#define MOCK_PASTE(File, Line) MOCK_PASTE_NOW(File, Line)
#define GENERATED_BODY(...) MOCK_PASTE(MOCK_FILE, __LINE__)
