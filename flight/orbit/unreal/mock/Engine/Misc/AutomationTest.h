// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "CoreMinimal.h"

#define WITH_DEV_AUTOMATION_TESTS 1

enum class EAutomationTestFlags : uint32 { None = 0, EditorContext = 1, ClientContext = 2, CommandletContext = 4, EngineFilter = 8, ProductFilter = 16 };
constexpr EAutomationTestFlags operator|(EAutomationTestFlags A, EAutomationTestFlags B) { return static_cast<EAutomationTestFlags>(static_cast<uint32>(A) | static_cast<uint32>(B)); }

class FAutomationTestBase
{
public:
	FAutomationTestBase(const char* InName, EAutomationTestFlags InFlags);
	virtual ~FAutomationTestBase() = default;
	virtual bool RunTest(const FString& Parameters) = 0;
	bool TestTrue(const TCHAR* What, bool Value) { if (!Value) AddError(What); return Value; }
	bool TestTrue(const FString& What, bool Value) { return TestTrue(*What, Value); }
	void AddError(const FString& InError) { Errors.push_back(InError); }
	void AddInfo(const FString& InLogItem) { Infos.push_back(InLogItem); }

	std::string Name;
	EAutomationTestFlags Flags;
	std::vector<FString> Errors, Infos;
	static std::vector<FAutomationTestBase*>& All();
};
#define IMPLEMENT_SIMPLE_AUTOMATION_TEST(Class, PrettyName, TestFlags) \
	class Class : public FAutomationTestBase \
	{ \
	public: \
		Class() : FAutomationTestBase(PrettyName, TestFlags) {} \
		virtual bool RunTest(const FString& Parameters) override; \
	}; \
	static Class Mock##Class;
